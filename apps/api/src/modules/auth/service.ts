/**
 * Auth service — dev-bypass JWT issuance + Keycloak-compatible session helpers.
 *
 * In production, tokens come from Keycloak (OIDC). This service:
 *   - issues HS256 dev tokens signed with AUTH_JWT_SECRET for local/training use
 *   - resolves facilityName for /auth/me responses
 *   - is intentionally NOT exposed for production sign-in — that goes through Keycloak
 */

import { createHash, randomBytes } from "node:crypto";
import { type FastifyInstance } from "fastify";

// ─── Facility lookup (synthetic, mirrors seed data) ───────────────────────────

const FACILITY_NAMES: Record<string, string> = {
  "00000000-0000-4000-8000-000000000101": "Central Hospital",
  "00000000-0000-4000-8000-000000000102": "North Clinic",
  "00000000-0000-4000-8000-000000000103": "East Diagnostic Centre",
};

export function resolveFacilityName(facilityId: string): string {
  return FACILITY_NAMES[facilityId] ?? "Unknown Facility";
}

// ─── Dev / training JWT issuance ──────────────────────────────────────────────
// Only available when NODE_ENV !== "production".
// Claims mirror Keycloak token structure so the auth plugin works identically.

export interface DevTokenPayload {
  sub: string;
  email: string;
  name: string;
  organization_id: string;
  facility_id: string;
  role: string;
  locale: string;
  mfa_enabled: boolean;
}

export async function issueDevToken(
  app: FastifyInstance,
  payload: DevTokenPayload
): Promise<string> {
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("Dev token issuance is disabled in production");
  }
  // 8-hour session lifetime
  return app.jwt.sign(payload as unknown as Record<string, unknown>, { expiresIn: "8h" });
}

// ─── One-time check-in token ──────────────────────────────────────────────────
// Plain token is shown to patient (or reception staff).
// Only the SHA-256 hash is stored in the DB — the plain token is never persisted.

export function generateCheckinToken(): { plain: string; hash: string } {
  const plain = randomBytes(16).toString("hex").toUpperCase(); // 32-char uppercase hex
  const hash = createHash("sha256").update(plain).digest("hex");
  return { plain, hash };
}

export function hashCheckinToken(plain: string): string {
  return createHash("sha256").update(plain).digest("hex");
}
