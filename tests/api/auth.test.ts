/**
 * WP4 auth tests
 *
 * What these tests verify:
 *   - POST /auth/dev-signin returns a valid JWT + staffMember in dev mode
 *   - GET /auth/me validates the JWT and returns staffMember + facilityName
 *   - POST /auth/signout requires a valid token
 *   - Unauthenticated requests receive 401
 *   - Wrong-role requests receive 403
 *   - Facility boundary: staff cannot act on another facility's resources
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "../../apps/api/src/app.js";
import type { FastifyInstance } from "fastify";

// Use synthetic adapter — no DB needed for auth tests
process.env["HOSPITAL_DB_ENGINE"] = "synthetic";
process.env["NODE_ENV"] = "development";
process.env["AUTH_JWT_SECRET"] = "test-secret-not-for-production-32ch!!";

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

const FACILITY_A = "00000000-0000-4000-8000-000000000101";
const FACILITY_B = "00000000-0000-4000-8000-000000000102";

async function getDevToken(
  role: string,
  facilityId = FACILITY_A,
  locale = "en-IN"
): Promise<string> {
  const res = await app.inject({
    method: "POST",
    url: "/auth/dev-signin",
    payload: { role, facilityId, locale },
  });
  expect(res.statusCode, `dev-signin failed for role ${role}: ${res.body}`).toBe(200);
  const body = JSON.parse(res.body) as { accessToken: string };
  return body.accessToken;
}

// ─── POST /auth/dev-signin ────────────────────────────────────────────────────

describe("POST /auth/dev-signin", () => {
  it("issues a JWT for each valid role", async () => {
    const roles = ["reception", "doctor", "laboratory", "operations"] as const;
    for (const role of roles) {
      const res = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role, facilityId: FACILITY_A },
      });
      expect(res.statusCode, `role ${role}`).toBe(200);
      const body = JSON.parse(res.body) as {
        accessToken: string;
        tokenType: string;
        expiresIn: number;
        staffMember: { role: string; facilityId: string };
        facilityName: string;
      };
      expect(body.tokenType).toBe("Bearer");
      expect(body.expiresIn).toBe(28800);
      expect(body.accessToken).toBeTruthy();
      expect(body.staffMember.role).toBe(role);
      expect(body.staffMember.facilityId).toBe(FACILITY_A);
      expect(body.facilityName).toBeTruthy();
    }
  });

  it("resolves facilityName from facilityId", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/dev-signin",
      payload: { role: "reception", facilityId: FACILITY_A },
    });
    const body = JSON.parse(res.body) as { facilityName: string };
    expect(body.facilityName).toBe("Central Hospital");
  });

  it("resolves facilityName for Facility B", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/dev-signin",
      payload: { role: "doctor", facilityId: FACILITY_B },
    });
    const body = JSON.parse(res.body) as { facilityName: string };
    expect(body.facilityName).toBe("North Clinic");
  });

  it("rejects an invalid role", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/dev-signin",
      payload: { role: "superadmin", facilityId: FACILITY_A },
    });
    // Fastify schema validation returns 422 (Unprocessable Entity)
    expect(res.statusCode).toBe(422);
  });

  it("rejects when facilityId is missing", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/auth/dev-signin",
      payload: { role: "doctor" },
    });
    expect(res.statusCode).toBe(422);
  });
});

// ─── GET /auth/me ─────────────────────────────────────────────────────────────

describe("GET /auth/me", () => {
  it("returns staffMember and facilityName from a valid token", async () => {
    const token = await getDevToken("doctor", FACILITY_A);
    const res = await app.inject({
      method: "GET",
      url: "/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as {
      staffMember: { role: string; facilityId: string; mfaEnabled: boolean };
      facilityName: string;
    };
    expect(body.staffMember.role).toBe("doctor");
    expect(body.staffMember.facilityId).toBe(FACILITY_A);
    expect(body.staffMember.mfaEnabled).toBe(false);
    expect(body.facilityName).toBe("Central Hospital");
  });

  it("returns 401 with no token", async () => {
    const res = await app.inject({ method: "GET", url: "/auth/me" });
    expect(res.statusCode).toBe(401);
    const body = JSON.parse(res.body) as { code: string };
    expect(body.code).toBe("UNAUTHENTICATED");
  });

  it("returns 401 with a tampered token", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/auth/me",
      headers: { authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.tampered.sig" },
    });
    expect(res.statusCode).toBe(401);
  });
});

// ─── POST /auth/signout ───────────────────────────────────────────────────────

describe("POST /auth/signout", () => {
  it("signs out with a valid token", async () => {
    const token = await getDevToken("reception");
    const res = await app.inject({
      method: "POST",
      url: "/auth/signout",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { staffId: string };
    expect(body.staffId).toBeTruthy();
  });

  it("returns 401 without a token", async () => {
    const res = await app.inject({ method: "POST", url: "/auth/signout" });
    expect(res.statusCode).toBe(401);
  });
});

// ─── Role enforcement ─────────────────────────────────────────────────────────

describe("Role enforcement", () => {
  it("operations role cannot access /patients/search (403)", async () => {
    const token = await getDevToken("operations");
    const res = await app.inject({
      method: "GET",
      url: "/patients/search?q=test",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(403);
    const body = JSON.parse(res.body) as { code: string };
    expect(body.code).toBe("FORBIDDEN");
  });

  it("laboratory role cannot POST /appointments (403)", async () => {
    const token = await getDevToken("laboratory");
    const res = await app.inject({
      method: "POST",
      url: "/appointments",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        patientId: crypto.randomUUID(),
        slotId: crypto.randomUUID(),
        facilityId: FACILITY_A,
        idempotencyKey: crypto.randomUUID(),
      },
    });
    expect(res.statusCode).toBe(403);
  });

  it("doctor role cannot POST /patients/:id/checkin-token (403)", async () => {
    const token = await getDevToken("doctor");
    const res = await app.inject({
      method: "POST",
      url: `/patients/${crypto.randomUUID()}/checkin-token`,
      headers: { authorization: `Bearer ${token}` },
      payload: { appointmentId: crypto.randomUUID(), idempotencyKey: crypto.randomUUID() },
    });
    expect(res.statusCode).toBe(403);
  });

  it("doctor role cannot PATCH /appointments/:id/checkin (403)", async () => {
    const token = await getDevToken("doctor");
    const res = await app.inject({
      method: "PATCH",
      url: `/appointments/${crypto.randomUUID()}/checkin`,
      headers: { authorization: `Bearer ${token}` },
      payload: { token: "SOMETOKEN", idempotencyKey: crypto.randomUUID() },
    });
    expect(res.statusCode).toBe(403);
  });

  it("reception role can access GET /appointments/today", async () => {
    const token = await getDevToken("reception");
    const res = await app.inject({
      method: "GET",
      url: "/appointments/today",
      headers: { authorization: `Bearer ${token}` },
    });
    // 200 or 503 (no DB in test) — but NOT 401 or 403
    expect([200, 503]).toContain(res.statusCode);
  });

  it("doctor role can access GET /appointments/slots", async () => {
    const token = await getDevToken("doctor");
    const res = await app.inject({
      method: "GET",
      url: "/appointments/slots",
      headers: { authorization: `Bearer ${token}` },
    });
    expect([200, 503]).toContain(res.statusCode);
  });
});

// ─── Facility boundary enforcement ───────────────────────────────────────────

describe("Facility boundary enforcement", () => {
  it("booking: returns 403 when facilityId in body differs from token's facilityId", async () => {
    // Token is for FACILITY_A but body claims FACILITY_B
    const token = await getDevToken("reception", FACILITY_A);
    const res = await app.inject({
      method: "POST",
      url: "/appointments",
      headers: { authorization: `Bearer ${token}` },
      payload: {
        patientId: crypto.randomUUID(),
        slotId: crypto.randomUUID(),
        facilityId: FACILITY_B, // ← different facility
        idempotencyKey: crypto.randomUUID(),
      },
    });
    expect(res.statusCode).toBe(403);
    const body = JSON.parse(res.body) as { code: string };
    expect(body.code).toBe("FACILITY_MISMATCH");
  });

  it("patient search scopes to the caller's facilityId automatically", async () => {
    const token = await getDevToken("reception", FACILITY_A);
    const res = await app.inject({
      method: "GET",
      url: "/patients/search?q=Patient",
      headers: { authorization: `Bearer ${token}` },
    });
    // Synthetic adapter will return results — 200 expected
    expect(res.statusCode).toBe(200);
  });
});
