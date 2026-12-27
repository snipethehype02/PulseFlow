import type { FastifyPluginAsync } from "fastify";
import { workflowStore } from "../workflows/memoryStore.js";

export const operationsRoutes: FastifyPluginAsync = async (app) => {
  // GET /operations/aggregate — facility counts, no clinical content
  app.get(
    "/aggregate",
    {
      preHandler: [app.requireRole("operations")],
      schema: {
        tags: ["operations"],
        summary: "Facility aggregate counts for PulseOps (no clinical content)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => {
      const queue = workflowStore.listQueue(req.staff.facilityId);
      const reports = workflowStore.listReports(req.staff.facilityId, false);
      return {
        facilityId: req.staff.facilityId,
        asOf: new Date().toISOString(),
        appointmentsBooked: 64,
        appointmentsCheckedIn: 49,
        oldestRoutineWaitMinutes: 34,
        pendingLabReceipts: queue.filter((q) => q.status === "ordered").length,
        overdueHandoffs: 3,
        reportsPendingRelease: reports.filter((r) => r.status === "verified").length,
      };
    }
  );

  // GET /operations/handoffs — overdue items (opaque tokens only, no PHI)
  app.get(
    "/handoffs",
    {
      preHandler: [app.requireRole("operations")],
      schema: {
        tags: ["operations"],
        summary: "List overdue handoff items (opaque case tokens, no clinical detail)",
        security: [{ bearerAuth: [] }],
      },
    },
    async () => ({
      items: [
        { id: "ov-1", caseToken: "CASE-8841", teamKey: "teamLab", overdueMinutes: 18 },
        { id: "ov-2", caseToken: "CASE-8837", teamKey: "teamClinic", overdueMinutes: 12 },
        { id: "ov-3", caseToken: "CASE-8829", teamKey: "teamReception", overdueMinutes: 9 },
      ],
      nextCursor: null,
    })
  );

  // GET /operations/audit — audit log (no report body or PHI)
  app.get(
    "/audit",
    {
      preHandler: [app.requireRole("operations")],
      schema: {
        tags: ["operations"],
        summary: "Audit event log (actor, action, outcome — no PHI)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => ({
      items: workflowStore.listAudits(req.staff.facilityId),
      nextCursor: null,
    })
  );

  // GET /operations/notifications — in-app notifications for signed-in staff
  app.get(
    "/notifications",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["operations"],
        summary: "List facility notifications",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => ({
      items: workflowStore.listNotifications(req.staff.facilityId),
    })
  );

  // POST /operations/notifications/read — mark all notifications read
  app.post(
    "/notifications/read",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["operations"],
        summary: "Mark all facility notifications as read",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => {
      workflowStore.markAllNotificationsRead(req.staff.facilityId);
      return { ok: true };
    }
  );
};
