import type { FastifyPluginAsync } from "fastify";

export const patientRoutes: FastifyPluginAsync = async (app) => {
  // GET /patients/search
  app.get(
    "/search",
    {
      preHandler: [app.requireRole("reception", "doctor", "laboratory")],
      schema: {
        tags: ["patients"],
        summary: "Search patients by name or Nexus ID",
        security: [{ bearerAuth: [] }],
        querystring: {
          type: "object",
          required: ["q"],
          properties: {
            q: { type: "string", minLength: 1, maxLength: 100 },
            limit: { type: "integer", minimum: 1, maximum: 20, default: 10 },
            cursor: { type: "string" },
          },
        },
      },
    },
    async (req) => {
      // TODO WP2: delegate to hospital adapter
      // Server-side: enforce facilityId from req.staff.facilityId
      // Never allow cross-facility search
      const { q, limit = 10 } = req.query as { q: string; limit?: number; cursor?: string };
      app.log.info({ query: q, facilityId: req.staff.facilityId, limit }, "Patient search");

      // Stub — returns empty until adapter is wired
      return {
        items: [],
        nextCursor: null,
        total: 0,
        source: "stub — hospital adapter not yet connected",
      };
    }
  );

  // GET /patients/:id — full patient summary (role-filtered fields)
  app.get(
    "/:id",
    {
      preHandler: [app.requireRole("reception", "doctor", "laboratory")],
      schema: {
        tags: ["patients"],
        summary: "Get patient summary by ID",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string", format: "uuid" } },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      // TODO WP2: query hospital adapter, enforce facility boundary
      app.log.info({ patientId: id, facilityId: req.staff.facilityId }, "Patient fetch");
      return reply.status(404).send({
        code: "NOT_FOUND",
        message: "Patient not found",
        correlationId: req.id,
      });
    }
  );

  // POST /patients/:id/checkin-token — issue one-time check-in token
  app.post(
    "/:id/checkin-token",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["patients"],
        summary: "Issue a one-time check-in token for a patient appointment",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      // TODO WP4: generate token, hash it, store with 90s expiry
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP4", correlationId: _req.id });
    }
  );
};
