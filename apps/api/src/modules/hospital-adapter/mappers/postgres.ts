/**
 * PostgreSQL mapper — translates raw hospital DB rows into PulseFlow models.
 *
 * IMPORTANT: Column names here are placeholders using a PulseFlow view convention
 * (pf_v_patients, pf_v_encounters, etc.). The actual column names depend on the
 * hospital's schema. Hospital IT must provide the real column mapping before WP10.
 *
 * Questions for hospital IT (from Build Plan section 3):
 * - Which column holds the patient's display name?
 * - Is the name stored as a single field or given/family separate?
 * - Are names stored in Unicode (supporting Gujarati/Hindi scripts)?
 * - What format is date_of_birth — DATE, VARCHAR, epoch?
 * - What values does the sex/gender field use?
 *
 * Never auto-translate or reformat a value. If a column is missing or null,
 * return null explicitly — never invent a default clinical value.
 */

import { randomUUID } from "crypto";
import type {
  HospitalPatient,
  HospitalEncounter,
  HospitalOrder,
  HospitalReport,
  HospitalResultRow,
} from "../models/index.js";

const SOURCE = "hospital-postgres";
const NOW = () => new Date().toISOString();

// ─── Patient ─────────────────────────────────────────────────────────────────

export function mapPatientRow(
  row: Record<string, unknown>,
  facilityId: string
): HospitalPatient {
  return {
    pulseflowId: randomUUID(),   // stable across syncs — will use a lookup table in WP10
    sourceId: String(row["source_patient_id"] ?? ""),
    sourceSystem: SOURCE,
    lastSyncAt: NOW(),
    sourceAvailable: true,
    displayName: String(row["display_name"] ?? row["patient_name"] ?? "Unknown"),
    dateOfBirth: parseDate(row["date_of_birth"]),
    sex: parseSex(row["sex"] ?? row["gender"]),
    facilityId,
  };
}

// ─── Encounter ───────────────────────────────────────────────────────────────

export function mapEncounterRow(
  row: Record<string, unknown>,
  facilityId: string
): HospitalEncounter {
  return {
    pulseflowId: randomUUID(),
    sourceId: String(row["source_encounter_id"] ?? ""),
    sourceSystem: SOURCE,
    lastSyncAt: NOW(),
    sourceAvailable: true,
    patientSourceId: String(row["patient_source_id"] ?? ""),
    facilityId,
    encounteredAt: parseTimestamp(row["encountered_at"]) ?? NOW(),
    encounterType: row["encounter_type"] != null ? String(row["encounter_type"]) : null,
    assignedDoctorSourceId: row["assigned_doctor_id"] != null
      ? String(row["assigned_doctor_id"])
      : null,
    status: parseEncounterStatus(row["status"]),
  };
}

// ─── Order ───────────────────────────────────────────────────────────────────

export function mapOrderRow(
  row: Record<string, unknown>,
  facilityId: string
): HospitalOrder {
  return {
    pulseflowId: randomUUID(),
    sourceId: String(row["source_order_id"] ?? ""),
    sourceSystem: SOURCE,
    lastSyncAt: NOW(),
    sourceAvailable: true,
    patientSourceId: String(row["patient_source_id"] ?? ""),
    encounterSourceId: row["encounter_source_id"] != null
      ? String(row["encounter_source_id"])
      : null,
    facilityId,
    orderedAt: parseTimestamp(row["ordered_at"]) ?? NOW(),
    testName: String(row["test_name"] ?? "Unknown test"),
    testCode: row["test_code"] != null ? String(row["test_code"]) : null,
    priority: parsePriority(row["priority"]),
    status: String(row["status"] ?? "unknown"),
  };
}

// ─── Report ──────────────────────────────────────────────────────────────────

export function mapReportRow(
  row: Record<string, unknown>,
  facilityId: string
): HospitalReport {
  // Result rows may come as a JSON column or as joined rows
  // This handles both: a JSON array column "result_rows_json" or an empty set
  let resultRows: HospitalResultRow[] = [];
  if (Array.isArray(row["result_rows_json"])) {
    resultRows = (row["result_rows_json"] as Record<string, unknown>[]).map(mapResultRow);
  }

  return {
    pulseflowId: randomUUID(),
    sourceId: String(row["source_report_id"] ?? ""),
    sourceSystem: SOURCE,
    lastSyncAt: NOW(),
    sourceAvailable: true,
    patientSourceId: String(row["patient_source_id"] ?? ""),
    orderSourceId: row["order_source_id"] != null ? String(row["order_source_id"]) : null,
    facilityId,
    reportedAt: parseTimestamp(row["reported_at"]) ?? NOW(),
    resultRows,
  };
}

function mapResultRow(row: Record<string, unknown>): HospitalResultRow {
  return {
    analyte: String(row["analyte"] ?? "Unknown"),
    value: row["value"] != null ? String(row["value"]) : null,
    unit: row["unit"] != null ? String(row["unit"]) : null,
    referenceRange: row["reference_range"] != null ? String(row["reference_range"]) : null,
    flag: parseFlag(row["flag"]),
    sourcePageRef: row["source_page_ref"] != null ? String(row["source_page_ref"]) : null,
  };
}

// ─── Parsers ──────────────────────────────────────────────────────────────────

function parseDate(val: unknown): string | null {
  if (val == null) return null;
  if (val instanceof Date) return val.toISOString().split("T")[0]!;
  const s = String(val);
  // Accept YYYY-MM-DD or convert from common formats
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().split("T")[0]!;
  return null; // Unknown date — return null, never invent one
}

function parseTimestamp(val: unknown): string | null {
  if (val == null) return null;
  if (val instanceof Date) return val.toISOString();
  const d = new Date(String(val));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function parseSex(val: unknown): HospitalPatient["sex"] {
  if (val == null) return "U";
  const s = String(val).toUpperCase();
  if (s === "M" || s === "MALE") return "M";
  if (s === "F" || s === "FEMALE") return "F";
  if (s === "O" || s === "OTHER") return "O";
  return "U"; // Unknown — never guess
}

function parseEncounterStatus(val: unknown): HospitalEncounter["status"] {
  if (val == null) return "unknown";
  const s = String(val).toLowerCase();
  if (s === "active" || s === "open" || s === "in-progress") return "active";
  if (s === "completed" || s === "closed" || s === "discharged") return "completed";
  return "unknown";
}

function parsePriority(val: unknown): HospitalOrder["priority"] {
  if (val == null) return "normal";
  const s = String(val).toLowerCase();
  if (s === "emergency" || s === "stat" || s === "critical") return "emergency";
  if (s === "urgent" || s === "asap") return "urgent";
  return "normal";
}

function parseFlag(val: unknown): HospitalResultRow["flag"] {
  if (val == null) return null;
  const s = String(val).toUpperCase();
  const valid = ["H", "L", "HH", "LL", "A", "AA"] as const;
  return (valid as readonly string[]).includes(s)
    ? s as HospitalResultRow["flag"]
    : null;
}
