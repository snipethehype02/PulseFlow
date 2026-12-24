import { create } from "zustand";
import type { Locale } from "@pulseflow/localization";

export type FacilityKey = "central" | "north" | "east";

export const FACILITY_OPTIONS: readonly { key: FacilityKey; id: string }[] = [
  { key: "central", id: "00000000-0000-4000-8000-000000000101" },
  { key: "north", id: "00000000-0000-4000-8000-000000000102" },
  { key: "east", id: "00000000-0000-4000-8000-000000000103" },
] as const;

export interface StaffMember {
  id: string;
  email: string;
  displayName: string;
  organizationId: string;
  facilityId: string;
  role: "reception" | "doctor" | "laboratory" | "operations" | "patient_assisted";
  preferredLocale: Locale;
  mfaEnabled: boolean;
}

interface SessionStore {
  session: { staffMember: StaffMember; expiresAt: string } | null;
  facilityKey: FacilityKey;
  isLoading: boolean;
  isTrainingMode: boolean;
  setSession: (session: SessionStore["session"]) => void;
  setFacilityKey: (key: FacilityKey) => void;
  clearSession: () => void;
  setTrainingMode: (v: boolean) => void;
}

export const useSessionStore = create<SessionStore>((set) => ({
  session: null,
  facilityKey: "central",
  isLoading: false,
  isTrainingMode: import.meta.env.DEV,
  setSession: (session) => set({ session, isLoading: false }),
  setFacilityKey: (facilityKey) =>
    set((state) => {
      const facility = FACILITY_OPTIONS.find((f) => f.key === facilityKey) ?? FACILITY_OPTIONS[0];
      if (!state.session) return { facilityKey };
      return {
        facilityKey,
        session: {
          ...state.session,
          staffMember: {
            ...state.session.staffMember,
            facilityId: facility.id,
          },
        },
      };
    }),
  clearSession: () => set({ session: null }),
  setTrainingMode: (v) => set({ isTrainingMode: v }),
}));
