import { create } from "zustand";

// Inline the StaffMember type so desktop works without the workspace package
export interface StaffMember {
  id: string;
  email: string;
  displayName: string;
  organizationId: string;
  facilityId: string;
  role: "reception" | "doctor" | "laboratory" | "operations" | "patient_assisted";
  preferredLocale: "en-IN" | "gu-IN" | "hi-IN";
  mfaEnabled: boolean;
}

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
  isTrainingMode: import.meta.env.DEV,
  setSession: (session) => set({ session, isLoading: false }),
  clearSession: () => set({ session: null }),
  setTrainingMode: (v) => set({ isTrainingMode: v }),
}));
