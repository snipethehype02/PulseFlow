import { z } from "zod";
import { IdSchema, TimestampSchema } from "./common.js";

// ─── PulseOps aggregate ───────────────────────────────────────────────────────
// No clinical content. Opaque tokens and counts only.

export const FacilityAggregateSchema = z.object({
  facilityId: IdSchema,
  asOf: TimestampSchema,
  appointmentsBooked: z.number().int(),
  appointmentsCheckedIn: z.number().int(),
  oldestRoutineWaitMinutes: z.number().int().nullable(),
  pendingLabReceipts: z.number().int(),
  overdueHandoffs: z.number().int(),
  reportsPendingRelease: z.number().int(),
});

export type FacilityAggregate = z.infer<typeof FacilityAggregateSchema>;

// ─── Operational handoff item ─────────────────────────────────────────────────

export const HandoffItemSchema = z.object({
  id: IdSchema,
  caseToken: z.string(),           // opaque — never contains patient name or diagnosis
  responsibleTeam: z.string(),
  overdueMinutes: z.number().int().nullable(),
  status: z.enum(["pending", "in_progress", "resolved"]),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});

export type HandoffItem = z.infer<typeof HandoffItemSchema>;

// ─── Audit event ──────────────────────────────────────────────────────────────

export const AuditEventSchema = z.object({
  id: IdSchema,
  correlationId: z.string(),
  actorId: IdSchema,
  actorRole: z.string(),
  facilityId: IdSchema,
  action: z.string(),              // e.g. "report.release", "order.priority_change"
  objectType: z.string(),
  objectId: IdSchema,
  outcome: z.enum(["success", "failure", "denied"]),
  timestamp: TimestampSchema,
  // Note: no PHI, no report body, no PDF bytes in audit events
});

export type AuditEvent = z.infer<typeof AuditEventSchema>;
