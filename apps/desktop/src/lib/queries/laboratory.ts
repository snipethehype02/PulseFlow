import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../apiClient";
import { isNetworkUnavailableError } from "../errorMapper";
import { getAccessToken } from "../useAuth";
import { HANDOFF_STEPS, type HandoffStatus, type HandoffStep, type PriorityLevel } from "@virelon/ui";

export interface LabQueueOrder {
  id: string;
  token: string;
  testKey: "cbc" | "troponin" | "bmp" | "hba1c" | "lft" | "crp";
  priority: PriorityLevel;
  status: HandoffStatus;
  updatedMinutesAgo: number;
  version: number;
}

let syntheticLabOrders: LabQueueOrder[] = [
  { id: "ord-1", token: "T-0412", testKey: "troponin", priority: "emergency", status: "started", updatedMinutesAgo: 4, version: 1 },
  { id: "ord-2", token: "T-0415", testKey: "cbc", priority: "urgent", status: "processed", updatedMinutesAgo: 11, version: 1 },
  { id: "ord-3", token: "T-0418", testKey: "bmp", priority: "urgent", status: "acknowledged", updatedMinutesAgo: 16, version: 1 },
  { id: "ord-4", token: "T-0420", testKey: "hba1c", priority: "normal", status: "verified", updatedMinutesAgo: 23, version: 1 },
  { id: "ord-5", token: "T-0422", testKey: "lft", priority: "normal", status: "released", updatedMinutesAgo: 31, version: 1 },
  { id: "ord-6", token: "T-0425", testKey: "crp", priority: "normal", status: "ordered", updatedMinutesAgo: 38, version: 1 },
];

export function useLabQueue(facilityId: string) {
  return useQuery({
    queryKey: ["laboratory", "queue", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) {
        return { items: [...syntheticLabOrders], synthetic: true };
      }
      try {
        const res = await apiClient.get<{ items: LabQueueOrder[] }>("/queue", token);
        return { items: res.items, synthetic: false };
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          return { items: [...syntheticLabOrders], synthetic: true };
        }
        throw err;
      }
    },
  });
}

export function useClaimNextSample(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { benchId: string; expectedQueueHeadId: string }) => {
      const token = getAccessToken();
      const idempotencyKey = crypto.randomUUID();
      if (!token) {
        return { orderId: input.expectedQueueHeadId, status: "acknowledged" as const };
      }
      try {
        return await apiClient.post<{ orderId: string; status: HandoffStep }>(
          "/queue/claim-next",
          {
            benchId: input.benchId,
            expectedQueueHeadId: input.expectedQueueHeadId,
            idempotencyKey,
          },
          token
        );
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          return { orderId: input.expectedQueueHeadId, status: "acknowledged" as const };
        }
        throw err;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["laboratory", "queue", facilityId] });
    },
  });
}

export function useAdvanceOrderStep(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { orderId: string; currentStep: HandoffStep }) => {
      const idx = HANDOFF_STEPS.indexOf(input.currentStep);
      const nextStep: HandoffStep =
        idx < HANDOFF_STEPS.length - 1 ? (HANDOFF_STEPS[idx + 1] ?? "released") : "ordered";

      const token = getAccessToken();
      if (!token) {
        syntheticLabOrders = syntheticLabOrders.map((o) =>
          o.id === input.orderId ? { ...o, status: nextStep, version: o.version + 1 } : o
        );
        return { orderId: input.orderId, nextStep };
      }

      try {
        await apiClient.patch(
          `/queue/${encodeURIComponent(input.orderId)}/acknowledge`,
          { status: nextStep, idempotencyKey: crypto.randomUUID() },
          token
        );
        return { orderId: input.orderId, nextStep };
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          syntheticLabOrders = syntheticLabOrders.map((o) =>
            o.id === input.orderId ? { ...o, status: nextStep, version: o.version + 1 } : o
          );
          return { orderId: input.orderId, nextStep };
        }
        throw err;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["laboratory", "queue", facilityId] });
    },
  });
}
