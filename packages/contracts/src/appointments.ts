import { z } from "zod";
import { IdSchema, TimestampSchema } from "./common.js";

export const AppointmentStatusSchema = z.enum([
  "scheduled",
  "checked_in",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
]);

export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

export const AppointmentSchema = z.object({
  id: IdSchema,
  patientId: IdSchema,
  facilityId: IdSchema,
  slotId: IdSchema,
  doctorId: IdSchema,
  status: AppointmentStatusSchema,
  scheduledAt: TimestampSchema,
  checkedInAt: TimestampSchema.nullable(),
  completedAt: TimestampSchema.nullable(),
  version: z.number().int(), // optimistic concurrency
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
});

export type Appointment = z.infer<typeof AppointmentSchema>;

export const AppointmentSlotSchema = z.object({
  id: IdSchema,
  facilityId: IdSchema,
  doctorId: IdSchema,
  startsAt: TimestampSchema,
  durationMinutes: z.number().int().min(5).max(120),
  capacity: z.number().int().min(1),
  booked: z.number().int().min(0),
  available: z.boolean(),
});

export type AppointmentSlot = z.infer<typeof AppointmentSlotSchema>;

export const BookAppointmentSchema = z.object({
  patientId: IdSchema,
  slotId: IdSchema,
  facilityId: IdSchema,
  idempotencyKey: z.string().uuid(),
});
