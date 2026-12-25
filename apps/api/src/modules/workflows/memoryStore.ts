import { EventEmitter } from "node:events";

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
  status: "draft" | "verified" | "released";
  releasedAt: string | null;
  reviewRequestedAt: string | null;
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
        status: "verified",
        releasedAt: null,
        reviewRequestedAt: null,
        rows: [{ analyte: "HbA1c", value: "6.4", unit: "%", referenceRange: "4.0 - 5.6", flag: "H" }],
      },
      {
        id: "rep-2",
        facilityId: DEFAULT_FACILITY,
        orderId: "ord-5",
        patientId: "10000000-0000-4000-8000-000000000001",
        testName: "Liver Function Panel",
        status: "released",
        releasedAt: new Date(now - 20 * 60_000).toISOString(),
        reviewRequestedAt: null,
        rows: [{ analyte: "ALT", value: "24", unit: "U/L", referenceRange: "7 - 56", flag: null }],
      },
      {
        id: "rep-3",
        facilityId: DEFAULT_FACILITY,
        orderId: "ord-2",
        patientId: "10000000-0000-4000-8000-000000000002",
        testName: "Complete Blood Count",
        status: "draft",
        releasedAt: null,
        reviewRequestedAt: null,
        rows: [{ analyte: "Haemoglobin", value: "11.2", unit: "g/dL", referenceRange: "12.0 - 15.5", flag: "L" }],
      },
    ];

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
}

export const workflowStore = new WorkflowMemoryStore();
