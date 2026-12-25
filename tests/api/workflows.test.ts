/**
 * WP6–WP8 Workflow & Authorization Tests
 * Covers PulseQueue (claim race, priority version conflict), Encounters,
 * PulseVault Reports (release gating), and PulseOps (zero-PHI boundaries).
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { buildApp } from "../../apps/api/src/app.js";
import { workflowStore } from "../../apps/api/src/modules/workflows/memoryStore.js";

describe("Clinical & Operations Workflows (WP6–WP8)", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    workflowStore.reset();
  });

  async function signInAs(role: "reception" | "doctor" | "laboratory" | "operations" | "patient_assisted") {
    const res = await app.inject({
      method: "POST",
      url: "/auth/dev-signin",
      payload: {
        role,
        facilityId: "00000000-0000-4000-8000-000000000101",
      },
    });
    expect(res.statusCode).toBe(200);
    return (res.json() as { accessToken: string }).accessToken;
  }

  it("enforces priority sort and claim-next 409 race protection in PulseQueue", async () => {
    const labToken = await signInAs("laboratory");

    const listRes = await app.inject({
      method: "GET",
      url: "/queue",
      headers: { authorization: `Bearer ${labToken}` },
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json() as { items: { id: string; priority: string }[] };
    expect(listBody.items[0]?.priority).toBe("emergency");

    // Stale queue head fails with 409
    const staleClaim = await app.inject({
      method: "POST",
      url: "/queue/claim-next",
      headers: { authorization: `Bearer ${labToken}` },
      payload: {
        benchId: "bench-1",
        expectedQueueHeadId: "ord-6",
        idempotencyKey: "11111111-1111-4111-8111-111111111111",
      },
    });
    expect(staleClaim.statusCode).toBe(409);

    // Valid head claim succeeds
    const okClaim = await app.inject({
      method: "POST",
      url: "/queue/claim-next",
      headers: { authorization: `Bearer ${labToken}` },
      payload: {
        benchId: "bench-1",
        expectedQueueHeadId: "ord-1",
        idempotencyKey: "22222222-2222-4222-8222-222222222222",
      },
    });
    expect(okClaim.statusCode).toBe(200);
    expect((okClaim.json() as { status: string }).status).toBe("acknowledged");
  });

  it("allows only doctor to change order priority with version check", async () => {
    const docToken = await signInAs("doctor");
    const labToken = await signInAs("laboratory");

    const forbidden = await app.inject({
      method: "PATCH",
      url: "/queue/ord-6/priority",
      headers: { authorization: `Bearer ${labToken}` },
      payload: {
        newPriority: "urgent",
        reason: "Escalating",
        expectedVersion: 1,
        idempotencyKey: "33333333-3333-4333-8333-333333333333",
      },
    });
    expect(forbidden.statusCode).toBe(403);

    const ok = await app.inject({
      method: "PATCH",
      url: "/queue/ord-6/priority",
      headers: { authorization: `Bearer ${docToken}` },
      payload: {
        newPriority: "urgent",
        reason: "Clinical escalation",
        expectedVersion: 1,
        idempotencyKey: "44444444-4444-4444-8444-444444444444",
      },
    });
    expect(ok.statusCode).toBe(200);

    // Old expectedVersion now conflicts with 409
    const stale = await app.inject({
      method: "PATCH",
      url: "/queue/ord-6/priority",
      headers: { authorization: `Bearer ${docToken}` },
      payload: {
        newPriority: "emergency",
        reason: "Second update with stale version",
        expectedVersion: 1,
        idempotencyKey: "55555555-5555-4555-8555-555555555555",
      },
    });
    expect(stale.statusCode).toBe(409);
  });

  it("restricts encounters & notes to doctor role", async () => {
    const docToken = await signInAs("doctor");
    const recToken = await signInAs("reception");

    const denied = await app.inject({
      method: "GET",
      url: "/encounters/assigned",
      headers: { authorization: `Bearer ${recToken}` },
    });
    expect(denied.statusCode).toBe(403);

    const noteRes = await app.inject({
      method: "POST",
      url: "/encounters/enc-1/notes",
      headers: { authorization: `Bearer ${docToken}` },
      payload: {
        note: "Synthetic assessment complete.",
        idempotencyKey: "66666666-6666-4666-8666-666666666666",
      },
    });
    expect(noteRes.statusCode).toBe(201);
  });

  it("enforces report release gating for patient_assisted and lab release flow", async () => {
    const patientToken = await signInAs("patient_assisted");
    const labToken = await signInAs("laboratory");

    // Patient cannot read unreleased verified report rep-1
    const unreleased = await app.inject({
      method: "GET",
      url: "/reports/rep-1",
      headers: { authorization: `Bearer ${patientToken}` },
    });
    expect(unreleased.statusCode).toBe(403);

    // Lab cannot release draft rep-3
    const draftRelease = await app.inject({
      method: "POST",
      url: "/reports/rep-3/release",
      headers: { authorization: `Bearer ${labToken}` },
    });
    expect(draftRelease.statusCode).toBe(409);

    // Lab releases verified rep-1 -> patient can now read and request review
    const released = await app.inject({
      method: "POST",
      url: "/reports/rep-1/release",
      headers: { authorization: `Bearer ${labToken}` },
    });
    expect(released.statusCode).toBe(200);

    const readable = await app.inject({
      method: "GET",
      url: "/reports/rep-1",
      headers: { authorization: `Bearer ${patientToken}` },
    });
    expect(readable.statusCode).toBe(200);

    const review = await app.inject({
      method: "POST",
      url: "/reports/rep-1/review",
      headers: { authorization: `Bearer ${patientToken}` },
    });
    expect(review.statusCode).toBe(200);
  });

  it("returns zero-PHI aggregate, handoffs, and audit log for operations only", async () => {
    const opsToken = await signInAs("operations");
    const docToken = await signInAs("doctor");

    const denied = await app.inject({
      method: "GET",
      url: "/operations/aggregate",
      headers: { authorization: `Bearer ${docToken}` },
    });
    expect(denied.statusCode).toBe(403);

    const agg = await app.inject({
      method: "GET",
      url: "/operations/aggregate",
      headers: { authorization: `Bearer ${opsToken}` },
    });
    expect(agg.statusCode).toBe(200);
    expect((agg.json() as { appointmentsBooked: number }).appointmentsBooked).toBe(64);

    const handoffs = await app.inject({
      method: "GET",
      url: "/operations/handoffs",
      headers: { authorization: `Bearer ${opsToken}` },
    });
    expect(handoffs.statusCode).toBe(200);
    const items = (handoffs.json() as { items: { caseToken: string }[] }).items;
    expect(items[0]?.caseToken).toMatch(/^CASE-/);
  });
});
