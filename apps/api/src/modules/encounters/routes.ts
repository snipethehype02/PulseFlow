import type { FastifyPluginAsync } from "fastify";
import { workflowStore } from "../workflows/memoryStore.js";

export const encounterRoutes: FastifyPluginAsync = async (app) => {
  // GET /encounters/assigned — assigned encounters for the signed-in doctor
  app.get(
    "/assigned",
    {
      preHandler: [app.requireRole("doctor")],
      schema: {
        tags: ["encounters"],
        summary: "Get encounters assigned to the authenticated physician",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => {
      const items = workflowStore.listEncounters(req.staff.facilityId);
      return { items };
    }
  );

  // POST /encounters/:id/notes — append-only clinical note (doctor only)
  app.post(
    "/:id/notes",
    {
      preHandler: [app.requireRole("doctor")],
      schema: {
        tags: ["encounters"],
        summary: "Append a signed clinical note to an assigned encounter",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
        body: {
          type: "object",
          required: ["note", "idempotencyKey"],
          properties: {
            note: { type: "string", minLength: 1, maxLength: 4000 },
            idempotencyKey: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const { note, idempotencyKey } = req.body as { note: string; idempotencyKey: string };

      const cached = workflowStore.getIdempotent(idempotencyKey);
      if (cached) return cached;

      const encounter = workflowStore.findEncounter(id, req.staff.facilityId);
      if (!encounter) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Encounter not found in this facility.",
          correlationId: req.id,
        });
      }

      const savedAt = new Date().toISOString();
      encounter.notes.push({
        id: `note-${Date.now()}`,
        authorId: req.staff.id,
        text: note,
        createdAt: savedAt,
      });
      encounter.version += 1;

      const response = { encounterId: encounter.id, savedAt, noteCount: encounter.notes.length };
      workflowStore.setIdempotent(idempotencyKey, response);
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "encounter.note_append", "success");

      return reply.status(201).send(response);
    }
  );
};
