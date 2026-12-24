import { z } from "zod";
import { IdSchema, FacilityIdSchema, OrganizationIdSchema, StaffRoleSchema, LocaleSchema } from "./common.js";

// ─── Staff member (returned from /auth/me) ────────────────────────────────────

export const StaffMemberSchema = z.object({
  id: IdSchema,
  email: z.string().email(),
  displayName: z.string(),
  organizationId: OrganizationIdSchema,
  facilityId: FacilityIdSchema,
  role: StaffRoleSchema,
  preferredLocale: LocaleSchema,
  mfaEnabled: z.boolean(),
});

export type StaffMember = z.infer<typeof StaffMemberSchema>;

// ─── Session ──────────────────────────────────────────────────────────────────

export const SessionSchema = z.object({
  staffMember: StaffMemberSchema,
  expiresAt: z.string().datetime(),
  facilityName: z.string(),
});

export type Session = z.infer<typeof SessionSchema>;

// ─── OIDC token exchange (internal) ──────────────────────────────────────────

export const TokenExchangeResponseSchema = z.object({
  accessToken: z.string(),
  expiresIn: z.number().int(),
  tokenType: z.literal("Bearer"),
});

export type TokenExchangeResponse = z.infer<typeof TokenExchangeResponseSchema>;
