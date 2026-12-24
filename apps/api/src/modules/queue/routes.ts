import type { FastifyPluginAsync } from "fastify";

export const queueRoutes: FastifyPluginAsync = async (app) => {
  // GET /queue — lab queue for current facility, sorted by priority then readyAt
  app.get(
    "/",
    {
      preHandler: [app.requireRole("laboratory", "doctor", "operations")],
      schema: {
        tags: ["queue"],
        summary: "Get lab queue for current facility",
        security: [{ bearerAuth: [] }],
      },
    },
    async () => ({ items: [], nextCursor: null })
  );

  // GET /queue/active — sample currently on the bench for this technician
  app.get(
    "/active",
    {
      preHandler: [app.requireRole("laboratory")],
      schema: {
        tags: ["queue"],
        summary: "Get active bench sample for the current technician",
        security: [{ bearerAuth: [] }],
      },
    },
    async () => ({ active: null })
  );

  // POST /queue/claim-next — transaction-safe claim
  app.post(
    "/claim-next",
    {
      preHandler: [app.requireRole("laboratory")],
      schema: {
        tags: ["queue"],
        summary: "Claim the next eligible lab order (transaction-safe)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP7", correlationId: _req.id });
    }
  );

  // PATCH /queue/:id/priority — change priority with reason (doctor only)
  app.patch(
    "/:id/priority",
    {
      preHandler: [app.requireRole("doctor")],
      schema: {
        tags: ["queue"],
        summary: "Change order priority (requires reason and expected version)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP7", correlationId: _req.id });
    }
  );

  // PATCH /queue/:id/acknowledge
  app.patch(
    "/:id/acknowledge",
    {
      preHandler: [app.requireRole("laboratory")],
      schema: {
        tags: ["queue"],
        summary: "Acknowledge receipt of a lab order",
        security: [{ bearerAuth: [] }],
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({ code: "NOT_IMPLEMENTED", message: "WP7", correlationId: _req.id });
    }
  );

  // SSE /queue/events — real-time queue updates
  app.get(
    "/events",
    {
      preHandler: [app.requireRole("laboratory", "doctor")],
      schema: {
        tags: ["queue"],
        summary: "Server-Sent Events stream for queue updates",
        security: [{ bearerAuth: [] }],
        produces: ["text/event-stream"],
      },
    },
    async (req, reply) => {
      reply.raw.setHeader("Content-Type", "text/event-stream");
      reply.raw.setHeader("Cache-Control", "no-cache");
      reply.raw.setHeader("Connection", "keep-alive");
      reply.raw.setHeader("X-Accel-Buffering", "no");

      const facilityId = req.staff.facilityId;

      // Send initial connection event
      reply.raw.write(`data: ${JSON.stringify({ type: "connected", facilityId })}\n\n`);

      // Keep-alive ping every 30s
      const ping = setInterval(() => {
        reply.raw.write(": ping\n\n");
      }, 30_000);

      req.socket.on("close", () => {
        clearInterval(ping);
        app.log.info({ facilityId }, "SSE client disconnected");
      });

      // TODO WP7: subscribe to PostgreSQL outbox notifications for this facility
    }
  );
};
