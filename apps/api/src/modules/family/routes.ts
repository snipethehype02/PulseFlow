import type { FastifyPluginAsync } from "fastify";
import { workflowStore } from "../workflows/memoryStore.js";

export const familyRoutes: FastifyPluginAsync = async (app) => {
  // GET /family/grants — list caregiver sharing grants
  app.get(
    "/grants",
    {
      preHandler: [app.requireRole("patient_assisted", "reception", "doctor", "operations")],
      schema: {
        tags: ["family"],
        summary: "List time-limited family/caregiver access grants",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => ({
      items: workflowStore.listFamilyGrants(req.staff.facilityId),
    })
  );

  // POST /family/grants — create a time-limited caregiver sharing grant
  app.post(
    "/grants",
    {
      preHandler: [app.requireRole("patient_assisted", "reception")],
      schema: {
        tags: ["family"],
        summary: "Grant time-limited read-only access to a trusted family member",
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["caregiverName", "relation", "durationDays"],
          properties: {
            caregiverName: { type: "string", minLength: 2, maxLength: 80 },
            relation: { type: "string", minLength: 2, maxLength: 40 },
            durationDays: { type: "integer", minimum: 1, maximum: 90 },
          },
        },
      },
    },
    async (req, reply) => {
      const { caregiverName, relation, durationDays } = req.body as {
        caregiverName: string;
        relation: string;
        durationDays: number;
      };
      const grant = workflowStore.createFamilyGrant({
        facilityId: req.staff.facilityId,
        caregiverName,
        relation,
        durationDays,
      });
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "family.grant_create", "success");
      return reply.status(201).send({ grant });
    }
  );

  // POST /family/grants/:id/revoke — immediately revoke caregiver access
  app.post(
    "/grants/:id/revoke",
    {
      preHandler: [app.requireRole("patient_assisted", "reception")],
      schema: {
        tags: ["family"],
        summary: "Revoke a family/caregiver access grant immediately",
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
      const grant = workflowStore.revokeFamilyGrant(id);
      if (!grant) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Family grant not found.",
          correlationId: req.id,
        });
      }
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "family.grant_revoke", "success");
      return { grant };
    }
  );

  // GET /family/access-log — transparency log of who opened patient reports
  app.get(
    "/access-log",
    {
      preHandler: [app.requireRole("patient_assisted", "doctor", "operations")],
      schema: {
        tags: ["family"],
        summary: "List record access transparency entries (who viewed which report)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => ({
      items: workflowStore.listAccessLog(req.staff.facilityId),
    })
  );
};
