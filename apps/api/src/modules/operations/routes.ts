import type { FastifyPluginAsync } from "fastify";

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
      // Returns counts only — no patient names, diagnoses, or report bodies
      return {
        facilityId: req.staff.facilityId,
        asOf: new Date().toISOString(),
        appointmentsBooked: 0,
        appointmentsCheckedIn: 0,
        oldestRoutineWaitMinutes: null,
        pendingLabReceipts: 0,
        overdueHandoffs: 0,
        reportsPendingRelease: 0,
      };
    }
  );

  // GET /operations/handoffs — overdue items (opaque tokens only)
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
    async () => ({ items: [], nextCursor: null })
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
    async () => ({ items: [], nextCursor: null })
  );
};
