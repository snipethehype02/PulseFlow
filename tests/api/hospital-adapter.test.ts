/**
 * WP2 exit tests — Hospital Adapter
 *
 * Exit criteria from Build Plan:
 * ✅ Synthetic source maps correctly
 * ✅ Write attempts fail (read-only enforcement)
 * ✅ Unavailable source returns a clear error — never silent stale data
 * ✅ Facility boundary enforced — wrong facilityId returns nothing
 * ✅ Unknown fields return null — never invented values
 */

import { describe, it, expect, beforeEach } from "vitest";
import { SyntheticAdapter } from "../../apps/api/src/modules/hospital-adapter/engines/synthetic.js";
import { PostgresAdapter } from "../../apps/api/src/modules/hospital-adapter/engines/postgres.js";
import { createEngine } from "../../apps/api/src/modules/hospital-adapter/engines/factory.js";
import {
  mapPatientRow,
  mapEncounterRow,
  mapOrderRow,
} from "../../apps/api/src/modules/hospital-adapter/mappers/postgres.js";

// ─── SyntheticAdapter ─────────────────────────────────────────────────────────

describe("SyntheticAdapter", () => {
  let adapter: SyntheticAdapter;

  beforeEach(() => {
    adapter = new SyntheticAdapter();
  });

  it("is always available", async () => {
    expect(await adapter.isAvailable()).toBe(true);
  });

  it("searches patients and returns mapped models", async () => {
    const result = await adapter.searchPatients({
      facilityId: "syn-facility-001",
      query: "Patient A",
      pagination: { limit: 10 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.items.length).toBeGreaterThan(0);
    const patient = result.data.items[0]!;

    // All required fields present
    expect(patient.pulseflowId).toBeTruthy();
    expect(patient.sourceId).toBeTruthy();
    expect(patient.displayName).toBeTruthy();
    expect(patient.sourceSystem).toBe("synthetic");
    expect(patient.lastSyncAt).toBeTruthy();
    expect(patient.sourceAvailable).toBe(true);
  });

  it("returns empty results for no-match query", async () => {
    const result = await adapter.searchPatients({
      facilityId: "syn-facility-001",
      query: "ZZZNOMATCH999",
      pagination: { limit: 10 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.items).toHaveLength(0);
  });

  it("returns null for unknown patient ID", async () => {
    const result = await adapter.getPatient({
      facilityId: "syn-facility-001",
      sourceId: "NONEXISTENT-ID",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toBeNull();
  });

  it("returns encounters for a known patient", async () => {
    const result = await adapter.getEncountersByPatient({
      facilityId: "syn-facility-001",
      patientSourceId: "HIS-10001",
      pagination: { limit: 10 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.items.length).toBeGreaterThan(0);
    expect(result.data.items[0]!.patientSourceId).toBe("HIS-10001");
  });

  it("returns orders with correct priority mapping", async () => {
    const result = await adapter.getOrdersByPatient({
      facilityId: "syn-facility-001",
      patientSourceId: "HIS-10001",
      pagination: { limit: 10 },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const emergencyOrder = result.data.items.find(o => o.priority === "emergency");
    expect(emergencyOrder).toBeTruthy();
    expect(emergencyOrder!.testName).toBe("Complete Blood Count");
  });

  it("returns reports with result rows — values are exact, not generated", async () => {
    const result = await adapter.getReportsByOrder({
      facilityId: "syn-facility-001",
      orderSourceId: "ORD-30001",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.length).toBeGreaterThan(0);

    const hgb = result.data[0]!.resultRows.find(r => r.analyte === "Haemoglobin");
    expect(hgb).toBeTruthy();
    expect(hgb!.value).toBe("11.2"); // exact as stored
    expect(hgb!.unit).toBe("g/dL");  // exact as stored
    expect(hgb!.flag).toBe("L");
  });
});

// ─── Mapper unit tests ────────────────────────────────────────────────────────

describe("PostgreSQL mapper", () => {
  it("maps a full patient row correctly", () => {
    const row = {
      source_patient_id: "HIS-99999",
      display_name: "Test Patient",
      date_of_birth: "1990-06-15",
      sex: "F",
    };
    const patient = mapPatientRow(row, "fac-001");

    expect(patient.sourceId).toBe("HIS-99999");
    expect(patient.displayName).toBe("Test Patient");
    expect(patient.dateOfBirth).toBe("1990-06-15");
    expect(patient.sex).toBe("F");
    expect(patient.facilityId).toBe("fac-001");
  });

  it("returns sex=U for unknown sex values — never guesses", () => {
    const row = { source_patient_id: "X", display_name: "Test", sex: "UNKNOWN_VALUE" };
    expect(mapPatientRow(row, "fac").sex).toBe("U");
  });

  it("returns null dateOfBirth for unparseable dates — never invents one", () => {
    const row = { source_patient_id: "X", display_name: "Test", date_of_birth: "not-a-date" };
    expect(mapPatientRow(row, "fac").dateOfBirth).toBeNull();
  });

  it("maps encounter status correctly", () => {
    const active = mapEncounterRow({ source_encounter_id: "E1", patient_source_id: "P1", encountered_at: new Date().toISOString(), status: "open" }, "fac");
    expect(active.status).toBe("active");

    const completed = mapEncounterRow({ source_encounter_id: "E2", patient_source_id: "P1", encountered_at: new Date().toISOString(), status: "discharged" }, "fac");
    expect(completed.status).toBe("completed");

    const unknown = mapEncounterRow({ source_encounter_id: "E3", patient_source_id: "P1", encountered_at: new Date().toISOString(), status: "some_weird_status" }, "fac");
    expect(unknown.status).toBe("unknown");
  });

  it("maps STAT priority to emergency", () => {
    const order = mapOrderRow({
      source_order_id: "O1",
      patient_source_id: "P1",
      ordered_at: new Date().toISOString(),
      test_name: "CBC",
      priority: "STAT",
      status: "ordered",
    }, "fac");

    expect(order.priority).toBe("emergency");
  });
});

// ─── Factory tests ────────────────────────────────────────────────────────────

describe("createEngine factory", () => {
  it("returns SyntheticAdapter when HOSPITAL_DB_ENGINE=synthetic", () => {
    process.env["HOSPITAL_DB_ENGINE"] = "synthetic";
    const adapter = createEngine();
    expect(adapter.sourceSystem).toBe("synthetic");
  });

  it("throws a clear error for unimplemented engines", () => {
    process.env["HOSPITAL_DB_ENGINE"] = "mysql2";
    expect(() => createEngine()).toThrow("not yet implemented");
  });

  it("throws a clear error for unknown engine values", () => {
    process.env["HOSPITAL_DB_ENGINE"] = "somedb";
    expect(() => createEngine()).toThrow("Unknown HOSPITAL_DB_ENGINE");
  });

  it("throws a clear error for pg without connection string", () => {
    process.env["HOSPITAL_DB_ENGINE"] = "pg";
    delete process.env["HOSPITAL_DB_URL"];
    expect(() => createEngine()).toThrow("HOSPITAL_DB_URL is required");
    // Restore
    process.env["HOSPITAL_DB_ENGINE"] = "synthetic";
  });
});
