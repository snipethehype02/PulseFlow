import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiClient } from "../apiClient";
import { isNetworkUnavailableError } from "../errorMapper";
import { getAccessToken } from "../useAuth";
import type { PriorityLevel } from "@virelon/ui";

export interface FamilyGrant {
  id: string;
  facilityId: string;
  caregiverName: string;
  relation: string;
  durationDays: number;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface RecordAccessEntry {
  id: string;
  facilityId: string;
  actorRole: string;
  actorLabel: string;
  reportId: string;
  testName: string;
  accessedAt: string;
}

export interface QueueImpactResponse {
  orderId: string;
  targetPriority: PriorityLevel;
  targetToken: string;
  minutesPerSample: number;
  targetDeltaMin: number;
  affected: {
    id: string;
    token: string;
    testName: string;
    beforeWaitMin: number;
    afterWaitMin: number;
    deltaMin: number;
  }[];
}

export interface SealVerification {
  reportId: string;
  valid: boolean;
  sealCode: string | null;
  sealHash: string;
  verifiedAt: string;
}

let syntheticGrants: FamilyGrant[] = [
  {
    id: "fam-1",
    facilityId: "00000000-0000-4000-8000-000000000101",
    caregiverName: "Meera Patel",
    relation: "Mother",
    durationDays: 7,
    expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    revokedAt: null,
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  },
];

const syntheticAccessLog: RecordAccessEntry[] = [
  {
    id: "acc-1",
    facilityId: "00000000-0000-4000-8000-000000000101",
    actorRole: "laboratory",
    actorLabel: "Kavita Shah (Lab)",
    reportId: "rep-2",
    testName: "Liver Function Panel",
    accessedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
  },
  {
    id: "acc-2",
    facilityId: "00000000-0000-4000-8000-000000000101",
    actorRole: "doctor",
    actorLabel: "Dr. Aarav Mehta",
    reportId: "rep-2",
    testName: "Liver Function Panel",
    accessedAt: new Date(Date.now() - 14 * 60_000).toISOString(),
  },
];

export function useFamilyGrants(facilityId: string) {
  return useQuery({
    queryKey: ["family", "grants", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) return { items: [...syntheticGrants] };
      try {
        return await apiClient.get<{ items: FamilyGrant[] }>("/family/grants", token);
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 403) return { items: [] };
        if (isNetworkUnavailableError(err)) return { items: [...syntheticGrants] };
        throw err;
      }
    },
  });
}

export function useCreateFamilyGrant(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { caregiverName: string; relation: string; durationDays: number }) => {
      const token = getAccessToken();
      if (!token) {
        const grant: FamilyGrant = {
          id: `fam-${Date.now()}`,
          facilityId,
          caregiverName: input.caregiverName,
          relation: input.relation,
          durationDays: input.durationDays,
          expiresAt: new Date(Date.now() + input.durationDays * 86_400_000).toISOString(),
          revokedAt: null,
          createdAt: new Date().toISOString(),
        };
        syntheticGrants = [grant, ...syntheticGrants];
        return { grant };
      }
      return apiClient.post<{ grant: FamilyGrant }>("/family/grants", input, token);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["family", "grants", facilityId] });
    },
  });
}

export function useRevokeFamilyGrant(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const token = getAccessToken();
      if (!token) {
        syntheticGrants = syntheticGrants.map((g) =>
          g.id === id ? { ...g, revokedAt: new Date().toISOString() } : g
        );
        return { ok: true };
      }
      return apiClient.post(`/family/grants/${encodeURIComponent(id)}/revoke`, {}, token);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["family", "grants", facilityId] });
    },
  });
}

export function useAccessLog(facilityId: string) {
  return useQuery({
    queryKey: ["family", "accessLog", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) return { items: [...syntheticAccessLog] };
      try {
        return await apiClient.get<{ items: RecordAccessEntry[] }>("/family/access-log", token);
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 403) return { items: [] };
        if (isNetworkUnavailableError(err)) return { items: [...syntheticAccessLog] };
        throw err;
      }
    },
  });
}

export function useAcknowledgeCriticalReport(facilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (reportId: string) => {
      const token = getAccessToken();
      if (!token) return { ok: true };
      return apiClient.post(`/reports/${encodeURIComponent(reportId)}/acknowledge`, {}, token);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["reports", facilityId] });
      void qc.invalidateQueries({ queryKey: ["notifications", facilityId] });
    },
  });
}

export function useVerifyReportSeal() {
  return useMutation({
    mutationFn: async (reportId: string): Promise<SealVerification> => {
      const token = getAccessToken();
      if (!token) {
        return {
          reportId,
          valid: true,
          sealCode: "DEMO-SEAL-0001",
          sealHash: "demo-sha256-offline",
          verifiedAt: new Date().toISOString(),
        };
      }
      return apiClient.get<SealVerification>(
        `/reports/${encodeURIComponent(reportId)}/verify-seal`,
        token
      );
    },
  });
}

export function useQueueImpact(orderId: string | null, targetPriority: PriorityLevel) {
  return useQuery({
    queryKey: ["queue", "impact", orderId, targetPriority],
    enabled: Boolean(orderId),
    queryFn: async (): Promise<QueueImpactResponse | null> => {
      const token = getAccessToken();
      if (!orderId || !token) return null;
      try {
        return await apiClient.get<QueueImpactResponse>(
          `/queue/impact?orderId=${encodeURIComponent(orderId)}&targetPriority=${encodeURIComponent(targetPriority)}`,
          token
        );
      } catch {
        return null;
      }
    },
  });
}
