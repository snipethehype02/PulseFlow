import { create } from "zustand";
import type { StaffMember } from "@pulseflow/contracts";

interface SessionStore {
  session: { staffMember: StaffMember; expiresAt: string } | null;
  isLoading: boolean;
  isTrainingMode: boolean;
  setSession: (session: SessionStore["session"]) => void;
  clearSession: () => void;
  setTrainingMode: (v: boolean) => void;
}

export const useSessionStore = create<SessionStore>((set) => ({
  session: null,
  isLoading: false,
  isTrainingMode: process.env["NODE_ENV"] === "development",
  setSession: (session) => set({ session, isLoading: false }),
  clearSession: () => set({ session: null }),
  setTrainingMode: (v) => set({ isTrainingMode: v }),
}));
