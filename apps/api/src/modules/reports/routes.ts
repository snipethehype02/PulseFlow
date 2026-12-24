import type { FastifyPluginAsync } from "fastify";

export const reportRoutes: FastifyPluginAsync = async (app) => {
  // GET /reports/:id — get report (enforces release state and patient ownership)
  app.get(
    "/:id",
    {
      preHandler: [app.requireRole("doctor", "laboratory", "patient_assisted")],
      schema: {
        tags: ["reports"],
        summary: "Get a report (released reports only for patient_assisted role)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP8", correlationId: _req.id });
    }
  );

  // GET /reports/:id/download — authorized pre-signed URL for PDF
  app.get(
    "/:id/download",
    {
      preHandler: [app.requireRole("doctor", "laboratory", "patient_assisted")],
      schema: {
        tags: ["reports"],
        summary: "Get a temporary authorized download URL for a report PDF",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP8", correlationId: _req.id });
    }
  );

  // POST /reports/:id/release — explicitly release a verified report (lab only)
  app.post(
    "/:id/release",
    {
      preHandler: [app.requireRole("laboratory")],
      schema: {
        tags: ["reports"],
        summary: "Release a verified report (makes it accessible to patient)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP8", correlationId: _req.id });
    }
  );

  // POST /reports/:id/review — patient requests clinician review
  app.post(
    "/:id/review",
    {
      preHandler: [app.requireRole("patient_assisted", "doctor")],
      schema: {
        tags: ["reports"],
        summary: "Request clinician review of a released report",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP8", correlationId: _req.id });
    }
  );
};
