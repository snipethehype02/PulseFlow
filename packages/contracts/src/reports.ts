import { z } from "zod";
import { IdSchema, TimestampSchema } from "./common.js";

// ─── Report state machine ─────────────────────────────────────────────────────
// draft -> verified -> released

export const ReportStatusSchema = z.enum(["draft", "verified", "released", "superseded"]);
export type ReportStatus = z.infer<typeof ReportStatusSchema>;

// ─── Report version ───────────────────────────────────────────────────────────

export const ReportVersionSchema = z.object({
  id: IdSchema,
  reportId: IdSchema,
  orderId: IdSchema,
  patientId: IdSchema,
  facilityId: IdSchema,
  status: ReportStatusSchema,
  versionNumber: z.number().int().min(1),
  uploadedById: IdSchema,
  verifiedById: IdSchema.nullable(),
  releasedById: IdSchema.nullable(),
  objectKey: z.string(),           // random key in private object store
  mimeType: z.string(),
  sizeBytes: z.number().int(),
  sha256: z.string(),              // hex digest
  releasedAt: TimestampSchema.nullable(),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});

export type ReportVersion = z.infer<typeof ReportVersionSchema>;

// ─── Structured result rows ───────────────────────────────────────────────────

export const ResultRowSchema = z.object({
  id: IdSchema,
  reportVersionId: IdSchema,
  analyte: z.string(),
  value: z.string().nullable(),     // exact as reported — never generated
  unit: z.string().nullable(),
  referenceRange: z.string().nullable(),
  flag: z.enum(["H", "L", "HH", "LL", "A", "AA"]).nullable(),
  sourcePageRef: z.string().nullable(),
});

export type ResultRow = z.infer<typeof ResultRowSchema>;

// ─── Review request ───────────────────────────────────────────────────────────

export const ReviewRequestSchema = z.object({
  id: IdSchema,
  reportVersionId: IdSchema,
  patientId: IdSchema,
  requestedAt: TimestampSchema,
  status: z.enum(["pending", "responded", "closed"]),
  assignedDoctorId: IdSchema,
  reply: z.string().nullable(),
  repliedAt: TimestampSchema.nullable(),
  repliedById: IdSchema.nullable(),
  signedAt: TimestampSchema.nullable(),
});

export type ReviewRequest = z.infer<typeof ReviewRequestSchema>;
