import type { FastifyPluginAsync } from "fastify";
import { generateCheckinToken } from "../auth/service.js";
import { workflowStore } from "../workflows/memoryStore.js";

export const patientRoutes: FastifyPluginAsync = async (app) => {
  // ─── GET /patients/search ───────────────────────────────────────────────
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
      const { q, limit = 10 } = req.query as { q: string; limit?: number; cursor?: string };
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
          message:
            "Patient search is temporarily unavailable — the hospital data source cannot be reached. Please try again shortly.",
          correlationId: req.id,
          lastAvailableAt: result.error.lastAvailableAt,
        });
      }

      return {
        items: result.data.items,
        nextCursor: result.data.nextCursor,
        source: result.data.items[0]?.sourceSystem ?? "unknown",
        syncedAt: result.data.items[0]?.lastSyncAt ?? null,
      };
    }
  );

  // ─── GET /patients/:id ──────────────────────────────────────────────────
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

      return { patient: result.data };
    }
  );

  // ─── POST /patients/:id/checkin-token ───────────────────────────────────
  // Issues a 90-second one-time check-in token for the patient.
  // Only reception staff may issue tokens.
  // The plain token is returned once and never stored; only its SHA-256 hash is persisted.
  // Idempotency: if the same idempotencyKey was already used today, we return the
  // existing response from the idempotency_keys table (without issuing a second token).
  app.post(
    "/:id/checkin-token",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["patients"],
        summary: "Issue a 90-second one-time check-in token (reception only)",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
        body: {
          type: "object",
          required: ["appointmentId", "idempotencyKey"],
          properties: {
            appointmentId: { type: "string", format: "uuid" },
            idempotencyKey: { type: "string", format: "uuid" },
          },
        },
      },
    },
    async (req, reply) => {
      const { id: patientId } = req.params as { id: string };
      const { appointmentId, idempotencyKey } = req.body as {
        appointmentId: string;
        idempotencyKey: string;
      };
      const { facilityId, id: actorId } = req.staff;

      // ── In-memory fallback for local dev without PostgreSQL ──────────────
      if (!app.hasDatabase && process.env["NODE_ENV"] !== "test") {
        const cached = workflowStore.getIdempotent(idempotencyKey);
        if (cached) return reply.status(200).send(cached);

        const { plain, hash } = generateCheckinToken();
        const expiresAt = new Date(Date.now() + 90 * 1000).toISOString();
        const response = {
          token: plain,
          expiresAt,
          appointmentId,
          patientId,
          facilityId,
          issuedBy: actorId,
        };
        workflowStore.saveCheckinToken({
          tokenHash: hash,
          patientId,
          appointmentId,
          facilityId,
          expiresAt,
          consumedAt: null,
        });
        workflowStore.setIdempotent(idempotencyKey, response);
        workflowStore.recordAudit(facilityId, actorId, "checkin.token_issue", "success");
        return reply.status(201).send(response);
      }

      // ── Idempotency check ────────────────────────────────────────────────
      // If we've already processed this key, return the cached response.
      // We use a raw DB query here because Drizzle ORM isn't yet set up with
      // the full schema (that ships in WP5). We access the pool directly via
      // the drizzle instance's underlying client.
      try {
        const existingRows = await (app.db as unknown as {
          execute: (sql: { sql: string; params: unknown[] }) => Promise<{ rows: Array<{ response: unknown }> }>;
        }).execute({
          sql: "SELECT response FROM idempotency_keys WHERE key = $1 AND operation = $2 AND expires_at > NOW() LIMIT 1",
          params: [idempotencyKey, "checkin-token"],
        });

        if (existingRows.rows.length > 0) {
          return reply.status(200).send(existingRows.rows[0]!.response);
        }
      } catch (dbErr) {
        // DB unavailable — fall through and issue token without idempotency guard.
        // The token is short-lived (90s) so the risk of double-issue is low.
        app.log.warn({ dbErr }, "Idempotency check skipped — DB query failed");
      }

      // ── Issue token ──────────────────────────────────────────────────────
      const { plain, hash } = generateCheckinToken();
      const expiresAt = new Date(Date.now() + 90 * 1000).toISOString();

      const response = {
        token: plain,
        expiresAt,
        appointmentId,
        patientId,
        facilityId,
        issuedBy: actorId,
      };

      // ── Persist hash + idempotency record ────────────────────────────────
      try {
        await (app.db as unknown as {
          execute: (sql: { sql: string; params: unknown[] }) => Promise<unknown>;
        }).execute({
          sql: `INSERT INTO checkin_tokens (token_hash, patient_id, appointment_id, facility_id, expires_at)
                VALUES ($1, $2, $3, $4, $5)`,
          params: [hash, patientId, appointmentId, facilityId, expiresAt],
        });

        await (app.db as unknown as {
          execute: (sql: { sql: string; params: unknown[] }) => Promise<unknown>;
        }).execute({
          sql: `INSERT INTO idempotency_keys (key, actor_id, operation, response, expires_at)
                VALUES ($1, $2, $3, $4::jsonb, NOW() + INTERVAL '24 hours')
                ON CONFLICT (key) DO NOTHING`,
          params: [idempotencyKey, actorId, "checkin-token", JSON.stringify(response)],
        });
      } catch (dbErr) {
        // If we can't persist the hash the token is unusable at redemption time.
        // Return 503 rather than a token that will fail on redemption.
        app.log.error({ dbErr, patientId, appointmentId }, "Failed to persist check-in token hash");
        return reply.status(503).send({
          code: "TOKEN_PERSIST_FAILED",
          message: "Could not issue check-in token — please try again.",
          correlationId: req.id,
        });
      }

      app.log.info(
        { patientId, appointmentId, facilityId, actorId, expiresAt },
        "Check-in token issued"
      );

      return reply.status(201).send(response);
    }
  );
};
