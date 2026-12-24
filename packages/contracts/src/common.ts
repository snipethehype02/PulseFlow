import { z } from "zod";

// ─── Shared primitives ────────────────────────────────────────────────────────

export const IdSchema = z.string().uuid();
export const NexusIdSchema = z.string().regex(/^NX-[A-Z0-9]{10}$/);
export const TimestampSchema = z.string().datetime({ offset: false }); // UTC ISO-8601

export const FacilityIdSchema = IdSchema;
export const OrganizationIdSchema = IdSchema;

// ─── Pagination ───────────────────────────────────────────────────────────────

export const PaginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(), // keyset cursor — opaque string
});

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    nextCursor: z.string().nullable(),
    total: z.number().int().optional(),
  });

// ─── API error envelope ───────────────────────────────────────────────────────

export const ApiErrorSchema = z.object({
  code: z.string(),           // machine-readable, e.g. "FORBIDDEN", "STALE_VERSION"
  message: z.string(),        // human-readable, safe to display
  correlationId: z.string(),  // trace ID
  details: z.record(z.unknown()).optional(),
});

export type ApiError = z.infer<typeof ApiErrorSchema>;

// ─── Standard HTTP status codes used in PulseFlow ─────────────────────────────
// 401 Unauthenticated
// 403 Forbidden (authorization failed)
// 404 Not found / not accessible
// 409 Conflict: stale version, contested slot, bench claim race
// 422 Unprocessable entity: validation failure
// 503 Upstream (hospital adapter) unavailable

// ─── Idempotency ──────────────────────────────────────────────────────────────

export const IdempotencyKeySchema = z.string().uuid();

// ─── Locale ───────────────────────────────────────────────────────────────────

export const LocaleSchema = z.enum(["en-IN", "gu-IN", "hi-IN"]);
export type Locale = z.infer<typeof LocaleSchema>;

// ─── Roles ────────────────────────────────────────────────────────────────────

export const StaffRoleSchema = z.enum([
  "reception",
  "doctor",
  "laboratory",
  "operations",
  "patient_assisted", // restricted read-only mode
]);

export type StaffRole = z.infer<typeof StaffRoleSchema>;
