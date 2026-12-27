import type { FastifyPluginAsync } from "fastify";
import { workflowStore } from "../workflows/memoryStore.js";
import {
  fetchMedlinePlusHealthTopic,
  fetchMedlinePlusTopic,
  isSupportedLoincCode,
  sanitizePublicTopicTerm,
} from "./medlineplus.js";

export const reportRoutes: FastifyPluginAsync = async (app) => {
  // GET /reports — list reports (patient_assisted sees released only)
  app.get(
    "/",
    {
      preHandler: [app.requireRole("doctor", "laboratory", "patient_assisted")],
      schema: {
        tags: ["reports"],
        summary: "List facility reports (released only for patient_assisted)",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => {
      const releasedOnly = req.staff.role === "patient_assisted";
      const items = workflowStore.listReports(req.staff.facilityId, releasedOnly);
      return { items };
    }
  );

  // GET /reports/medlineplus?code=... — fetch cached plain-language test info by public LOINC code
  app.get(
    "/medlineplus",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["reports"],
        summary: "Fetch simplified MedlinePlus test explanation by public LOINC code",
        security: [{ bearerAuth: [] }],
        querystring: {
          type: "object",
          required: ["code"],
          properties: {
            code: { type: "string" },
          },
        },
      },
    },
    async (req, reply) => {
      const { code } = req.query as { code: string };
      if (!isSupportedLoincCode(code)) {
        return reply.status(400).send({
          code: "UNSUPPORTED_TEST_CODE",
          message:
            "Supported LOINC codes are 58410-2, 24321-2, 24331-1, 4548-4, 24325-3, 1988-5, and 10839-9.",
          correlationId: req.id,
        });
      }

      return fetchMedlinePlusTopic(code);
    }
  );

  // GET /reports/medlineplus-topic?term=... — fetch cached MedlinePlus health topic summary
  app.get(
    "/medlineplus-topic",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["reports"],
        summary: "Fetch simplified MedlinePlus health topic summary by public topic term",
        security: [{ bearerAuth: [] }],
        querystring: {
          type: "object",
          required: ["term"],
          properties: {
            term: { type: "string", minLength: 2, maxLength: 40 },
          },
        },
      },
    },
    async (req, reply) => {
      const { term } = req.query as { term: string };
      const sanitized = sanitizePublicTopicTerm(term);
      if (!sanitized) {
        return reply.status(400).send({
          code: "INVALID_TOPIC_TERM",
          message: "Provide a short alphabetic health topic term (e.g. headache, fever).",
          correlationId: req.id,
        });
      }

      const result = await fetchMedlinePlusHealthTopic(sanitized);
      if (!result) {
        return reply.status(400).send({
          code: "INVALID_TOPIC_TERM",
          message: "Provide a short alphabetic health topic term.",
          correlationId: req.id,
        });
      }
      return result;
    }
  );

  // GET /reports/:id — get report (enforces release state for patient_assisted)
  app.get(
    "/:id",
    {
      preHandler: [app.requireRole("doctor", "laboratory", "patient_assisted")],
      schema: {
        tags: ["reports"],
        summary: "Get a report (released reports only for patient_assisted role)",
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
      const report = workflowStore.findReport(id, req.staff.facilityId);
      if (!report) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Report not found.",
          correlationId: req.id,
        });
      }

      if (req.staff.role === "patient_assisted" && report.status !== "released") {
        return reply.status(403).send({
          code: "REPORT_NOT_RELEASED",
          message: "This report has not been released yet.",
          correlationId: req.id,
        });
      }

      workflowStore.recordAccess({
        facilityId: req.staff.facilityId,
        actorRole: req.staff.role,
        actorLabel: req.staff.displayName,
        reportId: report.id,
        testName: report.testName,
      });

      return { report };
    }
  );

  // GET /reports/:id/download — authorized temporary download metadata
  app.get(
    "/:id/download",
    {
      preHandler: [app.requireRole("doctor", "laboratory", "patient_assisted")],
      schema: {
        tags: ["reports"],
        summary: "Get a temporary authorized download URL for a report PDF",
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
      const report = workflowStore.findReport(id, req.staff.facilityId);
      if (!report) {
        return reply.status(404).send({ code: "NOT_FOUND", message: "Report not found.", correlationId: req.id });
      }
      if (req.staff.role === "patient_assisted" && report.status !== "released") {
        return reply.status(403).send({ code: "REPORT_NOT_RELEASED", message: "Report not yet released.", correlationId: req.id });
      }

      return {
        reportId: report.id,
        downloadUrl: `/reports/${encodeURIComponent(report.id)}/pdf-synthetic`,
        expiresAt: new Date(Date.now() + 120_000).toISOString(),
      };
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
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const report = workflowStore.findReport(id, req.staff.facilityId);
      if (!report) {
        return reply.status(404).send({ code: "NOT_FOUND", message: "Report not found.", correlationId: req.id });
      }

      if (report.status === "draft") {
        return reply.status(409).send({
          code: "REPORT_NOT_VERIFIED",
          message: "Only verified reports can be released.",
          correlationId: req.id,
        });
      }

      if (report.isCritical && !report.doctorAcknowledgedAt) {
        return reply.status(409).send({
          code: "CRITICAL_REQUIRES_DOCTOR_ACK",
          message: "Critical result is on hold until a doctor acknowledges it.",
          correlationId: req.id,
        });
      }

      report.status = "released";
      report.releasedAt = report.releasedAt ?? new Date().toISOString();
      workflowStore.sealReport(report);
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "report.release", "success");

      return { report };
    }
  );

  // POST /reports/:id/acknowledge — doctor acknowledges a critical result to clear hold
  app.post(
    "/:id/acknowledge",
    {
      preHandler: [app.requireRole("doctor")],
      schema: {
        tags: ["reports"],
        summary: "Doctor acknowledges a critical lab result before release",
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
      const report = workflowStore.findReport(id, req.staff.facilityId);
      if (!report) {
        return reply.status(404).send({ code: "NOT_FOUND", message: "Report not found.", correlationId: req.id });
      }

      report.doctorAcknowledgedAt = new Date().toISOString();
      report.doctorAcknowledgedBy = req.staff.displayName;
      workflowStore.pushNotification({
        facilityId: req.staff.facilityId,
        title: "Critical Result Acknowledged",
        message: `${req.staff.displayName} acknowledged ${report.testName} (${report.id}). Ready for release.`,
        severity: "info",
      });
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "report.critical_ack", "success");
      return { report };
    }
  );

  // GET /reports/:id/verify-seal — recompute SHA-256 integrity seal for released report
  app.get(
    "/:id/verify-seal",
    {
      preHandler: [app.requireRole("doctor", "laboratory", "patient_assisted")],
      schema: {
        tags: ["reports"],
        summary: "Verify SHA-256 integrity seal of a released report",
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
      const report = workflowStore.findReport(id, req.staff.facilityId);
      if (!report) {
        return reply.status(404).send({ code: "NOT_FOUND", message: "Report not found.", correlationId: req.id });
      }
      if (report.status !== "released" || !report.sealHash) {
        return reply.status(409).send({
          code: "NOT_SEALED",
          message: "Only released reports carry an integrity seal.",
          correlationId: req.id,
        });
      }

      const recomputed = workflowStore.computeReportSealHash(report);
      const valid = recomputed === report.sealHash;
      return {
        reportId: report.id,
        valid,
        sealCode: report.sealCode ?? null,
        sealHash: report.sealHash,
        verifiedAt: new Date().toISOString(),
      };
    }
  );

  // POST /reports/:id/review — patient or doctor requests clinician review
  app.post(
    "/:id/review",
    {
      preHandler: [app.requireRole("patient_assisted", "doctor")],
      schema: {
        tags: ["reports"],
        summary: "Request clinician review of a released report",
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
      const report = workflowStore.findReport(id, req.staff.facilityId);
      if (!report) {
        return reply.status(404).send({ code: "NOT_FOUND", message: "Report not found.", correlationId: req.id });
      }
      if (report.status !== "released") {
        return reply.status(409).send({
          code: "REPORT_NOT_RELEASED",
          message: "Review can only be requested on released reports.",
          correlationId: req.id,
        });
      }

      report.reviewRequestedAt = new Date().toISOString();
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "report.review_request", "success");
      return { report };
    }
  );
};
