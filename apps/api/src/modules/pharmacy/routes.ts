import type { FastifyPluginAsync } from "fastify";
import { workflowStore } from "../workflows/memoryStore.js";

export const pharmacyRoutes: FastifyPluginAsync = async (app) => {
  // GET /pharmacy/stock — list medicine stock for facility
  app.get(
    "/stock",
    {
      preHandler: [app.requireRole("laboratory", "doctor", "operations", "reception")],
      schema: {
        tags: ["pharmacy"],
        summary: "List pharmacy stock inventory",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => ({
      items: workflowStore.listPharmacyStock(req.staff.facilityId),
    })
  );

  // POST /pharmacy/stock — add a new medicine stock item
  app.post(
    "/stock",
    {
      preHandler: [app.requireRole("laboratory", "operations")],
      schema: {
        tags: ["pharmacy"],
        summary: "Add a new medicine to pharmacy inventory",
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["medicineName", "strength", "quantity"],
          properties: {
            medicineName: { type: "string", minLength: 1, maxLength: 120 },
            strength: { type: "string", minLength: 1, maxLength: 40 },
            unit: { type: "string", minLength: 1, maxLength: 30, default: "tablets" },
            quantity: { type: "integer", minimum: 1, maximum: 100000 },
            reorderLevel: { type: "integer", minimum: 1, maximum: 10000, default: 30 },
            batchNumber: { type: "string", maxLength: 40, default: "BATCH-NEW" },
            expiryDate: { type: "string", maxLength: 20, default: "2028-06-30" },
          },
        },
      },
    },
    async (req, reply) => {
      const {
        medicineName,
        strength,
        unit = "tablets",
        quantity,
        reorderLevel = 30,
        batchNumber = "BATCH-NEW",
        expiryDate = "2028-06-30",
      } = req.body as {
        medicineName: string;
        strength: string;
        unit?: string;
        quantity: number;
        reorderLevel?: number;
        batchNumber?: string;
        expiryDate?: string;
      };

      const item = workflowStore.addPharmacyStock({
        facilityId: req.staff.facilityId,
        medicineName: medicineName.trim(),
        strength: strength.trim(),
        unit: unit.trim(),
        quantity,
        reorderLevel,
        batchNumber: batchNumber.trim(),
        expiryDate: expiryDate.trim(),
      });

      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "pharmacy.stock_add", "success");
      return reply.status(201).send({ item });
    }
  );

  // PATCH /pharmacy/stock/:id/adjust — restock or deduct quantity
  app.patch(
    "/stock/:id/adjust",
    {
      preHandler: [app.requireRole("laboratory", "operations")],
      schema: {
        tags: ["pharmacy"],
        summary: "Adjust medicine stock quantity",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
        body: {
          type: "object",
          required: ["delta"],
          properties: {
            delta: { type: "integer", minimum: -10000, maximum: 10000 },
          },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const { delta } = req.body as { delta: number };

      const item = workflowStore.findPharmacyStock(id);
      if (!item) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Stock item not found.",
          correlationId: req.id,
        });
      }

      item.quantity = Math.max(0, item.quantity + delta);
      if (item.quantity <= item.reorderLevel) {
        workflowStore.pushNotification({
          facilityId: req.staff.facilityId,
          title: "Low Stock Alert",
          message: `${item.medicineName} ${item.strength} is at ${item.quantity} ${item.unit}.`,
          severity: "urgent",
        });
      }

      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "pharmacy.stock_adjust", "success");
      return { item };
    }
  );

  // GET /pharmacy/orders — list prescription hand-over queue
  app.get(
    "/orders",
    {
      preHandler: [app.requireRole("laboratory", "doctor", "reception", "operations", "patient_assisted")],
      schema: {
        tags: ["pharmacy"],
        summary: "List prescription hand-over queue",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => ({
      items: workflowStore.listPharmacyOrders(req.staff.facilityId),
    })
  );

  // POST /pharmacy/orders/:id/hand-over — dispense prescription & deduct stock
  app.post(
    "/orders/:id/hand-over",
    {
      preHandler: [app.requireRole("laboratory", "operations")],
      schema: {
        tags: ["pharmacy"],
        summary: "Hand over prescription to patient",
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
      const order = workflowStore.findPharmacyOrder(id);
      if (!order) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Prescription order not found.",
          correlationId: req.id,
        });
      }
      if (order.status === "handed_over") {
        return reply.status(409).send({
          code: "ALREADY_HANDED_OVER",
          message: "This prescription has already been handed over.",
          correlationId: req.id,
        });
      }

      order.status = "handed_over";
      order.handedOverAt = new Date().toISOString();

      const matchingStock = workflowStore
        .listPharmacyStock(req.staff.facilityId)
        .find((s) => order.medicineName.toLowerCase().includes(s.medicineName.toLowerCase()));
      if (matchingStock) {
        matchingStock.quantity = Math.max(0, matchingStock.quantity - order.quantity);
      }

      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "pharmacy.hand_over", "success");
      return { order };
    }
  );

  // POST /pharmacy/orders/:id/ask — pharmacist sends clarification question to doctor
  app.post(
    "/orders/:id/ask",
    {
      preHandler: [app.requireRole("laboratory", "operations")],
      schema: {
        tags: ["pharmacy"],
        summary: "Ask the prescribing doctor to clarify a prescription order",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string" } },
        },
        body: {
          type: "object",
          required: ["question"],
          properties: {
            question: { type: "string", minLength: 3, maxLength: 400 },
          },
        },
      },
    },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const { question } = req.body as { question: string };
      const order = workflowStore.findPharmacyOrder(id);
      if (!order) {
        return reply.status(404).send({
          code: "NOT_FOUND",
          message: "Prescription order not found.",
          correlationId: req.id,
        });
      }

      order.doctorQuestion = question.trim();
      order.doctorQuestionAt = new Date().toISOString();
      workflowStore.pushNotification({
        facilityId: req.staff.facilityId,
        title: `Pharmacy Query · ${order.prescriptionCode}`,
        message: `${order.medicineName}: ${order.doctorQuestion}`,
        severity: "urgent",
      });
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "pharmacy.ask_doctor", "success");
      return { order };
    }
  );
};
