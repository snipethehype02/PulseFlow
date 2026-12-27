import { randomUUID } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import type { Pool, PoolClient } from "pg";
import { hashCheckinToken } from "../auth/service.js";
import { workflowStore } from "../workflows/memoryStore.js";

// Raw DB execute helper type (Drizzle wraps pg.Pool; we use pg directly for now)
type RawDb = {
  execute: (sql: { sql: string; params: unknown[] }) => Promise<{ rows: unknown[] }>;
};

export const appointmentRoutes: FastifyPluginAsync = async (app) => {
  // ─── GET /appointments/slots ────────────────────────────────────────────
  // Lists available (not fully-booked) slots for the caller's facility.
  // Optionally filtered by date (YYYY-MM-DD) and doctorId.
  app.get(
    "/slots",
    {
      preHandler: [app.requireRole("reception", "doctor")],
      schema: {
        tags: ["appointments"],
        summary: "List available appointment slots for the current facility",
        security: [{ bearerAuth: [] }],
        querystring: {
          type: "object",
          properties: {
            date: { type: "string", description: "YYYY-MM-DD. Defaults to today (IST)." },
            doctorId: { type: "string", format: "uuid" },
            limit: { type: "integer", minimum: 1, maximum: 100, default: 50 },
          },
        },
      },
    },
    async (req, reply) => {
      const { date, doctorId, limit = 50 } = req.query as {
        date?: string;
        doctorId?: string;
        limit?: number;
      };
      const { facilityId } = req.staff;

      // Default to today in IST (UTC+5:30)
      const targetDate =
        date ??
        new Date(Date.now() + 5.5 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10);

      if (!app.hasDatabase && process.env["NODE_ENV"] !== "test") {
        return { items: workflowStore.listSlots(facilityId), date: targetDate };
      }

      try {
        const db = app.db as unknown as RawDb;

        const params: unknown[] = [facilityId, targetDate, limit];
        let doctorFilter = "";
        if (doctorId) {
          params.push(doctorId);
          doctorFilter = `AND s.doctor_id = $${params.length}`;
        }

        const result = await db.execute({
          sql: `
            SELECT
              s.id,
              s.facility_id      AS "facilityId",
              s.doctor_id        AS "doctorId",
              s.starts_at        AS "startsAt",
              s.duration_minutes AS "durationMinutes",
              s.capacity,
              s.booked,
              (s.capacity - s.booked) > 0 AS available
            FROM appointment_slots s
            WHERE s.facility_id = $1
              AND s.starts_at::date = $2::date
              AND (s.capacity - s.booked) > 0
              ${doctorFilter}
            ORDER BY s.starts_at
            LIMIT $3
          `,
          params,
        });

        return { items: result.rows, date: targetDate };
      } catch (dbErr) {
        app.log.error({ dbErr, facilityId }, "Failed to fetch appointment slots");
        return reply.status(503).send({
          code: "DB_UNAVAILABLE",
          message: "Could not retrieve appointment slots. Please try again.",
          correlationId: req.id,
        });
      }
    }
  );

  // ─── POST /appointments ─────────────────────────────────────────────────
  // Books a slot for a patient. Transaction-safe: uses SELECT … FOR UPDATE
  // on the slot row to prevent double-booking. Returns 409 if slot is full.
  app.post(
    "/",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Book an appointment slot (transaction-safe, 409 on full slot)",
        security: [{ bearerAuth: [] }],
        body: {
          type: "object",
          required: ["patientId", "slotId", "facilityId", "idempotencyKey"],
          properties: {
            patientId: { type: "string", format: "uuid" },
            slotId: { type: "string", format: "uuid" },
            facilityId: { type: "string", format: "uuid" },
            idempotencyKey: { type: "string", format: "uuid" },
          },
        },
      },
    },
    async (req, reply) => {
      const { patientId, slotId, facilityId, idempotencyKey } = req.body as {
        patientId: string;
        slotId: string;
        facilityId: string;
        idempotencyKey: string;
      };
      const { facilityId: staffFacilityId, id: actorId } = req.staff;

      // ── Facility boundary ────────────────────────────────────────────────
      if (facilityId !== staffFacilityId) {
        return reply.status(403).send({
          code: "FACILITY_MISMATCH",
          message: "You can only book appointments at your own facility.",
          correlationId: req.id,
        });
      }

      if (!app.hasDatabase && process.env["NODE_ENV"] !== "test") {
        const cached = workflowStore.getIdempotent(idempotencyKey);
        if (cached) return reply.status(200).send(cached);

        const slot = workflowStore.findSlot(slotId);
        if (!slot) {
          return reply.status(404).send({
            code: "SLOT_NOT_FOUND",
            message: "Appointment slot not found in this facility.",
            correlationId: req.id,
          });
        }
        if (slot.booked >= slot.capacity) {
          return reply.status(409).send({
            code: "SLOT_FULL",
            message: "This appointment slot is fully booked.",
            correlationId: req.id,
          });
        }

        const appointment = workflowStore.createAppointment({
          id: randomUUID(),
          patientId,
          facilityId,
          slot,
        });
        const response = {
          appointmentId: appointment.id,
          patientId,
          facilityId,
          slotId,
          doctorId: slot.doctorId,
          scheduledAt: appointment.scheduledAt,
          status: "scheduled",
          durationMinutes: slot.durationMinutes,
        };
        workflowStore.setIdempotent(idempotencyKey, response);
        workflowStore.recordAudit(facilityId, actorId, "appointment.book", "success");
        return reply.status(201).send(response);
      }

      const db = app.db as unknown as RawDb;

      // ── Idempotency ──────────────────────────────────────────────────────
      try {
        const existing = await db.execute({
          sql: `SELECT response FROM idempotency_keys
                WHERE key = $1 AND operation = $2 AND expires_at > NOW()
                LIMIT 1`,
          params: [idempotencyKey, "book-appointment"],
        });
        if (existing.rows.length > 0) {
          const cached = existing.rows[0] as { response: unknown };
          return reply.status(200).send(cached.response);
        }
      } catch (idempErr) {
        app.log.warn({ idempErr }, "Idempotency pre-check failed — continuing");
      }

      // ── Transaction-safe booking ─────────────────────────────────────────
      // We acquire a pg.PoolClient directly so we can run an explicit transaction.
      // Drizzle ORM doesn't yet expose transactions in this setup.
      const poolClient = await (app.db as unknown as {
        session: { client: PoolClient };
        execute: unknown;
        // drizzle wraps a Pool; we reach into it via the execute path
      } & { $client: Pool }).$client.connect();

      try {
        await poolClient.query("BEGIN");

        // Lock the slot row for update — prevents concurrent double-booking
        const slotRes = await poolClient.query<{
          id: string;
          facility_id: string;
          doctor_id: string;
          starts_at: string;
          duration_minutes: number;
          capacity: number;
          booked: number;
        }>(
          `SELECT id, facility_id, doctor_id, starts_at, duration_minutes, capacity, booked
           FROM appointment_slots
           WHERE id = $1 AND facility_id = $2
           FOR UPDATE`,
          [slotId, facilityId]
        );

        if (slotRes.rows.length === 0) {
          await poolClient.query("ROLLBACK");
          return reply.status(404).send({
            code: "SLOT_NOT_FOUND",
            message: "Appointment slot not found in this facility.",
            correlationId: req.id,
          });
        }

        const slot = slotRes.rows[0]!;

        if (slot.booked >= slot.capacity) {
          await poolClient.query("ROLLBACK");
          return reply.status(409).send({
            code: "SLOT_FULL",
            message: "This appointment slot is fully booked.",
            correlationId: req.id,
          });
        }

        // Increment booked count
        await poolClient.query(
          `UPDATE appointment_slots SET booked = booked + 1 WHERE id = $1`,
          [slotId]
        );

        // Create the appointment record
        const apptRes = await poolClient.query<{ id: string; scheduled_at: string }>(
          `INSERT INTO appointments
             (patient_id, facility_id, slot_id, doctor_id, status, scheduled_at)
           VALUES ($1, $2, $3, $4, 'scheduled', $5)
           RETURNING id, scheduled_at`,
          [patientId, facilityId, slotId, slot.doctor_id, slot.starts_at]
        );

        const appointment = apptRes.rows[0]!;

        await poolClient.query("COMMIT");

        const response = {
          appointmentId: appointment.id,
          patientId,
          facilityId,
          slotId,
          doctorId: slot.doctor_id,
          scheduledAt: appointment.scheduled_at,
          status: "scheduled",
          durationMinutes: slot.duration_minutes,
        };

        // Store idempotency record
        try {
          await db.execute({
            sql: `INSERT INTO idempotency_keys (key, actor_id, operation, response, expires_at)
                  VALUES ($1, $2, $3, $4::jsonb, NOW() + INTERVAL '24 hours')
                  ON CONFLICT (key) DO NOTHING`,
            params: [idempotencyKey, actorId, "book-appointment", JSON.stringify(response)],
          });
        } catch (idempErr) {
          app.log.warn({ idempErr }, "Failed to store idempotency record — non-fatal");
        }

        app.log.info({ appointmentId: appointment.id, patientId, facilityId, actorId }, "Appointment booked");
        return reply.status(201).send(response);
      } catch (err) {
        await poolClient.query("ROLLBACK").catch(() => void 0);
        app.log.error({ err, patientId, slotId }, "Appointment booking transaction failed");
        return reply.status(503).send({
          code: "BOOKING_FAILED",
          message: "Could not book appointment — please try again.",
          correlationId: req.id,
        });
      } finally {
        poolClient.release();
      }
    }
  );

  // ─── GET /appointments/today ────────────────────────────────────────────
  // Today's appointments for the caller's facility, ordered by scheduled time.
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
    async (req, reply) => {
      const { facilityId } = req.staff;
      const todayIST = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      if (!app.hasDatabase && process.env["NODE_ENV"] !== "test") {
        return { items: workflowStore.listTodayAppointments(facilityId), date: todayIST };
      }

      try {
        const db = app.db as unknown as RawDb;

        const result = await db.execute({
          sql: `
            SELECT
              a.id,
              a.patient_id      AS "patientId",
              a.facility_id     AS "facilityId",
              a.slot_id         AS "slotId",
              a.doctor_id       AS "doctorId",
              a.status,
              a.scheduled_at    AS "scheduledAt",
              a.checked_in_at   AS "checkedInAt",
              a.completed_at    AS "completedAt",
              a.version
            FROM appointments a
            WHERE a.facility_id = $1
              AND a.scheduled_at::date = $2::date
              AND a.status NOT IN ('cancelled', 'no_show')
            ORDER BY a.scheduled_at
          `,
          params: [facilityId, todayIST],
        });

        return { items: result.rows, date: todayIST };
      } catch (dbErr) {
        app.log.error({ dbErr, facilityId }, "Failed to fetch today's appointments");
        return reply.status(503).send({
          code: "DB_UNAVAILABLE",
          message: "Could not retrieve appointments. Please try again.",
          correlationId: req.id,
        });
      }
    }
  );

  // ─── PATCH /appointments/:id/checkin ────────────────────────────────────
  // Redeems the one-time check-in token and marks the appointment checked_in.
  // Atomic: marks the token consumed and updates the appointment in a single
  // transaction. Returns 409 if the token was already used or has expired.
  app.patch(
    "/:id/checkin",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Redeem a check-in token to confirm patient arrival",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: { id: { type: "string", format: "uuid" } },
        },
        body: {
          type: "object",
          required: ["token", "idempotencyKey"],
          properties: {
            token: { type: "string", description: "Plain check-in token shown to patient" },
            idempotencyKey: { type: "string", format: "uuid" },
          },
        },
      },
    },
    async (req, reply) => {
      const { id: appointmentId } = req.params as { id: string };
      const { token, idempotencyKey } = req.body as {
        token: string;
        idempotencyKey: string;
      };
      const { facilityId, id: actorId } = req.staff;

      if (!app.hasDatabase && process.env["NODE_ENV"] !== "test") {
        const cached = workflowStore.getIdempotent(idempotencyKey);
        if (cached) return reply.status(200).send(cached);

        const tokenHash = hashCheckinToken(token.trim().toUpperCase());
        const tokenRow = workflowStore.findCheckinToken(tokenHash, appointmentId);
        if (!tokenRow) {
          return reply.status(404).send({
            code: "TOKEN_NOT_FOUND",
            message: "Check-in token not found or does not match this appointment.",
            correlationId: req.id,
          });
        }
        if (tokenRow.consumedAt !== null) {
          return reply.status(409).send({
            code: "TOKEN_ALREADY_USED",
            message: "This check-in token has already been redeemed.",
            correlationId: req.id,
          });
        }
        if (new Date(tokenRow.expiresAt) < new Date()) {
          return reply.status(409).send({
            code: "TOKEN_EXPIRED",
            message: "This check-in token has expired (90-second limit). Please issue a new one.",
            correlationId: req.id,
          });
        }

        const appt = workflowStore.findAppointment(appointmentId);
        if (!appt) {
          return reply.status(404).send({
            code: "APPOINTMENT_NOT_FOUND",
            message: "Appointment not found in this facility.",
            correlationId: req.id,
          });
        }
        if (appt.status !== "scheduled") {
          return reply.status(409).send({
            code: "INVALID_STATUS_TRANSITION",
            message: `Cannot check in — appointment is currently '${appt.status}'.`,
            correlationId: req.id,
          });
        }

        const now = new Date().toISOString();
        tokenRow.consumedAt = now;
        appt.status = "checked_in";
        appt.checkedInAt = now;
        appt.version += 1;

        const response = {
          appointmentId,
          patientId: appt.patientId,
          facilityId,
          status: "checked_in",
          checkedInAt: now,
          version: appt.version,
          checkedInBy: actorId,
        };
        workflowStore.setIdempotent(idempotencyKey, response);
        workflowStore.recordAudit(facilityId, actorId, "appointment.checkin", "success");
        return response;
      }

      const db = app.db as unknown as RawDb;

      // ── Idempotency ──────────────────────────────────────────────────────
      try {
        const existing = await db.execute({
          sql: `SELECT response FROM idempotency_keys
                WHERE key = $1 AND operation = $2 AND expires_at > NOW() LIMIT 1`,
          params: [idempotencyKey, "checkin-redeem"],
        });
        if (existing.rows.length > 0) {
          const cached = existing.rows[0] as { response: unknown };
          return reply.status(200).send(cached.response);
        }
      } catch (idempErr) {
        app.log.warn({ idempErr }, "Idempotency pre-check failed — continuing");
      }

      const tokenHash = hashCheckinToken(token.trim().toUpperCase());

      const poolClient = await (app.db as unknown as {
        $client: Pool;
      }).$client.connect();

      try {
        await poolClient.query("BEGIN");

        // Find and lock the token row
        const tokenRes = await poolClient.query<{
          id: string;
          patient_id: string;
          appointment_id: string;
          facility_id: string;
          expires_at: string;
          consumed_at: string | null;
        }>(
          `SELECT id, patient_id, appointment_id, facility_id, expires_at, consumed_at
           FROM checkin_tokens
           WHERE token_hash = $1
             AND facility_id = $2
             AND appointment_id = $3
           FOR UPDATE`,
          [tokenHash, facilityId, appointmentId]
        );

        if (tokenRes.rows.length === 0) {
          await poolClient.query("ROLLBACK");
          return reply.status(404).send({
            code: "TOKEN_NOT_FOUND",
            message: "Check-in token not found or does not match this appointment.",
            correlationId: req.id,
          });
        }

        const tokenRow = tokenRes.rows[0]!;

        if (tokenRow.consumed_at !== null) {
          await poolClient.query("ROLLBACK");
          return reply.status(409).send({
            code: "TOKEN_ALREADY_USED",
            message: "This check-in token has already been redeemed.",
            correlationId: req.id,
          });
        }

        if (new Date(tokenRow.expires_at) < new Date()) {
          await poolClient.query("ROLLBACK");
          return reply.status(409).send({
            code: "TOKEN_EXPIRED",
            message: "This check-in token has expired (90-second limit). Please issue a new one.",
            correlationId: req.id,
          });
        }

        // ── Facility boundary on the appointment itself ───────────────────
        const apptRes = await poolClient.query<{
          id: string;
          patient_id: string;
          facility_id: string;
          status: string;
          version: number;
        }>(
          `SELECT id, patient_id, facility_id, status, version
           FROM appointments
           WHERE id = $1 AND facility_id = $2
           FOR UPDATE`,
          [appointmentId, facilityId]
        );

        if (apptRes.rows.length === 0) {
          await poolClient.query("ROLLBACK");
          return reply.status(404).send({
            code: "APPOINTMENT_NOT_FOUND",
            message: "Appointment not found in this facility.",
            correlationId: req.id,
          });
        }

        const appt = apptRes.rows[0]!;

        if (appt.status !== "scheduled") {
          await poolClient.query("ROLLBACK");
          return reply.status(409).send({
            code: "INVALID_STATUS_TRANSITION",
            message: `Cannot check in — appointment is currently '${appt.status}'.`,
            correlationId: req.id,
          });
        }

        const now = new Date().toISOString();

        // Mark token consumed (atomic with appointment update)
        await poolClient.query(
          `UPDATE checkin_tokens SET consumed_at = $1 WHERE id = $2`,
          [now, tokenRow.id]
        );

        // Update appointment status
        await poolClient.query(
          `UPDATE appointments
           SET status = 'checked_in', checked_in_at = $1, version = version + 1, updated_at = $1
           WHERE id = $2`,
          [now, appointmentId]
        );

        await poolClient.query("COMMIT");

        const response = {
          appointmentId,
          patientId: appt.patient_id,
          facilityId,
          status: "checked_in",
          checkedInAt: now,
          version: appt.version + 1,
          checkedInBy: actorId,
        };

        // Store idempotency record
        try {
          await db.execute({
            sql: `INSERT INTO idempotency_keys (key, actor_id, operation, response, expires_at)
                  VALUES ($1, $2, $3, $4::jsonb, NOW() + INTERVAL '24 hours')
                  ON CONFLICT (key) DO NOTHING`,
            params: [idempotencyKey, actorId, "checkin-redeem", JSON.stringify(response)],
          });
        } catch (idempErr) {
          app.log.warn({ idempErr }, "Failed to store idempotency record — non-fatal");
        }

        app.log.info(
          { appointmentId, patientId: appt.patient_id, facilityId, actorId },
          "Patient checked in"
        );

        return reply.status(200).send(response);
      } catch (err) {
        await poolClient.query("ROLLBACK").catch(() => void 0);
        app.log.error({ err, appointmentId }, "Check-in transaction failed");
        return reply.status(503).send({
          code: "CHECKIN_FAILED",
          message: "Check-in failed — please try again.",
          correlationId: req.id,
        });
      } finally {
        poolClient.release();
      }
    }
  );

  // ─── PATCH /appointments/:id/undo-checkin ─────────────────────────────────
  app.patch(
    "/:id/undo-checkin",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Undo accidental check-in (returns appointment to scheduled)",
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
      const appt = workflowStore.findAppointment(id);
      if (!appt) {
        return reply.status(404).send({
          code: "APPOINTMENT_NOT_FOUND",
          message: "Appointment not found.",
          correlationId: req.id,
        });
      }
      if (appt.status !== "checked_in") {
        return reply.status(409).send({
          code: "INVALID_STATUS_TRANSITION",
          message: `Cannot undo check-in from '${appt.status}'.`,
          correlationId: req.id,
        });
      }

      appt.status = "scheduled";
      appt.checkedInAt = null;
      appt.version += 1;
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "appointment.undo_checkin", "success");
      return { appointment: appt };
    }
  );

  // ─── PATCH /appointments/:id/missed ───────────────────────────────────────
  app.patch(
    "/:id/missed",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Mark a scheduled appointment as missed / no-show",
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
      const appt = workflowStore.findAppointment(id);
      if (!appt) {
        return reply.status(404).send({
          code: "APPOINTMENT_NOT_FOUND",
          message: "Appointment not found.",
          correlationId: req.id,
        });
      }
      if (appt.status !== "scheduled") {
        return reply.status(409).send({
          code: "INVALID_STATUS_TRANSITION",
          message: `Cannot mark missed from '${appt.status}'.`,
          correlationId: req.id,
        });
      }

      appt.status = "no_show";
      appt.version += 1;
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "appointment.missed", "success");
      return { appointment: appt };
    }
  );

  // ─── Visit Billing (Reception & Operations) ───────────────────────────────
  app.get(
    "/bills",
    {
      preHandler: [app.requireRole("reception", "operations")],
      schema: {
        tags: ["appointments"],
        summary: "List visit bills for today",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => ({
      items: workflowStore.listBills(req.staff.facilityId),
    })
  );

  app.post(
    "/bills/:id/pay",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Mark a visit bill as paid",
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
      const bill = workflowStore.findBill(id);
      if (!bill) {
        return reply.status(404).send({ code: "NOT_FOUND", message: "Bill not found.", correlationId: req.id });
      }
      bill.status = "paid";
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "bill.pay", "success");
      return { bill };
    }
  );

  app.post(
    "/bills/:id/cancel",
    {
      preHandler: [app.requireRole("reception")],
      schema: {
        tags: ["appointments"],
        summary: "Cancel a visit bill",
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
      const bill = workflowStore.findBill(id);
      if (!bill) {
        return reply.status(404).send({ code: "NOT_FOUND", message: "Bill not found.", correlationId: req.id });
      }
      bill.status = "cancelled";
      workflowStore.recordAudit(req.staff.facilityId, req.staff.id, "bill.cancel", "success");
      return { bill };
    }
  );
};
