import type { FastifyPluginAsync } from "fastify";
import { workflowStore, type LabStep, type PriorityLevel } from "../workflows/memoryStore.js";

export const queueRoutes: FastifyPluginAsync = async (app) => {
  // GET /queue — lab queue for current facility, sorted by priority then insertion sequence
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
    async (req) => {
      const items = workflowStore.listQueue(req.staff.facilityId);
      return { items, nextCursor: null };
    }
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
    async (req) => {
      const active = workflowStore.getActiveBench(req.staff.facilityId, req.staff.id);
      return { active };
    }
  );

  // GET /queue/impact — transparent wait-time tradeoff before changing priority
  app.get(
    "/impact",
    {
      preHandler: [app.requireRole("doctor", "laboratory", "operations")],
      schema: {
        tags: ["queue"],
        summary: "Simulate wait-time tradeoff across queued samples before changing priority",
        security: [{ bearerAuth: [] }],
        querystring: {
          type: "object",
          required: ["orderId", "targetPriority"],
          properties: {
            orderId: { type: "string", minLength: 1 },
            targetPriority: { type: "string", enum: ["normal", "urgent", "emergency"] },
          },
        },
      },
    },
    async (req, reply) => {
      const { orderId, targetPriority } = req.query as {
        orderId: string;
        targetPriority: PriorityLevel;
      };
      const impact = workflowStore.computeQueueImpact(
        req.staff.facilityId,
        orderId,
        targetPriority
      );
      if (!impact) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Active order not found in queue.",
          correlationId: req.id,
        });
      }
      return impact;
    }
  );

  // POST /queue/claim-next — transaction/head-checked claim (409 on queue head race)
  app.post(
    "/claim-next",
    {
      preHandler: [app.requireRole("laboratory")],
      schema: {
        tags: ["queue"],
        summary: "Claim the next eligible lab order (409 on stale queue head)",
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["benchId", "expectedQueueHeadId", "idempotencyKey"],
          properties: {
            benchId: { type: "string", minLength: 1 },
            expectedQueueHeadId: { type: "string", minLength: 1 },
            idempotencyKey: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req, reply) => {
      const { benchId, expectedQueueHeadId, idempotencyKey } = req.body as {
        benchId: string;
        expectedQueueHeadId: string;
        idempotencyKey: string;
      };

      const cached = workflowStore.getIdempotent(idempotencyKey);
      if (cached) return cached;

      const eligible = workflowStore
        .listQueue(req.staff.facilityId)
        .filter((item) => item.status === "ordered");

      const head = eligible[0];
      if (!head || head.id !== expectedQueueHeadId) {
        return reply.status(409).send({
          code: "STALE_QUEUE_HEAD",
          message: "Queue head changed before claim — refresh and try again.",
          correlationId: req.id,
        });
      }

      head.status = "acknowledged";
      head.benchId = benchId;
      head.claimedById = req.staff.id;
      head.version += 1;
      head.updatedMinutesAgo = 0;

      const response = { orderId: head.id, status: head.status, version: head.version };
      workflowStore.setIdempotent(idempotencyKey, response);
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "queue.claim_next", "success");
      workflowStore.emitQueueUpdate(req.staff.facilityId, head.id, "claimed");

      return response;
    }
  );

  // PATCH /queue/:id/priority — change priority with reason + expectedVersion (doctor only)
  app.patch(
    "/:id/priority",
    {
      preHandler: [app.requireRole("doctor")],
      schema: {
        tags: ["queue"],
        summary: "Change order priority (requires reason and expected version)",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
        body: {
          type: "object",
          required: ["newPriority", "reason", "expectedVersion", "idempotencyKey"],
          properties: {
            newPriority: { type: "string", enum: ["emergency", "urgent", "normal"] },
            reason: { type: "string", minLength: 1, maxLength: 500 },
            expectedVersion: { type: "integer" },
            idempotencyKey: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const { newPriority, expectedVersion, idempotencyKey } = req.body as {
        newPriority: PriorityLevel;
        reason: string;
        expectedVersion: number;
        idempotencyKey: string;
      };

      const cached = workflowStore.getIdempotent(idempotencyKey);
      if (cached) return cached;

      const item = workflowStore.findQueueItem(id, req.staff.facilityId);
      if (!item) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Order not found in this facility.",
          correlationId: req.id,
        });
      }

      if (item.version !== expectedVersion) {
        return reply.status(409).send({
          code: "STALE_VERSION",
          message: "Order was updated by another user — refresh and retry.",
          correlationId: req.id,
        });
      }

      item.priority = newPriority;
      item.version += 1;
      item.updatedMinutesAgo = 0;

      const response = { orderId: item.id, priority: item.priority, version: item.version };
      workflowStore.setIdempotent(idempotencyKey, response);
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "order.priority_change", "success");
      workflowStore.emitQueueUpdate(req.staff.facilityId, item.id, "priority_changed");

      return response;
    }
  );

  // PATCH /queue/:id/acknowledge — advance lab order step
  app.patch(
    "/:id/acknowledge",
    {
      preHandler: [app.requireRole("laboratory")],
      schema: {
        tags: ["queue"],
        summary: "Acknowledge or advance lab order step",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
        body: {
          type: "object",
          properties: {
            status: {
              type: "string",
              enum: ["ordered", "acknowledged", "started", "processed", "verified", "released"],
            },
            idempotencyKey: { type: "string" },
          },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const body = (req.body ?? {}) as { status?: LabStep; idempotencyKey?: string };

      if (body.idempotencyKey) {
        const cached = workflowStore.getIdempotent(body.idempotencyKey);
        if (cached) return cached;
      }

      const item = workflowStore.findQueueItem(id, req.staff.facilityId);
      if (!item) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Order not found in this facility.",
          correlationId: req.id,
        });
      }

      item.status = body.status ?? "acknowledged";
      item.version += 1;
      item.updatedMinutesAgo = 0;

      const response = { orderId: item.id, status: item.status, version: item.version };
      if (body.idempotencyKey) {
        workflowStore.setIdempotent(body.idempotencyKey, response);
      }
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, `queue.${item.status}`, "success");
      workflowStore.emitQueueUpdate(req.staff.facilityId, item.id, item.status);

      return response;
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
      reply.raw.write(`data: ${JSON.stringify({ type: "connected", facilityId })}\n\n`);

      const onQueueUpdate = (payload: { facilityId: string; orderId: string; event: string; timestamp: string }) => {
        if (payload.facilityId === facilityId) {
          reply.raw.write(`event: queue.updated\ndata: ${JSON.stringify(payload)}\n\n`);
        }
      };

      workflowStore.emitter.on("queue.updated", onQueueUpdate);

      const ping = setInterval(() => {
        reply.raw.write(": ping\n\n");
      }, 30_000);

      req.socket.on("close", () => {
        clearInterval(ping);
        workflowStore.emitter.off("queue.updated", onQueueUpdate);
        app.log.info({ facilityId }, "SSE client disconnected");
      });
    }
  );
};
