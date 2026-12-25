import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../apiClient";
import { isNetworkUnavailableError } from "../errorMapper";
import { getAccessToken } from "../useAuth";
import { useConnectionStore } from "../connectionStore";

export interface PatientSummary {
  id: string;
  nexusId: string;
  displayName: string;
  dateOfBirth: string;
  sex: "M" | "F" | "O" | "U";
  facilityId: string;
}

export interface AppointmentSlot {
  id: string;
  facilityId: string;
  doctorId: string;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  booked: number;
  available: boolean;
}

export interface TodayAppointment {
  id: string;
  patientId: string;
  facilityId: string;
  slotId: string;
  doctorId: string;
  status: "scheduled" | "checked_in" | "in_progress" | "completed" | "cancelled" | "no_show";
  scheduledAt: string;
  checkedInAt: string | null;
  completedAt: string | null;
  version: number;
  // Synthetic display enrichment when running offline/training
  nexusId?: string;
  patientLabelKey?: "patientAliasA" | "patientAliasB" | "patientAliasC" | "patientAliasD" | "patientAliasE";
  clinicKey?: "clinicGeneral" | "clinicCardio" | "clinicOrtho";
}

export interface CheckInTokenResponse {
  token: string;
  expiresAt: string;
  appointmentId: string;
}

// ─── Synthetic fallback store (used only when offline/training or API unreachable) ─

const SYNTHETIC_PATIENTS: readonly PatientSummary[] = [
  { id: "10000000-0000-4000-8000-000000000001", nexusId: "NX-SYNTH1041", displayName: "Synthetic Patient A", dateOfBirth: "1986-04-12", sex: "F", facilityId: "00000000-0000-4000-8000-000000000101" },
  { id: "10000000-0000-4000-8000-000000000002", nexusId: "NX-SYNTH2084", displayName: "Synthetic Patient B", dateOfBirth: "1979-11-03", sex: "M", facilityId: "00000000-0000-4000-8000-000000000101" },
  { id: "10000000-0000-4000-8000-000000000003", nexusId: "NX-SYNTH3192", displayName: "Synthetic Patient C", dateOfBirth: "1994-07-22", sex: "F", facilityId: "00000000-0000-4000-8000-000000000101" },
  { id: "10000000-0000-4000-8000-000000000004", nexusId: "NX-SYNTH4405", displayName: "Synthetic Patient D", dateOfBirth: "1968-01-19", sex: "M", facilityId: "00000000-0000-4000-8000-000000000101" },
];

let syntheticSlots: AppointmentSlot[] = [
  { id: "20000000-0000-4000-8000-000000000001", facilityId: "00000000-0000-4000-8000-000000000101", doctorId: "30000000-0000-4000-8000-000000000001", startsAt: new Date(Date.now() + 30 * 60_000).toISOString(), durationMinutes: 15, capacity: 4, booked: 2, available: true },
  { id: "20000000-0000-4000-8000-000000000002", facilityId: "00000000-0000-4000-8000-000000000101", doctorId: "30000000-0000-4000-8000-000000000001", startsAt: new Date(Date.now() + 60 * 60_000).toISOString(), durationMinutes: 15, capacity: 4, booked: 1, available: true },
  { id: "20000000-0000-4000-8000-000000000003", facilityId: "00000000-0000-4000-8000-000000000101", doctorId: "30000000-0000-4000-8000-000000000002", startsAt: new Date(Date.now() + 90 * 60_000).toISOString(), durationMinutes: 20, capacity: 3, booked: 1, available: true },
];

let syntheticAppointments: TodayAppointment[] = [
  { id: "40000000-0000-4000-8000-000000000001", patientId: "10000000-0000-4000-8000-000000000001", facilityId: "00000000-0000-4000-8000-000000000101", slotId: "20000000-0000-4000-8000-000000000001", doctorId: "30000000-0000-4000-8000-000000000001", status: "checked_in", scheduledAt: new Date(Date.now() - 25 * 60_000).toISOString(), checkedInAt: new Date(Date.now() - 20 * 60_000).toISOString(), completedAt: null, version: 2, nexusId: "NX-SYNTH1041", patientLabelKey: "patientAliasA", clinicKey: "clinicGeneral" },
  { id: "40000000-0000-4000-8000-000000000002", patientId: "10000000-0000-4000-8000-000000000002", facilityId: "00000000-0000-4000-8000-000000000101", slotId: "20000000-0000-4000-8000-000000000001", doctorId: "30000000-0000-4000-8000-000000000001", status: "scheduled", scheduledAt: new Date(Date.now() + 15 * 60_000).toISOString(), checkedInAt: null, completedAt: null, version: 1, nexusId: "NX-SYNTH2084", patientLabelKey: "patientAliasB", clinicKey: "clinicCardio" },
  { id: "40000000-0000-4000-8000-000000000003", patientId: "10000000-0000-4000-8000-000000000003", facilityId: "00000000-0000-4000-8000-000000000101", slotId: "20000000-0000-4000-8000-000000000002", doctorId: "30000000-0000-4000-8000-000000000002", status: "in_progress", scheduledAt: new Date(Date.now() + 30 * 60_000).toISOString(), checkedInAt: new Date(Date.now() - 5 * 60_000).toISOString(), completedAt: null, version: 2, nexusId: "NX-SYNTH3192", patientLabelKey: "patientAliasC", clinicKey: "clinicOrtho" },
  { id: "40000000-0000-4000-8000-000000000004", patientId: "10000000-0000-4000-8000-000000000004", facilityId: "00000000-0000-4000-8000-000000000101", slotId: "20000000-0000-4000-8000-000000000003", doctorId: "30000000-0000-4000-8000-000000000001", status: "scheduled", scheduledAt: new Date(Date.now() + 45 * 60_000).toISOString(), checkedInAt: null, completedAt: null, version: 1, nexusId: "NX-SYNTH4405", patientLabelKey: "patientAliasD", clinicKey: "clinicGeneral" },
];

const syntheticIssuedTokens = new Map<string, { token: string; expiresAt: number; used: boolean }>();

function shouldUseSyntheticFallback(): boolean {
  const { browserOnline, previewMode } = useConnectionStore.getState();
  if (!browserOnline || previewMode === "offline") return true;
  return !getAccessToken();
}

// ─── Queries ──────────────────────────────────────────────────────────────────

export function usePatientSearch(query: string, facilityId: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ["reception", "patients", facilityId, trimmed],
    enabled: trimmed.length >= 1,
    queryFn: async (): Promise<{ items: PatientSummary[]; synthetic: boolean }> => {
      const token = getAccessToken();
      if (shouldUseSyntheticFallback() || !token) {
        const q = trimmed.toLowerCase();
        const items = SYNTHETIC_PATIENTS.filter(
          (p) => p.nexusId.toLowerCase().includes(q) || p.displayName.toLowerCase().includes(q)
        );
        return { items, synthetic: true };
      }

      try {
        const params = new URLSearchParams({ q: trimmed, limit: "10" });
        const res = await apiClient.get<{ items: PatientSummary[] }>(
          `/patients/search?${params.toString()}`,
          token
        );
        useConnectionStore.getState().markSynced();
        return { items: res.items, synthetic: false };
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          const q = trimmed.toLowerCase();
          return {
            items: SYNTHETIC_PATIENTS.filter(
              (p) => p.nexusId.toLowerCase().includes(q) || p.displayName.toLowerCase().includes(q)
            ),
            synthetic: true,
          };
        }
        throw err;
      }
    },
  });
}

export function useAppointmentSlots(facilityId: string, date?: string) {
  return useQuery({
    queryKey: ["reception", "slots", facilityId, date ?? "today"],
    queryFn: async (): Promise<{ items: AppointmentSlot[]; synthetic: boolean }> => {
      const token = getAccessToken();
      if (shouldUseSyntheticFallback() || !token) {
        return { items: syntheticSlots.filter((s) => s.available), synthetic: true };
      }

      try {
        const params = new URLSearchParams();
        if (date) params.set("date", date);
        const qs = params.toString();
        const res = await apiClient.get<{ items: AppointmentSlot[] }>(
          `/appointments/slots${qs ? `?${qs}` : ""}`,
          token
        );
        useConnectionStore.getState().markSynced();
        return { items: res.items, synthetic: false };
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          return { items: syntheticSlots.filter((s) => s.available), synthetic: true };
        }
        throw err;
      }
    },
  });
}

export function useTodayAppointments(facilityId: string) {
  return useQuery({
    queryKey: ["reception", "today", facilityId],
    queryFn: async (): Promise<{ items: TodayAppointment[]; synthetic: boolean }> => {
      const token = getAccessToken();
      if (shouldUseSyntheticFallback() || !token) {
        return { items: [...syntheticAppointments], synthetic: true };
      }

      try {
        const res = await apiClient.get<{ items: TodayAppointment[] }>(
          "/appointments/today",
          token
        );
        useConnectionStore.getState().markSynced();
        return { items: res.items, synthetic: false };
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          return { items: [...syntheticAppointments], synthetic: true };
        }
        throw err;
      }
    },
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useBookAppointment(facilityId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { patientId: string; slotId: string }) => {
      const token = getAccessToken();
      const idempotencyKey = crypto.randomUUID();

      if (shouldUseSyntheticFallback() || !token) {
        const slot = syntheticSlots.find((s) => s.id === input.slotId);
        if (!slot || !slot.available) {
          throw new Error("SLOT_UNAVAILABLE");
        }
        syntheticSlots = syntheticSlots.map((s) =>
          s.id === input.slotId
            ? { ...s, booked: s.booked + 1, available: s.booked + 1 < s.capacity }
            : s
        );
        const patient = SYNTHETIC_PATIENTS.find((p) => p.id === input.patientId);
        const created: TodayAppointment = {
          id: crypto.randomUUID(),
          patientId: input.patientId,
          facilityId,
          slotId: input.slotId,
          doctorId: slot.doctorId,
          status: "scheduled",
          scheduledAt: slot.startsAt,
          checkedInAt: null,
          completedAt: null,
          version: 1,
          nexusId: patient?.nexusId ?? "NX-SYNTH9001",
          clinicKey: "clinicGeneral",
        };
        syntheticAppointments = [...syntheticAppointments, created];
        return created;
      }

      return apiClient.post<TodayAppointment>(
        "/appointments",
        {
          patientId: input.patientId,
          slotId: input.slotId,
          facilityId,
          idempotencyKey,
        },
        token
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["reception", "today", facilityId] });
      void queryClient.invalidateQueries({ queryKey: ["reception", "slots", facilityId] });
    },
  });
}

export function useIssueCheckInToken(facilityId: string) {
  return useMutation({
    mutationFn: async (input: { patientId: string; appointmentId: string }): Promise<CheckInTokenResponse> => {
      const token = getAccessToken();
      const idempotencyKey = crypto.randomUUID();

      if (shouldUseSyntheticFallback() || !token) {
        const suffix = Math.floor(1000 + Math.random() * 9000);
        const code = `CHK-${suffix}`;
        const expiresAtMs = Date.now() + 90_000;
        syntheticIssuedTokens.set(input.appointmentId, {
          token: code,
          expiresAt: expiresAtMs,
          used: false,
        });
        return {
          token: code,
          expiresAt: new Date(expiresAtMs).toISOString(),
          appointmentId: input.appointmentId,
        };
      }

      return apiClient.post<CheckInTokenResponse>(
        `/patients/${encodeURIComponent(input.patientId)}/checkin-token`,
        {
          appointmentId: input.appointmentId,
          idempotencyKey,
        },
        token
      );
    },
  });
}

export function useRedeemCheckInToken(facilityId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { appointmentId: string; code: string }) => {
      const token = getAccessToken();
      const idempotencyKey = crypto.randomUUID();

      if (shouldUseSyntheticFallback() || !token) {
        const now = new Date().toISOString();
        const issued = syntheticIssuedTokens.get(input.appointmentId);
        if (issued) {
          issued.used = true;
        }
        syntheticAppointments = syntheticAppointments.map((appt) =>
          appt.id === input.appointmentId
            ? { ...appt, status: "checked_in", checkedInAt: now, version: appt.version + 1 }
            : appt
        );
        return { appointmentId: input.appointmentId, status: "checked_in" as const, checkedInAt: now };
      }

      return apiClient.patch<{ appointmentId: string; status: "checked_in"; checkedInAt: string }>(
        `/appointments/${encodeURIComponent(input.appointmentId)}/checkin`,
        {
          token: input.code.trim().toUpperCase(),
          idempotencyKey,
        },
        token
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["reception", "today", facilityId] });
    },
  });
}
