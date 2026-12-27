import { EventEmitter } from "node:events";
import { createHash } from "node:crypto";

export type PriorityLevel = "emergency" | "urgent" | "normal";
export type LabStep =
  | "ordered"
  | "acknowledged"
  | "started"
  | "processed"
  | "verified"
  | "released"
  | "cancelled";

export interface QueueItem {
  id: string;
  facilityId: string;
  token: string;
  testKey: "cbc" | "troponin" | "bmp" | "hba1c" | "lft" | "crp";
  testName: string;
  priority: PriorityLevel;
  status: LabStep;
  readyAt: string;
  insertionSequence: number;
  updatedMinutesAgo: number;
  benchId: string | null;
  claimedById: string | null;
  version: number;
}

export interface EncounterRecord {
  id: string;
  facilityId: string;
  doctorId: string;
  encounterCode: string;
  patientLabel: string;
  reasonKey: "reasonChest" | "reasonMetabolic" | "reasonPostOp" | "reasonResp";
  allergyState: "none" | "unknown";
  stage: "in_progress" | "checked_in" | "completed";
  priority: PriorityLevel;
  waitingLab: boolean;
  notes: { id: string; authorId: string; text: string; createdAt: string }[];
  version: number;
}

export interface ReportRecord {
  id: string;
  facilityId: string;
  orderId: string;
  patientId: string;
  testName: string;
  loincCode?: string;
  status: "draft" | "verified" | "released";
  isCritical?: boolean;
  doctorAcknowledgedAt?: string | null;
  doctorAcknowledgedBy?: string | null;
  releasedAt: string | null;
  reviewRequestedAt: string | null;
  sealHash?: string | null;
  sealCode?: string | null;
  rows: { analyte: string; value: string; unit: string; referenceRange: string | null; flag: string | null }[];
}

export interface AuditRecord {
  id: string;
  facilityId: string;
  actor: string;
  action: string;
  outcome: "success" | "failure" | "denied";
  timestamp: string;
}

export interface MemorySlot {
  id: string;
  facilityId: string;
  doctorId: string;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  booked: number;
  available: boolean;
}

export interface MemoryAppointment {
  id: string;
  patientId: string;
  facilityId: string;
  slotId: string;
  doctorId: string;
  status: "scheduled" | "checked_in" | "in_progress" | "completed" | "cancelled" | "no_show";
  scheduledAt: string;
  checkedInAt: string | null;
  completedAt: string | null;
  version: number;
}

export interface MemoryCheckinToken {
  tokenHash: string;
  patientId: string;
  appointmentId: string;
  facilityId: string;
  expiresAt: string;
  consumedAt: string | null;
}

export interface PharmacyStockItem {
  id: string;
  facilityId: string;
  medicineName: string;
  strength: string;
  unit: string;
  quantity: number;
  reorderLevel: number;
  batchNumber: string;
  expiryDate: string;
}

export interface PharmacyOrder {
  id: string;
  facilityId: string;
  patientLabel: string;
  prescriptionCode: string;
  medicineName: string;
  dosageInstructions: string;
  quantity: number;
  status: "pending" | "handed_over";
  handedOverAt: string | null;
  allergyWarning?: string | null;
  doctorQuestion?: string | null;
  doctorQuestionAt?: string | null;
}

export interface FamilyGrant {
  id: string;
  facilityId: string;
  caregiverName: string;
  relation: string;
  durationDays: number;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface RecordAccessEntry {
  id: string;
  facilityId: string;
  actorRole: string;
  actorLabel: string;
  reportId: string;
  testName: string;
  accessedAt: string;
}

export interface QueueImpactItem {
  id: string;
  token: string;
  testName: string;
  beforeWaitMin: number;
  afterWaitMin: number;
  deltaMin: number;
}

export interface QueueImpactResult {
  orderId: string;
  targetPriority: PriorityLevel;
  targetToken: string;
  minutesPerSample: number;
  targetDeltaMin: number;
  affected: QueueImpactItem[];
}

export interface VisitBill {
  id: string;
  facilityId: string;
  appointmentId: string;
  patientLabel: string;
  amountInr: number;
  description: string;
  status: "unpaid" | "paid" | "cancelled";
  createdAt: string;
}

export interface AppNotification {
  id: string;
  facilityId: string;
  title: string;
  message: string;
  severity: "info" | "urgent" | "emergency";
  read: boolean;
  createdAt: string;
}

export interface CarePlanEntry {
  id: string;
  medicine: string;
  schedule: string;
  followUpDays: number;
  instructions: string;
  createdAt: string;
}

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  emergency: 0,
  urgent: 1,
  normal: 2,
};

const DEFAULT_FACILITY = "00000000-0000-4000-8000-000000000101";

class WorkflowMemoryStore {
  public readonly emitter = new EventEmitter();
  private queue: QueueItem[] = [];
  private encounters: EncounterRecord[] = [];
  private reports: ReportRecord[] = [];
  private audits: AuditRecord[] = [];
  private slots: MemorySlot[] = [];
  private appointments: MemoryAppointment[] = [];
  private checkinTokens: MemoryCheckinToken[] = [];
  private pharmacyStock: PharmacyStockItem[] = [];
  private pharmacyOrders: PharmacyOrder[] = [];
  private bills: VisitBill[] = [];
  private notifications: AppNotification[] = [];
  private familyGrants: FamilyGrant[] = [];
  private accessLog: RecordAccessEntry[] = [];
  private carePlans = new Map<string, CarePlanEntry[]>();
  private idempotency = new Map<string, unknown>();

  constructor() {
    this.reset();
  }

  public reset(): void {
    const now = Date.now();
    this.idempotency.clear();

    this.queue = [
      { id: "ord-1", facilityId: DEFAULT_FACILITY, token: "T-0412", testKey: "troponin", testName: "Cardiac Troponin I", priority: "emergency", status: "ordered", readyAt: new Date(now - 24 * 60_000).toISOString(), insertionSequence: 1, updatedMinutesAgo: 4, benchId: null, claimedById: null, version: 1 },
      { id: "ord-2", facilityId: DEFAULT_FACILITY, token: "T-0415", testKey: "cbc", testName: "Complete Blood Count", priority: "urgent", status: "processed", readyAt: new Date(now - 20 * 60_000).toISOString(), insertionSequence: 2, updatedMinutesAgo: 11, benchId: "bench-1", claimedById: null, version: 1 },
      { id: "ord-3", facilityId: DEFAULT_FACILITY, token: "T-0418", testKey: "bmp", testName: "Basic Metabolic Panel", priority: "urgent", status: "acknowledged", readyAt: new Date(now - 18 * 60_000).toISOString(), insertionSequence: 3, updatedMinutesAgo: 16, benchId: null, claimedById: null, version: 1 },
      { id: "ord-4", facilityId: DEFAULT_FACILITY, token: "T-0420", testKey: "hba1c", testName: "Glycated Haemoglobin (HbA1c)", priority: "normal", status: "verified", readyAt: new Date(now - 15 * 60_000).toISOString(), insertionSequence: 4, updatedMinutesAgo: 23, benchId: null, claimedById: null, version: 1 },
      { id: "ord-5", facilityId: DEFAULT_FACILITY, token: "T-0422", testKey: "lft", testName: "Liver Function Panel", priority: "normal", status: "released", readyAt: new Date(now - 12 * 60_000).toISOString(), insertionSequence: 5, updatedMinutesAgo: 31, benchId: null, claimedById: null, version: 1 },
      { id: "ord-6", facilityId: DEFAULT_FACILITY, token: "T-0425", testKey: "crp", testName: "C-Reactive Protein", priority: "normal", status: "ordered", readyAt: new Date(now - 10 * 60_000).toISOString(), insertionSequence: 6, updatedMinutesAgo: 38, benchId: null, claimedById: null, version: 1 },
    ];

    this.encounters = [
      { id: "enc-1", facilityId: DEFAULT_FACILITY, doctorId: "any", encounterCode: "ENC-4091", patientLabel: "Synthetic Patient A", reasonKey: "reasonChest", allergyState: "none", stage: "in_progress", priority: "urgent", waitingLab: true, notes: [], version: 1 },
      { id: "enc-2", facilityId: DEFAULT_FACILITY, doctorId: "any", encounterCode: "ENC-4094", patientLabel: "Synthetic Patient B", reasonKey: "reasonMetabolic", allergyState: "unknown", stage: "checked_in", priority: "normal", waitingLab: false, notes: [], version: 1 },
      { id: "enc-3", facilityId: DEFAULT_FACILITY, doctorId: "any", encounterCode: "ENC-4098", patientLabel: "Synthetic Patient C", reasonKey: "reasonPostOp", allergyState: "none", stage: "checked_in", priority: "normal", waitingLab: true, notes: [], version: 1 },
      { id: "enc-4", facilityId: DEFAULT_FACILITY, doctorId: "any", encounterCode: "ENC-4102", patientLabel: "Synthetic Patient D", reasonKey: "reasonResp", allergyState: "unknown", stage: "completed", priority: "normal", waitingLab: false, notes: [], version: 1 },
    ];

    this.reports = [
      {
        id: "rep-1",
        facilityId: DEFAULT_FACILITY,
        orderId: "ord-4",
        patientId: "10000000-0000-4000-8000-000000000001",
        testName: "Glycated Haemoglobin (HbA1c)",
        loincCode: "4548-4",
        status: "verified",
        isCritical: false,
        doctorAcknowledgedAt: null,
        doctorAcknowledgedBy: null,
        releasedAt: null,
        reviewRequestedAt: null,
        sealHash: null,
        sealCode: null,
        rows: [{ analyte: "HbA1c", value: "6.4", unit: "%", referenceRange: "4.0 - 5.6", flag: "H" }],
      },
      {
        id: "rep-2",
        facilityId: DEFAULT_FACILITY,
        orderId: "ord-5",
        patientId: "10000000-0000-4000-8000-000000000001",
        testName: "Liver Function Panel",
        loincCode: "24325-3",
        status: "released",
        isCritical: false,
        doctorAcknowledgedAt: new Date(now - 24 * 60_000).toISOString(),
        doctorAcknowledgedBy: "Dr. Aarav Mehta",
        releasedAt: new Date(now - 20 * 60_000).toISOString(),
        reviewRequestedAt: null,
        sealHash: null,
        sealCode: null,
        rows: [{ analyte: "ALT", value: "24", unit: "U/L", referenceRange: "7 - 56", flag: null }],
      },
      {
        id: "rep-3",
        facilityId: DEFAULT_FACILITY,
        orderId: "ord-2",
        patientId: "10000000-0000-4000-8000-000000000002",
        testName: "Complete Blood Count",
        loincCode: "58410-2",
        status: "draft",
        isCritical: false,
        doctorAcknowledgedAt: null,
        doctorAcknowledgedBy: null,
        releasedAt: null,
        reviewRequestedAt: null,
        sealHash: null,
        sealCode: null,
        rows: [{ analyte: "Haemoglobin", value: "11.2", unit: "g/dL", referenceRange: "12.0 - 15.5", flag: "L" }],
      },
      {
        id: "rep-4",
        facilityId: DEFAULT_FACILITY,
        orderId: "ord-1",
        patientId: "10000000-0000-4000-8000-000000000001",
        testName: "Cardiac Troponin I",
        loincCode: "10839-9",
        status: "verified",
        isCritical: true,
        doctorAcknowledgedAt: null,
        doctorAcknowledgedBy: null,
        releasedAt: null,
        reviewRequestedAt: null,
        sealHash: null,
        sealCode: null,
        rows: [{ analyte: "Troponin I", value: "0.42", unit: "ng/mL", referenceRange: "0.00 - 0.04", flag: "CRIT" }],
      },
    ];
    for (const r of this.reports) {
      if (r.status === "released") {
        this.sealReport(r);
      }
    }

    this.audits = [
      { id: "aud-1", facilityId: DEFAULT_FACILITY, actor: "staff-lab-02", action: "report.release", outcome: "success", timestamp: new Date(now - 3 * 60_000).toISOString() },
      { id: "aud-2", facilityId: DEFAULT_FACILITY, actor: "staff-doc-05", action: "order.priority_change", outcome: "success", timestamp: new Date(now - 9 * 60_000).toISOString() },
      { id: "aud-3", facilityId: DEFAULT_FACILITY, actor: "staff-ops-01", action: "patient.brief_denied", outcome: "denied", timestamp: new Date(now - 15 * 60_000).toISOString() },
      { id: "aud-4", facilityId: DEFAULT_FACILITY, actor: "staff-rec-03", action: "appointment.checkin", outcome: "success", timestamp: new Date(now - 21 * 60_000).toISOString() },
    ];

    this.slots = [
      { id: "20000000-0000-4000-8000-000000000001", facilityId: DEFAULT_FACILITY, doctorId: "30000000-0000-4000-8000-000000000001", startsAt: new Date(now + 30 * 60_000).toISOString(), durationMinutes: 15, capacity: 4, booked: 2, available: true },
      { id: "20000000-0000-4000-8000-000000000002", facilityId: DEFAULT_FACILITY, doctorId: "30000000-0000-4000-8000-000000000001", startsAt: new Date(now + 60 * 60_000).toISOString(), durationMinutes: 15, capacity: 4, booked: 1, available: true },
      { id: "20000000-0000-4000-8000-000000000003", facilityId: DEFAULT_FACILITY, doctorId: "30000000-0000-4000-8000-000000000002", startsAt: new Date(now + 90 * 60_000).toISOString(), durationMinutes: 20, capacity: 3, booked: 1, available: true },
    ];

    this.appointments = [
      { id: "40000000-0000-4000-8000-000000000001", patientId: "10000000-0000-4000-8000-000000000001", facilityId: DEFAULT_FACILITY, slotId: "20000000-0000-4000-8000-000000000001", doctorId: "30000000-0000-4000-8000-000000000001", status: "checked_in", scheduledAt: new Date(now - 25 * 60_000).toISOString(), checkedInAt: new Date(now - 20 * 60_000).toISOString(), completedAt: null, version: 2 },
      { id: "40000000-0000-4000-8000-000000000002", patientId: "10000000-0000-4000-8000-000000000002", facilityId: DEFAULT_FACILITY, slotId: "20000000-0000-4000-8000-000000000001", doctorId: "30000000-0000-4000-8000-000000000001", status: "scheduled", scheduledAt: new Date(now + 15 * 60_000).toISOString(), checkedInAt: null, completedAt: null, version: 1 },
      { id: "40000000-0000-4000-8000-000000000003", patientId: "10000000-0000-4000-8000-000000000003", facilityId: DEFAULT_FACILITY, slotId: "20000000-0000-4000-8000-000000000002", doctorId: "30000000-0000-4000-8000-000000000002", status: "in_progress", scheduledAt: new Date(now + 30 * 60_000).toISOString(), checkedInAt: new Date(now - 5 * 60_000).toISOString(), completedAt: null, version: 2 },
      { id: "40000000-0000-4000-8000-000000000004", patientId: "10000000-0000-4000-8000-000000000004", facilityId: DEFAULT_FACILITY, slotId: "20000000-0000-4000-8000-000000000003", doctorId: "30000000-0000-4000-8000-000000000001", status: "scheduled", scheduledAt: new Date(now + 45 * 60_000).toISOString(), checkedInAt: null, completedAt: null, version: 1 },
    ];
    this.checkinTokens = [];

    this.pharmacyStock = [
      { id: "stk-1", facilityId: DEFAULT_FACILITY, medicineName: "Ferrous Sulfate", strength: "200 mg", unit: "tablets", quantity: 140, reorderLevel: 40, batchNumber: "FS-2026-A4", expiryDate: "2028-03-31" },
      { id: "stk-2", facilityId: DEFAULT_FACILITY, medicineName: "Metformin", strength: "500 mg", unit: "tablets", quantity: 26, reorderLevel: 35, batchNumber: "MF-2026-B1", expiryDate: "2027-01-18" },
      { id: "stk-3", facilityId: DEFAULT_FACILITY, medicineName: "Paracetamol", strength: "650 mg", unit: "tablets", quantity: 220, reorderLevel: 50, batchNumber: "PC-2026-C9", expiryDate: "2028-09-15" },
      { id: "stk-4", facilityId: DEFAULT_FACILITY, medicineName: "Atorvastatin", strength: "10 mg", unit: "tablets", quantity: 84, reorderLevel: 30, batchNumber: "AT-2026-D2", expiryDate: "2027-11-30" },
    ];

    this.pharmacyOrders = [
      { id: "rx-1", facilityId: DEFAULT_FACILITY, patientLabel: "Synthetic Patient A", prescriptionCode: "RX-8841", medicineName: "Ferrous Sulfate 200 mg", dosageInstructions: "Once daily after lunch (OD)", quantity: 30, status: "pending", handedOverAt: null, allergyWarning: null, doctorQuestion: null, doctorQuestionAt: null },
      { id: "rx-2", facilityId: DEFAULT_FACILITY, patientLabel: "Synthetic Patient B", prescriptionCode: "RX-8842", medicineName: "Metformin 500 mg", dosageInstructions: "Twice daily with meals (BD)", quantity: 60, status: "pending", handedOverAt: null, allergyWarning: "Allergy status unknown — confirm before dispensing", doctorQuestion: null, doctorQuestionAt: null },
      { id: "rx-3", facilityId: DEFAULT_FACILITY, patientLabel: "Synthetic Patient C", prescriptionCode: "RX-8835", medicineName: "Paracetamol 650 mg", dosageInstructions: "As needed for fever (SOS)", quantity: 10, status: "handed_over", handedOverAt: new Date(now - 35 * 60_000).toISOString(), allergyWarning: null, doctorQuestion: null, doctorQuestionAt: null },
    ];

    this.bills = [
      { id: "bill-1", facilityId: DEFAULT_FACILITY, appointmentId: "40000000-0000-4000-8000-000000000001", patientLabel: "Synthetic Patient A", amountInr: 450, description: "OPD Consultation + CBC", status: "unpaid", createdAt: new Date(now - 20 * 60_000).toISOString() },
      { id: "bill-2", facilityId: DEFAULT_FACILITY, appointmentId: "40000000-0000-4000-8000-000000000003", patientLabel: "Synthetic Patient C", amountInr: 350, description: "OPD Consultation", status: "paid", createdAt: new Date(now - 40 * 60_000).toISOString() },
    ];

    this.notifications = [
      { id: "not-1", facilityId: DEFAULT_FACILITY, title: "Emergency Troponin Ordered", message: "Token T-0412 marked emergency at Bench A.", severity: "emergency", read: false, createdAt: new Date(now - 4 * 60_000).toISOString() },
      { id: "not-2", facilityId: DEFAULT_FACILITY, title: "Low Stock Alert", message: "Metformin 500 mg is below reorder level (26 left).", severity: "urgent", read: false, createdAt: new Date(now - 12 * 60_000).toISOString() },
      { id: "not-3", facilityId: DEFAULT_FACILITY, title: "Report Released", message: "Liver Function Panel (rep-2) released to Patient View.", severity: "info", read: true, createdAt: new Date(now - 25 * 60_000).toISOString() },
    ];

    this.familyGrants = [
      {
        id: "fam-1",
        facilityId: DEFAULT_FACILITY,
        caregiverName: "Meera Patel",
        relation: "Mother",
        durationDays: 7,
        expiresAt: new Date(now + 7 * 86_400_000).toISOString(),
        revokedAt: null,
        createdAt: new Date(now - 2 * 86_400_000).toISOString(),
      },
    ];

    this.accessLog = [
      {
        id: "acc-1",
        facilityId: DEFAULT_FACILITY,
        actorRole: "laboratory",
        actorLabel: "Kavita Shah (Lab)",
        reportId: "rep-2",
        testName: "Liver Function Panel",
        accessedAt: new Date(now - 20 * 60_000).toISOString(),
      },
      {
        id: "acc-2",
        facilityId: DEFAULT_FACILITY,
        actorRole: "doctor",
        actorLabel: "Dr. Aarav Mehta",
        reportId: "rep-2",
        testName: "Liver Function Panel",
        accessedAt: new Date(now - 14 * 60_000).toISOString(),
      },
    ];

    this.carePlans.clear();
  }

  public getIdempotent<T>(key: string): T | undefined {
    return this.idempotency.get(key) as T | undefined;
  }

  public setIdempotent(key: string, value: unknown): void {
    this.idempotency.set(key, value);
  }

  public listQueue(facilityId: string): QueueItem[] {
    // Ensure custom/demo facilities always have seed items available for preview
    const scoped = this.queue.filter((q) => q.facilityId === facilityId);
    const items = scoped.length > 0 ? scoped : this.queue.filter((q) => q.facilityId === DEFAULT_FACILITY);
    return [...items].sort((a, b) => {
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      return a.insertionSequence - b.insertionSequence;
    });
  }

  public findQueueItem(id: string, facilityId: string): QueueItem | undefined {
    return this.queue.find(
      (q) => q.id === id && (q.facilityId === facilityId || q.facilityId === DEFAULT_FACILITY)
    );
  }

  public getActiveBench(facilityId: string, technicianId: string): QueueItem | null {
    return (
      this.queue.find(
        (q) =>
          (q.facilityId === facilityId || q.facilityId === DEFAULT_FACILITY) &&
          q.claimedById === technicianId &&
          q.status !== "released" &&
          q.status !== "cancelled"
      ) ?? null
    );
  }

  public emitQueueUpdate(facilityId: string, orderId: string, event: string): void {
    this.emitter.emit("queue.updated", { facilityId, orderId, event, timestamp: new Date().toISOString() });
  }

  public listEncounters(facilityId: string): EncounterRecord[] {
    const scoped = this.encounters.filter((e) => e.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.encounters.filter((e) => e.facilityId === DEFAULT_FACILITY);
  }

  public findEncounter(id: string, facilityId: string): EncounterRecord | undefined {
    return this.encounters.find(
      (e) => e.id === id && (e.facilityId === facilityId || e.facilityId === DEFAULT_FACILITY)
    );
  }

  public listReports(facilityId: string, releasedOnly: boolean): ReportRecord[] {
    const scoped = this.reports.filter((r) => r.facilityId === facilityId);
    const list = scoped.length > 0 ? scoped : this.reports.filter((r) => r.facilityId === DEFAULT_FACILITY);
    return releasedOnly ? list.filter((r) => r.status === "released") : list;
  }

  public findReport(id: string, facilityId: string): ReportRecord | undefined {
    return this.reports.find(
      (r) => r.id === id && (r.facilityId === facilityId || r.facilityId === DEFAULT_FACILITY)
    );
  }

  public recordAudit(facilityId: string, actor: string, action: string, outcome: AuditRecord["outcome"]): void {
    this.audits.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      facilityId,
      actor,
      action,
      outcome,
      timestamp: new Date().toISOString(),
    });
  }

  public listAudits(facilityId: string): AuditRecord[] {
    const scoped = this.audits.filter((a) => a.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.audits.filter((a) => a.facilityId === DEFAULT_FACILITY);
  }

  public listSlots(facilityId: string): MemorySlot[] {
    const scoped = this.slots.filter((s) => s.facilityId === facilityId && s.available);
    if (scoped.length > 0) return scoped;
    return this.slots.filter((s) => s.facilityId === DEFAULT_FACILITY && s.available);
  }

  public listTodayAppointments(facilityId: string): MemoryAppointment[] {
    const scoped = this.appointments.filter((a) => a.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.appointments.filter((a) => a.facilityId === DEFAULT_FACILITY);
  }

  public findSlot(slotId: string): MemorySlot | undefined {
    return this.slots.find((s) => s.id === slotId);
  }

  public createAppointment(input: {
    id: string;
    patientId: string;
    facilityId: string;
    slot: MemorySlot;
  }): MemoryAppointment {
    input.slot.booked += 1;
    input.slot.available = input.slot.booked < input.slot.capacity;
    const appt: MemoryAppointment = {
      id: input.id,
      patientId: input.patientId,
      facilityId: input.facilityId,
      slotId: input.slot.id,
      doctorId: input.slot.doctorId,
      status: "scheduled",
      scheduledAt: input.slot.startsAt,
      checkedInAt: null,
      completedAt: null,
      version: 1,
    };
    this.appointments.push(appt);
    return appt;
  }

  public saveCheckinToken(token: MemoryCheckinToken): void {
    this.checkinTokens.push(token);
  }

  public findCheckinToken(tokenHash: string, appointmentId: string): MemoryCheckinToken | undefined {
    return this.checkinTokens.find(
      (t) => t.tokenHash === tokenHash && t.appointmentId === appointmentId
    );
  }

  public findAppointment(appointmentId: string): MemoryAppointment | undefined {
    return this.appointments.find((a) => a.id === appointmentId);
  }

  public listPharmacyStock(facilityId: string): PharmacyStockItem[] {
    const scoped = this.pharmacyStock.filter((s) => s.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.pharmacyStock.filter((s) => s.facilityId === DEFAULT_FACILITY);
  }

  public findPharmacyStock(id: string): PharmacyStockItem | undefined {
    return this.pharmacyStock.find((s) => s.id === id);
  }

  public addPharmacyStock(item: Omit<PharmacyStockItem, "id">): PharmacyStockItem {
    const created: PharmacyStockItem = { id: `stk-${Date.now()}`, ...item };
    this.pharmacyStock.unshift(created);
    return created;
  }

  public listPharmacyOrders(facilityId: string): PharmacyOrder[] {
    const scoped = this.pharmacyOrders.filter((o) => o.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.pharmacyOrders.filter((o) => o.facilityId === DEFAULT_FACILITY);
  }

  public findPharmacyOrder(id: string): PharmacyOrder | undefined {
    return this.pharmacyOrders.find((o) => o.id === id);
  }

  public listBills(facilityId: string): VisitBill[] {
    const scoped = this.bills.filter((b) => b.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.bills.filter((b) => b.facilityId === DEFAULT_FACILITY);
  }

  public findBill(id: string): VisitBill | undefined {
    return this.bills.find((b) => b.id === id);
  }

  public listNotifications(facilityId: string): AppNotification[] {
    const scoped = this.notifications.filter((n) => n.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.notifications.filter((n) => n.facilityId === DEFAULT_FACILITY);
  }

  public pushNotification(n: Omit<AppNotification, "id" | "read" | "createdAt">): AppNotification {
    const created: AppNotification = {
      id: `not-${Date.now()}`,
      ...n,
      read: false,
      createdAt: new Date().toISOString(),
    };
    this.notifications.unshift(created);
    return created;
  }

  public markAllNotificationsRead(facilityId: string): void {
    for (const n of this.notifications) {
      if (n.facilityId === facilityId || n.facilityId === DEFAULT_FACILITY) {
        n.read = true;
      }
    }
  }

  public listCarePlans(encounterId: string): CarePlanEntry[] {
    return this.carePlans.get(encounterId) ?? [];
  }

  public addCarePlan(encounterId: string, entry: Omit<CarePlanEntry, "id" | "createdAt">): CarePlanEntry {
    const created: CarePlanEntry = {
      id: `cp-${Date.now()}`,
      ...entry,
      createdAt: new Date().toISOString(),
    };
    const existing = this.carePlans.get(encounterId) ?? [];
    this.carePlans.set(encounterId, [created, ...existing]);
    return created;
  }

  public computeReportSealHash(report: ReportRecord): string {
    const canonical = JSON.stringify({
      id: report.id,
      testName: report.testName,
      releasedAt: report.releasedAt,
      rows: report.rows.map((r) => ({
        analyte: r.analyte,
        value: r.value,
        unit: r.unit,
        referenceRange: r.referenceRange,
        flag: r.flag,
      })),
    });
    return createHash("sha256").update(canonical).digest("hex");
  }

  public sealReport(report: ReportRecord): { sealHash: string; sealCode: string } {
    const sealHash = this.computeReportSealHash(report);
    const short = sealHash.slice(0, 12).toUpperCase();
    const sealCode = `${short.slice(0, 4)}-${short.slice(4, 8)}-${short.slice(8, 12)}`;
    report.sealHash = sealHash;
    report.sealCode = sealCode;
    return { sealHash, sealCode };
  }

  public computeQueueImpact(
    facilityId: string,
    orderId: string,
    targetPriority: PriorityLevel,
    minutesPerSample = 4
  ): QueueImpactResult | null {
    const active = this.listQueue(facilityId).filter(
      (q) => q.status !== "released" && q.status !== "cancelled"
    );
    const target = active.find((q) => q.id === orderId);
    if (!target) return null;

    const beforeWaits = new Map<string, number>();
    active.forEach((q, idx) => beforeWaits.set(q.id, idx * minutesPerSample));

    const simulated = active
      .map((q) => (q.id === orderId ? { ...q, priority: targetPriority } : q))
      .sort((a, b) => {
        const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (pDiff !== 0) return pDiff;
        return a.insertionSequence - b.insertionSequence;
      });

    const affected: QueueImpactItem[] = [];
    simulated.forEach((q, idx) => {
      const before = beforeWaits.get(q.id) ?? 0;
      const after = idx * minutesPerSample;
      const delta = after - before;
      if (delta !== 0) {
        affected.push({
          id: q.id,
          token: q.token,
          testName: q.testName,
          beforeWaitMin: before,
          afterWaitMin: after,
          deltaMin: delta,
        });
      }
    });

    const targetAfterIdx = simulated.findIndex((q) => q.id === orderId);
    const targetDeltaMin = targetAfterIdx * minutesPerSample - (beforeWaits.get(orderId) ?? 0);

    return {
      orderId,
      targetPriority,
      targetToken: target.token,
      minutesPerSample,
      targetDeltaMin,
      affected,
    };
  }

  public listFamilyGrants(facilityId: string): FamilyGrant[] {
    const scoped = this.familyGrants.filter((g) => g.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.familyGrants.filter((g) => g.facilityId === DEFAULT_FACILITY);
  }

  public createFamilyGrant(input: {
    facilityId: string;
    caregiverName: string;
    relation: string;
    durationDays: number;
  }): FamilyGrant {
    const now = Date.now();
    const grant: FamilyGrant = {
      id: `fam-${now}-${Math.random().toString(36).slice(2, 5)}`,
      facilityId: input.facilityId,
      caregiverName: input.caregiverName.trim(),
      relation: input.relation.trim(),
      durationDays: input.durationDays,
      expiresAt: new Date(now + input.durationDays * 86_400_000).toISOString(),
      revokedAt: null,
      createdAt: new Date(now).toISOString(),
    };
    this.familyGrants.unshift(grant);
    return grant;
  }

  public revokeFamilyGrant(id: string): FamilyGrant | null {
    const grant = this.familyGrants.find((g) => g.id === id);
    if (!grant) return null;
    grant.revokedAt = new Date().toISOString();
    return grant;
  }

  public recordAccess(entry: Omit<RecordAccessEntry, "id" | "accessedAt">): void {
    this.accessLog.unshift({
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      ...entry,
      accessedAt: new Date().toISOString(),
    });
  }

  public listAccessLog(facilityId: string): RecordAccessEntry[] {
    const scoped = this.accessLog.filter((a) => a.facilityId === facilityId);
    return scoped.length > 0 ? scoped : this.accessLog.filter((a) => a.facilityId === DEFAULT_FACILITY);
  }
}

export const workflowStore = new WorkflowMemoryStore();
