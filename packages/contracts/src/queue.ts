import { z } from "zod";
import { IdSchema, TimestampSchema } from "./common.js";

// ─── Priority ─────────────────────────────────────────────────────────────────

export const PrioritySchema = z.enum(["emergency", "urgent", "normal"]);
export type Priority = z.infer<typeof PrioritySchema>;

// ─── Lab order state machine ──────────────────────────────────────────────────
// ordered -> acknowledged -> started -> processed -> verified -> released

export const LabOrderStatusSchema = z.enum([
  "ordered",
  "acknowledged",
  "started",
  "processed",
  "verified",
  "released",
  "cancelled",
]);

export type LabOrderStatus = z.infer<typeof LabOrderStatusSchema>;

// ─── Lab order ────────────────────────────────────────────────────────────────

export const LabOrderSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  encounterId: IdSchema,
  facilityId: IdSchema,
  orderedById: IdSchema,         // doctor
  assignedLabId: IdSchema,
  testName: z.string(),
  priority: PrioritySchema,
  status: LabOrderStatusSchema,
  readyAt: TimestampSchema.nullable(),         // when sample became ready for processing
  insertionSequence: z.number().int(),         // immutable tie-break
  acknowledgedAt: TimestampSchema.nullable(),
  startedAt: TimestampSchema.nullable(),
  processedAt: TimestampSchema.nullable(),
  verifiedAt: TimestampSchema.nullable(),
  releasedAt: TimestampSchema.nullable(),
  benchId: IdSchema.nullable(),
  version: z.number().int(),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});

export type LabOrder = z.infer<typeof LabOrderSchema>;

// ─── Priority change ──────────────────────────────────────────────────────────

export const PriorityChangeSchema = z.object({
  orderId: IdSchema,
  newPriority: PrioritySchema,
  reason: z.string().min(1).max(500),
  authorId: IdSchema,
  expectedVersion: z.number().int(),
  idempotencyKey: z.string().uuid(),
});

// ─── Bench claim ──────────────────────────────────────────────────────────────

export const ClaimNextSchema = z.object({
  benchId: IdSchema,
  labId: IdSchema,
  technicianId: IdSchema,
  expectedQueueHeadId: IdSchema,  // prevents stale clicks
  idempotencyKey: z.string().uuid(),
});

// ─── Receipt ──────────────────────────────────────────────────────────────────

export const ReceiptSchema = z.object({
  id: IdSchema,
  orderId: IdSchema,
  event: z.enum([
    "acknowledged",
    "started",
    "processed",
    "critical_result",
    "priority_changed",
    "released",
  ]),
  actorId: IdSchema,
  actorRole: z.string(),
  timestamp: TimestampSchema,
  note: z.string().nullable(),
});

export type Receipt = z.infer<typeof ReceiptSchema>;
