import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../apiClient";
import { isNetworkUnavailableError } from "../errorMapper";
import { getAccessToken } from "../useAuth";
import type { PriorityLevel, WorkflowStatus } from "@virelon/ui";

export interface AssignedEncounter {
  id: string;
  encounterCode: string;
  patientLabel: string;
  reasonKey: "reasonChest" | "reasonMetabolic" | "reasonPostOp" | "reasonResp";
  allergyState: "none" | "unknown";
  stage: Extract<WorkflowStatus, "in_progress" | "checked_in" | "completed">;
  priority: PriorityLevel;
  waitingLab: boolean;
  version: number;
}

let syntheticEncounters: AssignedEncounter[] = [
  { id: "enc-1", encounterCode: "ENC-4091", patientLabel: "Synthetic Patient A", reasonKey: "reasonChest", allergyState: "none", stage: "in_progress", priority: "urgent", waitingLab: true, version: 1 },
  { id: "enc-2", encounterCode: "ENC-4094", patientLabel: "Synthetic Patient B", reasonKey: "reasonMetabolic", allergyState: "unknown", stage: "checked_in", priority: "normal", waitingLab: false, version: 1 },
  { id: "enc-3", encounterCode: "ENC-4098", patientLabel: "Synthetic Patient C", reasonKey: "reasonPostOp", allergyState: "none", stage: "checked_in", priority: "normal", waitingLab: true, version: 1 },
  { id: "enc-4", encounterCode: "ENC-4102", patientLabel: "Synthetic Patient D", reasonKey: "reasonResp", allergyState: "unknown", stage: "completed", priority: "normal", waitingLab: false, version: 1 },
];

export function useAssignedEncounters(facilityId: string) {
  return useQuery({
    queryKey: ["doctor", "encounters", facilityId],
    queryFn: async () => {
      const token = getAccessToken();
      if (!token) {
        return { items: [...syntheticEncounters], synthetic: true };
      }
      try {
        const res = await apiClient.get<{ items: AssignedEncounter[] }>("/encounters/assigned", token);
        return { items: res.items, synthetic: false };
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          return { items: [...syntheticEncounters], synthetic: true };
        }
        throw err;
      }
    },
  });
}

export function useAppendClinicalNote(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { encounterId: string; note: string }) => {
      const token = getAccessToken();
      const idempotencyKey = crypto.randomUUID();
      if (!token) {
        return { encounterId: input.encounterId, savedAt: new Date().toISOString() };
      }
      try {
        return await apiClient.post<{ encounterId: string; savedAt: string }>(
          `/encounters/${encodeURIComponent(input.encounterId)}/notes`,
          { note: input.note, idempotencyKey },
          token
        );
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          return { encounterId: input.encounterId, savedAt: new Date().toISOString() };
        }
        throw err;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["doctor", "encounters", facilityId] });
    },
  });
}

export function useChangeOrderPriority(facilityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      orderId: string;
      newPriority: PriorityLevel;
      reason: string;
      expectedVersion: number;
    }) => {
      const token = getAccessToken();
      const idempotencyKey = crypto.randomUUID();
      if (!token) {
        syntheticEncounters = syntheticEncounters.map((enc) =>
          enc.id === input.orderId
            ? { ...enc, priority: input.newPriority, version: enc.version + 1 }
            : enc
        );
        return { orderId: input.orderId, priority: input.newPriority };
      }
      try {
        return await apiClient.patch<{ orderId: string; priority: PriorityLevel }>(
          `/queue/${encodeURIComponent(input.orderId)}/priority`,
          {
            newPriority: input.newPriority,
            reason: input.reason,
            expectedVersion: input.expectedVersion,
            idempotencyKey,
          },
          token
        );
      } catch (err) {
        if (isNetworkUnavailableError(err)) {
          syntheticEncounters = syntheticEncounters.map((enc) =>
            enc.id === input.orderId
              ? { ...enc, priority: input.newPriority, version: enc.version + 1 }
              : enc
          );
          return { orderId: input.orderId, priority: input.newPriority };
        }
        throw err;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["doctor", "encounters", facilityId] });
      void queryClient.invalidateQueries({ queryKey: ["laboratory", "queue", facilityId] });
    },
  });
}
