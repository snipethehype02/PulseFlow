import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../../apps/api/src/app.js";
import { workflowStore } from "../../apps/api/src/modules/workflows/memoryStore.js";

const FACILITY = "00000000-0000-4000-8000-000000000101";

describe("Patient & Hospital Safety Innovations", () => {
  beforeEach(() => {
    workflowStore.reset();
  });

  it("blocks release of a critical result until a doctor acknowledges, then seals it with SHA-256", async () => {
    const app = await buildApp();
    try {
      const labAuth = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "laboratory", facilityId: FACILITY },
      });
      const labH = { authorization: `Bearer ${labAuth.json().accessToken}` };

      const docAuth = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "doctor", facilityId: FACILITY },
      });
      const docH = { authorization: `Bearer ${docAuth.json().accessToken}` };

      // Blocked before doctor acknowledgment
      const blocked = await app.inject({
        method: "POST",
        url: "/reports/rep-4/release",
        headers: labH,
      });
      expect(blocked.statusCode).toBe(409);
      expect(blocked.json().code).toBe("CRITICAL_REQUIRES_DOCTOR_ACK");

      // Doctor acknowledges
      const ack = await app.inject({
        method: "POST",
        url: "/reports/rep-4/acknowledge",
        headers: docH,
      });
      expect(ack.statusCode).toBe(200);
      expect(ack.json().report.doctorAcknowledgedAt).toBeTruthy();

      // Now lab releases and report is SHA-256 sealed
      const released = await app.inject({
        method: "POST",
        url: "/reports/rep-4/release",
        headers: labH,
      });
      expect(released.statusCode).toBe(200);
      expect(released.json().report.sealCode).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/);

      // Verify seal passes
      const verify = await app.inject({
        method: "GET",
        url: "/reports/rep-4/verify-seal",
        headers: docH,
      });
      expect(verify.statusCode).toBe(200);
      expect(verify.json().valid).toBe(true);
    } finally {
      await app.close();
    }
  });

  it("calculates transparent lab queue wait-time tradeoff when bumping priority", async () => {
    const app = await buildApp();
    try {
      const docAuth = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "doctor", facilityId: FACILITY },
      });
      const docH = { authorization: `Bearer ${docAuth.json().accessToken}` };

      const impact = await app.inject({
        method: "GET",
        url: "/queue/impact?orderId=ord-6&targetPriority=emergency",
        headers: docH,
      });
      expect(impact.statusCode).toBe(200);
      expect(impact.json().targetDeltaMin).toBeLessThan(0);
      expect(impact.json().affected.some((a: { deltaMin: number }) => a.deltaMin > 0)).toBe(true);
    } finally {
      await app.close();
    }
  });

  it("supports time-limited family grants, revoke, access log, and pharmacy ask-doctor", async () => {
    const app = await buildApp();
    try {
      const patAuth = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "patient_assisted", facilityId: FACILITY },
      });
      const patH = { authorization: `Bearer ${patAuth.json().accessToken}` };

      const labAuth = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "laboratory", facilityId: FACILITY },
      });
      const labH = { authorization: `Bearer ${labAuth.json().accessToken}` };

      // Create & revoke family grant
      const created = await app.inject({
        method: "POST",
        url: "/family/grants",
        headers: patH,
        payload: { caregiverName: "Arjun Patel", relation: "Brother", durationDays: 14 },
      });
      expect(created.statusCode).toBe(201);
      const grantId = created.json().grant.id;

      const revoked = await app.inject({
        method: "POST",
        url: `/family/grants/${grantId}/revoke`,
        headers: patH,
      });
      expect(revoked.statusCode).toBe(200);
      expect(revoked.json().grant.revokedAt).toBeTruthy();

      // Reading a released report adds to access transparency log
      await app.inject({ method: "GET", url: "/reports/rep-2", headers: patH });
      const logRes = await app.inject({ method: "GET", url: "/family/access-log", headers: patH });
      expect(logRes.statusCode).toBe(200);
      expect(logRes.json().items.length).toBeGreaterThanOrEqual(3);

      // Pharmacist asks doctor for clarification
      const ask = await app.inject({
        method: "POST",
        url: "/pharmacy/orders/rx-2/ask",
        headers: labH,
        payload: { question: "Confirm kidney function before dispensing Metformin?" },
      });
      expect(ask.statusCode).toBe(200);
      expect(ask.json().order.doctorQuestion).toContain("kidney function");
    } finally {
      await app.close();
    }
  });
});
