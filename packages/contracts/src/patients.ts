import { z } from "zod";
import { IdSchema, NexusIdSchema, TimestampSchema } from "./common.js";

// ─── Patient (minimum necessary fields per role) ──────────────────────────────

export const PatientSummarySchema = z.object({
  id: IdSchema,
  nexusId: NexusIdSchema,
  displayName: z.string(),   // "Given Family" — never translated
  dateOfBirth: z.string().date(),
  sex: z.enum(["M", "F", "O", "U"]), // M/F/Other/Unknown
  facilityId: IdSchema,
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});

export type PatientSummary = z.infer<typeof PatientSummarySchema>;

export const PatientSearchQuerySchema = z.object({
  q: z.string().min(1).max(100), // name, Nexus ID or approved identifier
  facilityId: IdSchema,
  limit: z.coerce.number().int().min(1).max(20).default(10),
  cursor: z.string().optional(),
});

export type PatientSearchQuery = z.infer<typeof PatientSearchQuerySchema>;

// ─── Nexus ID ─────────────────────────────────────────────────────────────────

export const NexusIdResponseSchema = z.object({
  nexusId: NexusIdSchema,
  patientId: IdSchema,
  issuedAt: TimestampSchema,
});

export type NexusIdResponse = z.infer<typeof NexusIdResponseSchema>;

// ─── Check-in token ───────────────────────────────────────────────────────────

export const CheckInTokenRequestSchema = z.object({
  patientId: IdSchema,
  appointmentId: IdSchema,
  facilityId: IdSchema,
  idempotencyKey: z.string().uuid(),
});

export const CheckInTokenResponseSchema = z.object({
  token: z.string(),            // one-time code shown to patient (plain)
  expiresAt: TimestampSchema,   // 90 seconds from issue
  appointmentId: IdSchema,
});

export type CheckInTokenResponse = z.infer<typeof CheckInTokenResponseSchema>;

export const RedeemCheckInTokenSchema = z.object({
  token: z.string(),
  appointmentId: IdSchema,
  facilityId: IdSchema,
  idempotencyKey: z.string().uuid(),
});
