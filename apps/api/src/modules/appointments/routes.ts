import type { FastifyPluginAsync } from "fastify";

export const appointmentRoutes: FastifyPluginAsync = async (app) => {
  // GET /appointments/slots
  app.get(
    "/slots",
    {
      preHandler: [app.requireRole("reception", "doctor")],
      schema: {
        tags: ["appointments"],
        summary: "List available appointment slots",
        security: [{ bearerAuth: [] }],
      },
    },
    async () => ({ items: [], nextCursor: null })
  );

  // POST /appointments — book a slot (transaction-safe, prevents double booking)
  app.post(
    "/",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Book an appointment slot",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP5", correlationId: _req.id });
    }
  );

  // GET /appointments/today — today's appointment list for facility
  app.get(
    "/today",
    {
      preHandler: [app.requireRole("reception", "doctor", "operations")],
      schema: {
        tags: ["appointments"],
        summary: "Today's appointment list for the current facility",
        security: [{ bearerAuth: [] }],
      },
    },
    async () => ({ items: [], date: new Date().toISOString().split("T")[0] })
  );

  // PATCH /appointments/:id/checkin — redeem check-in token
  app.patch(
    "/:id/checkin",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Redeem a check-in token to confirm patient arrival",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP5", correlationId: _req.id });
    }
  );
};
