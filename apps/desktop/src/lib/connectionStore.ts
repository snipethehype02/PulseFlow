import { create } from "zustand";

export type ConnectionMode = "auto" | "online" | "stale" | "offline";

interface ConnectionStore {
  browserOnline: boolean;
  lastSyncedAt: string;
  previewMode: ConnectionMode;
  setBrowserOnline: (online: boolean) => void;
  setPreviewMode: (mode: ConnectionMode) => void;
  markSynced: () => void;
}

export const useConnectionStore = create<ConnectionStore>((set) => ({
  browserOnline: typeof navigator === "undefined" ? true : navigator.onLine,
  lastSyncedAt: new Date().toISOString(),
  previewMode: "auto",
  setBrowserOnline: (browserOnline) => set({ browserOnline }),
  setPreviewMode: (previewMode) => set({ previewMode }),
  markSynced: () =>
    set({
      lastSyncedAt: new Date().toISOString(),
      previewMode: "online",
    }),
}));

export function resolveConnectionState(
  browserOnline: boolean,
  previewMode: ConnectionMode
): "online" | "stale" | "offline" {
  if (previewMode === "offline") return "offline";
  if (previewMode === "stale") return "stale";
  if (previewMode === "online") return "online";
  return browserOnline ? "online" : "offline";
}
