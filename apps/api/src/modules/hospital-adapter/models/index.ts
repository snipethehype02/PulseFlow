/**
 * PulseFlow internal domain models for hospital data.
 *
 * All hospital data — regardless of the source engine (PostgreSQL, MySQL,
 * MSSQL, Oracle) — is mapped to these four models before reaching any
 * PulseFlow screen. A new hospital means a new mapper, not a new app.
 *
 * Rules:
 * - Never expose raw hospital columns outside this module.
 * - Only copy fields a workflow actually needs (minimum necessary).
 * - Always record the source system and last-sync timestamp.
 * - Show "unknown" / null explicitly — never invent a value.
 */

export interface HospitalPatient {
  /** PulseFlow-assigned stable ID (not the hospital's internal PK) */
  pulseflowId: string;
  /** The hospital's own patient identifier — stored for reconciliation only */
  sourceId: string;
  /** Source system name, e.g. "HMIS-v3", "OpenMRS" */
  sourceSystem: string;
  /** UTC ISO-8601 timestamp of when this record was last synced */
  lastSyncAt: string;
  /** Whether the source is currently reachable */
  sourceAvailable: boolean;

  // ── Minimum necessary fields ────────────────────────────────────────────
  displayName: string;          // exactly as stored — never translated
  dateOfBirth: string | null;   // ISO date YYYY-MM-DD, null if not provided
  sex: "M" | "F" | "O" | "U";  // Other / Unknown when not supplied
  facilityId: string;           // PulseFlow facility this patient belongs to
}

export interface HospitalEncounter {
  pulseflowId: string;
  sourceId: string;
  sourceSystem: string;
  lastSyncAt: string;
  sourceAvailable: boolean;

  patientSourceId: string;
  facilityId: string;
  encounteredAt: string;        // UTC ISO-8601
  encounterType: string | null;
  assignedDoctorSourceId: string | null;
  status: "active" | "completed" | "unknown";
}

export interface HospitalOrder {
  pulseflowId: string;
  sourceId: string;
  sourceSystem: string;
  lastSyncAt: string;
  sourceAvailable: boolean;

  patientSourceId: string;
  encounterSourceId: string | null;
  facilityId: string;
  orderedAt: string;
  testName: string;
  testCode: string | null;      // e.g. LOINC or hospital code — not generated
  priority: "emergency" | "urgent" | "normal";
  status: string;               // raw status from source — mapped to PulseFlow status separately
}

export interface HospitalReport {
  pulseflowId: string;
  sourceId: string;
  sourceSystem: string;
  lastSyncAt: string;
  sourceAvailable: boolean;

  patientSourceId: string;
  orderSourceId: string | null;
  facilityId: string;
  reportedAt: string;
  resultRows: HospitalResultRow[];
}

export interface HospitalResultRow {
  analyte: string;
  value: string | null;         // exact as reported — never generated
  unit: string | null;
  referenceRange: string | null;
  flag: "H" | "L" | "HH" | "LL" | "A" | "AA" | null;
  sourcePageRef: string | null;
}

/** Returned when the source system is down or stale */
export interface AdapterUnavailableError {
  type: "ADAPTER_UNAVAILABLE";
  sourceSystem: string;
  reason: string;
  lastAvailableAt: string | null;
}

export type AdapterResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: AdapterUnavailableError };
