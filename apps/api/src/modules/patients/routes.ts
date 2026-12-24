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
    async (req, reply) => {
      const { q, limit = 10 } = req.query as { q: string; limit?: number };
      const { facilityId } = req.staff;

      const result = await app.hospitalAdapter.searchPatients({
        facilityId,
        query: q,
        pagination: { limit },
      });

      if (!result.ok) {
        app.log.warn({ error: result.error }, "Hospital adapter unavailable during patient search");
        return reply.status(503).send({
          code: "HOSPITAL_SOURCE_UNAVAILABLE",
          message: "Patient search is temporarily unavailable — the hospital data source cannot be reached. Please try again shortly.",
          correlationId: req.id,
          lastAvailableAt: result.error.lastAvailableAt,
        });
      }

      return {
        items: result.data.items,
        nextCursor: result.data.nextCursor,
        source: result.data.items[0]?.sourceSystem ?? "unknown",
        // Always show when this data was last synced
        syncedAt: result.data.items[0]?.lastSyncAt ?? null,
      };
    }
  );

  // GET /patients/:id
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
          properties: { id: { type: "string" } },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const { facilityId } = req.staff;

      const result = await app.hospitalAdapter.getPatient({ facilityId, sourceId: id });

      if (!result.ok) {
        return reply.status(503).send({
          code: "HOSPITAL_SOURCE_UNAVAILABLE",
          message: "Patient record is temporarily unavailable.",
          correlationId: req.id,
          lastAvailableAt: result.error.lastAvailableAt,
        });
      }

      if (!result.data) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Patient not found",
          correlationId: req.id,
        });
      }

      // Role-filtered response — operations role never reaches this route
      return { patient: result.data };
    }
  );

  // POST /patients/:id/checkin-token — WP4
  app.post(
    "/:id/checkin-token",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["patients"],
        summary: "Issue a one-time check-in token (WP4)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({
        code: "NOT_IMPLEMENTED",
        message: "Check-in tokens will be implemented in WP4.",
        correlationId: _req.id,
      });
    }
  );
};
