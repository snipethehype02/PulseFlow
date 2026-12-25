import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../apiClient";
import { isNetworkUnavailableError } from "../errorMapper";
import { getAccessToken } from "../useAuth";

export interface OperationsAggregate {
  facilityId: string;
  asOf: string;
  appointmentsBooked: number;
  appointmentsCheckedIn: number;
  oldestRoutineWaitMinutes: number | null;
  pendingLabReceipts: number;
  overdueHandoffs: number;
  reportsPendingRelease: number;
}

export interface OverdueHandoffItem {
  id: string;
  caseToken: string;
  teamKey: "teamLab" | "teamReception" | "teamClinic";
  overdueMinutes: number;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  outcome: "success" | "failure" | "denied";
  timestamp: string;
}

const FALLBACK_OVERDUE: readonly OverdueHandoffItem[] = [
  { id: "ov-1", caseToken: "CASE-8841", teamKey: "teamLab", overdueMinutes: 18 },
  { id: "ov-2", caseToken: "CASE-8837", teamKey: "teamClinic", overdueMinutes: 12 },
  { id: "ov-3", caseToken: "CASE-8829", teamKey: "teamReception", overdueMinutes: 9 },
];

const FALLBACK_AUDITS: readonly AuditLogEntry[] = [
  { id: "aud-1", actor: "staff-lab-02", action: "report.release", outcome: "success", timestamp: new Date(Date.now() - 3 * 60_000).toISOString() },
  { id: "aud-2", actor: "staff-doc-05", action: "order.priority_change", outcome: "success", timestamp: new Date(Date.now() - 9 * 60_000).toISOString() },
  { id: "aud-3", actor: "staff-ops-01", action: "patient.brief_denied", outcome: "denied", timestamp: new Date(Date.now() - 15 * 60_000).toISOString() },
  { id: "aud-4", actor: "staff-rec-03", action: "appointment.checkin", outcome: "success", timestamp: new Date(Date.now() - 21 * 60_000).toISOString() },
];

export function useOperationsAggregate(facilityId: string) {
  return useQuery({
    queryKey: ["operations", "aggregate", facilityId],
    queryFn: async (): Promise<OperationsAggregate> => {
      const fallback: OperationsAggregate = {
        facilityId,
        asOf: new Date().toISOString(),
        appointmentsBooked: 64,
        appointmentsCheckedIn: 49,
        oldestRoutineWaitMinutes: 34,
        pendingLabReceipts: 7,
        overdueHandoffs: 3,
        reportsPendingRelease: 5,
      };
      const token = getAccessToken();
      if (!token) return fallback;
      try {
        return await apiClient.get<OperationsAggregate>("/operations/aggregate", token);
      } catch (err) {
        if (isNetworkUnavailableError(err)) return fallback;
        throw err;
      }
    },
  });
}

export function useOverdueHandoffs(facilityId: string) {
  return useQuery({
    queryKey: ["operations", "handoffs", facilityId],
    queryFn: async (): Promise<OverdueHandoffItem[]> => {
      const token = getAccessToken();
      if (!token) return [...FALLBACK_OVERDUE];
      try {
        const res = await apiClient.get<{ items: OverdueHandoffItem[] }>("/operations/handoffs", token);
        return res.items;
      } catch (err) {
        if (isNetworkUnavailableError(err)) return [...FALLBACK_OVERDUE];
        throw err;
      }
    },
  });
}

export function useAuditLog(facilityId: string) {
  return useQuery({
    queryKey: ["operations", "audit", facilityId],
    queryFn: async (): Promise<AuditLogEntry[]> => {
      const token = getAccessToken();
      if (!token) return [...FALLBACK_AUDITS];
      try {
        const res = await apiClient.get<{ items: AuditLogEntry[] }>("/operations/audit", token);
        return res.items;
      } catch (err) {
        if (isNetworkUnavailableError(err)) return [...FALLBACK_AUDITS];
        throw err;
      }
    },
  });
}
