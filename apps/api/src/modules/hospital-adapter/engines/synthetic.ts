/**
 * SyntheticAdapter — always-available fake data.
 *
 * Used for:
 * - Local development (no hospital connection needed)
 * - CI/CD test runs
 * - Training mode (clearly labelled as synthetic)
 *
 * This adapter never touches a real database.
 * It returns deterministic data so tests are reproducible.
 */

import type { IHospitalAdapter } from "../index.js";
import type { AdapterResult, HospitalPatient, HospitalEncounter, HospitalOrder, HospitalReport } from "../models/index.js";
import type { PaginationQuery } from "../types.js";
import { randomUUID } from "crypto";

const SOURCE = "synthetic";
const NOW = new Date().toISOString();

// ─── Static synthetic dataset ─────────────────────────────────────────────────

const PATIENTS: HospitalPatient[] = [
  {
    pulseflowId: "syn-pat-001",
    sourceId: "HIS-10001",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    displayName: "Synthetic Patient A",
    dateOfBirth: "1985-04-12",
    sex: "F",
    facilityId: "syn-facility-001",
  },
  {
    pulseflowId: "syn-pat-002",
    sourceId: "HIS-10002",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    displayName: "Synthetic Patient B",
    dateOfBirth: "1972-09-23",
    sex: "M",
    facilityId: "syn-facility-001",
  },
  {
    pulseflowId: "syn-pat-003",
    sourceId: "HIS-10003",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    displayName: "Synthetic Patient C",
    dateOfBirth: "1990-01-07",
    sex: "M",
    facilityId: "syn-facility-001",
  },
];

const ENCOUNTERS: HospitalEncounter[] = [
  {
    pulseflowId: "syn-enc-001",
    sourceId: "ENC-20001",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    patientSourceId: "HIS-10001",
    facilityId: "syn-facility-001",
    encounteredAt: "2026-12-20T09:00:00Z",
    encounterType: "Outpatient",
    assignedDoctorSourceId: "DR-001",
    status: "active",
  },
  {
    pulseflowId: "syn-enc-002",
    sourceId: "ENC-20002",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    patientSourceId: "HIS-10002",
    facilityId: "syn-facility-001",
    encounteredAt: "2026-12-22T11:30:00Z",
    encounterType: "Emergency",
    assignedDoctorSourceId: "DR-001",
    status: "active",
  },
];

const ORDERS: HospitalOrder[] = [
  {
    pulseflowId: "syn-ord-001",
    sourceId: "ORD-30001",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    patientSourceId: "HIS-10001",
    encounterSourceId: "ENC-20001",
    facilityId: "syn-facility-001",
    orderedAt: "2026-12-20T09:15:00Z",
    testName: "Complete Blood Count",
    testCode: "58410-2",
    priority: "emergency",
    status: "ordered",
  },
  {
    pulseflowId: "syn-ord-002",
    sourceId: "ORD-30002",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    patientSourceId: "HIS-10002",
    encounterSourceId: "ENC-20002",
    facilityId: "syn-facility-001",
    orderedAt: "2026-12-22T11:45:00Z",
    testName: "Lipid Panel",
    testCode: "57698-3",
    priority: "urgent",
    status: "ordered",
  },
  {
    pulseflowId: "syn-ord-003",
    sourceId: "ORD-30003",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    patientSourceId: "HIS-10003",
    encounterSourceId: null,
    facilityId: "syn-facility-001",
    orderedAt: "2026-12-24T08:00:00Z",
    testName: "Thyroid Function Test",
    testCode: "3016-3",
    priority: "normal",
    status: "ordered",
  },
];

const REPORTS: HospitalReport[] = [
  {
    pulseflowId: "syn-rep-001",
    sourceId: "RPT-40001",
    sourceSystem: SOURCE,
    lastSyncAt: NOW,
    sourceAvailable: true,
    patientSourceId: "HIS-10001",
    orderSourceId: "ORD-30001",
    facilityId: "syn-facility-001",
    reportedAt: "2026-12-20T14:00:00Z",
    resultRows: [
      { analyte: "Haemoglobin", value: "11.2", unit: "g/dL", referenceRange: "12.0–16.0", flag: "L", sourcePageRef: "p1" },
      { analyte: "WBC", value: "7.4", unit: "×10⁹/L", referenceRange: "4.0–11.0", flag: null, sourcePageRef: "p1" },
      { analyte: "Platelets", value: "180", unit: "×10⁹/L", referenceRange: "150–400", flag: null, sourcePageRef: "p1" },
    ],
  },
];

// ─── Adapter implementation ───────────────────────────────────────────────────

export class SyntheticAdapter implements IHospitalAdapter {
  readonly sourceSystem = "synthetic";

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async searchPatients({ facilityId, query, pagination }: {
    facilityId: string;
    query: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalPatient[]; nextCursor: string | null }>> {
    const q = query.toLowerCase();
    const items = PATIENTS
      .filter(p => p.facilityId === facilityId || facilityId === "syn-facility-001")
      .filter(p =>
        p.displayName.toLowerCase().includes(q) ||
        p.sourceId.toLowerCase().includes(q) ||
        p.pulseflowId.includes(q)
      )
      .slice(0, pagination.limit);

    return { ok: true, data: { items, nextCursor: null } };
  }

  async getPatient({ sourceId }: {
    facilityId: string;
    sourceId: string;
  }): Promise<AdapterResult<HospitalPatient | null>> {
    const patient = PATIENTS.find(p => p.sourceId === sourceId || p.pulseflowId === sourceId) ?? null;
    return { ok: true, data: patient };
  }

  async getEncountersByPatient({ patientSourceId, pagination }: {
    facilityId: string;
    patientSourceId: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalEncounter[]; nextCursor: string | null }>> {
    const items = ENCOUNTERS
      .filter(e => e.patientSourceId === patientSourceId)
      .slice(0, pagination.limit);
    return { ok: true, data: { items, nextCursor: null } };
  }

  async getOrdersByPatient({ patientSourceId, pagination }: {
    facilityId: string;
    patientSourceId: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalOrder[]; nextCursor: string | null }>> {
    const items = ORDERS
      .filter(o => o.patientSourceId === patientSourceId)
      .slice(0, pagination.limit);
    return { ok: true, data: { items, nextCursor: null } };
  }

  async getReportsByOrder({ orderSourceId }: {
    facilityId: string;
    orderSourceId: string;
  }): Promise<AdapterResult<HospitalReport[]>> {
    const reports = REPORTS.filter(r => r.orderSourceId === orderSourceId);
    return { ok: true, data: reports };
  }
}
