import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../../apps/api/src/app.js";
import { workflowStore } from "../../apps/api/src/modules/workflows/memoryStore.js";

const FACILITY = "00000000-0000-4000-8000-000000000101";

describe("Pharmacy, Billing, Undo Check-in, Notifications & Care Plan", () => {
  beforeEach(() => {
    workflowStore.reset();
  });

  it("supports pharmacy stock management and prescription hand-over", async () => {
    const app = await buildApp();
    try {
      const signIn = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "laboratory", facilityId: FACILITY },
      });
      const h = { authorization: `Bearer ${signIn.json().accessToken}` };

      const stock = await app.inject({ method: "GET", url: "/pharmacy/stock", headers: h });
      expect(stock.statusCode).toBe(200);
      expect(stock.json().items.length).toBeGreaterThanOrEqual(4);

      const added = await app.inject({
        method: "POST",
        url: "/pharmacy/stock",
        headers: h,
        payload: { medicineName: "Azithromycin", strength: "500 mg", quantity: 40 },
      });
      expect(added.statusCode).toBe(201);

      const handOver = await app.inject({
        method: "POST",
        url: "/pharmacy/orders/rx-1/hand-over",
        headers: h,
      });
      expect(handOver.statusCode).toBe(200);
      expect(handOver.json().order.status).toBe("handed_over");
    } finally {
      await app.close();
    }
  });

  it("supports undo check-in, missed visit, and visit billing", async () => {
    const app = await buildApp();
    try {
      const signIn = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "reception", facilityId: FACILITY },
      });
      const h = { authorization: `Bearer ${signIn.json().accessToken}` };

      const undo = await app.inject({
        method: "PATCH",
        url: "/appointments/40000000-0000-4000-8000-000000000001/undo-checkin",
        headers: h,
      });
      expect(undo.statusCode).toBe(200);
      expect(undo.json().appointment.status).toBe("scheduled");

      const missed = await app.inject({
        method: "PATCH",
        url: "/appointments/40000000-0000-4000-8000-000000000002/missed",
        headers: h,
      });
      expect(missed.statusCode).toBe(200);
      expect(missed.json().appointment.status).toBe("no_show");

      const pay = await app.inject({
        method: "POST",
        url: "/appointments/bills/bill-1/pay",
        headers: h,
      });
      expect(pay.statusCode).toBe(200);
      expect(pay.json().bill.status).toBe("paid");
    } finally {
      await app.close();
    }
  });

  it("supports doctor care plan and in-app notifications", async () => {
    const app = await buildApp();
    try {
      const signIn = await app.inject({
        method: "POST",
        url: "/auth/dev-signin",
        payload: { role: "doctor", facilityId: FACILITY },
      });
      const h = { authorization: `Bearer ${signIn.json().accessToken}` };

      const cp = await app.inject({
        method: "POST",
        url: "/encounters/enc-1/care-plan",
        headers: h,
        payload: {
          medicine: "Ferrous Sulfate 200 mg",
          schedule: "OD after lunch",
          followUpDays: 14,
        },
      });
      expect(cp.statusCode).toBe(201);

      const listCp = await app.inject({
        method: "GET",
        url: "/encounters/enc-1/care-plan",
        headers: h,
      });
      expect(listCp.statusCode).toBe(200);
      expect(listCp.json().items.length).toBe(1);

      const notifs = await app.inject({
        method: "GET",
        url: "/operations/notifications",
        headers: h,
      });
      expect(notifs.statusCode).toBe(200);
      expect(notifs.json().items.length).toBeGreaterThan(0);

      const readAll = await app.inject({
        method: "POST",
        url: "/operations/notifications/read",
        headers: h,
      });
      expect(readAll.statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });
});
