import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getAccessToken } from "./useAuth";
import { useConnectionStore } from "./connectionStore";

const API_BASE = import.meta.env["VITE_API_URL"] ?? "http://127.0.0.1:3000";

/**
 * Subscribes to server-sent events on `/queue/events` when an authenticated
 * API session is active, invalidating queue queries and updating freshness state.
 */
export function useQueueEvents(facilityId: string, enabled = true): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const token = getAccessToken();
    if (!token || typeof EventSource === "undefined") return;

    const url = `${API_BASE}/queue/events?facilityId=${encodeURIComponent(facilityId)}`;
    const source = new EventSource(url);

    const handleQueueUpdate = () => {
      useConnectionStore.getState().markSynced();
      void queryClient.invalidateQueries({ queryKey: ["laboratory", "queue", facilityId] });
    };

    source.addEventListener("queue.updated", handleQueueUpdate);
    source.addEventListener("message", handleQueueUpdate);
    source.addEventListener("error", () => {
      // EventSource automatically retries; mark stale only if browser stays online
      if (navigator.onLine) {
        useConnectionStore.getState().setPreviewMode("stale");
      }
    });

    return () => {
      source.removeEventListener("queue.updated", handleQueueUpdate);
      source.removeEventListener("message", handleQueueUpdate);
      source.close();
    };
  }, [facilityId, enabled, queryClient]);
}
