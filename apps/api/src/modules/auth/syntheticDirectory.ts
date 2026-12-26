/**
 * Synthetic staff SSO test directory (non-production only).
 * Mirrors Synthea-style synthetic facility identities so developers and testers
 * can sign in via the Hospital SSO form using email + SSO test key.
 */

export interface SyntheticSsoAccount {
  id: string;
  email: string;
  ssoKey: string;
  displayName: string;
  role: "reception" | "doctor" | "laboratory" | "operations" | "patient_assisted";
  facilityId: string;
  preferredLocale: "en-IN" | "gu-IN" | "hi-IN";
}

export const SYNTHETIC_SSO_DIRECTORY: readonly SyntheticSsoAccount[] = [
  {
    id: "50000000-0000-4000-8000-000000000001",
    email: "reception@virelon.local",
    ssoKey: "VF-DEV-REC-01",
    displayName: "Ananya Patel (Reception)",
    role: "reception",
    facilityId: "00000000-0000-4000-8000-000000000101",
    preferredLocale: "en-IN",
  },
  {
    id: "50000000-0000-4000-8000-000000000002",
    email: "doctor@virelon.local",
    ssoKey: "VF-DEV-DOC-01",
    displayName: "Dr. Aarav Mehta",
    role: "doctor",
    facilityId: "00000000-0000-4000-8000-000000000101",
    preferredLocale: "en-IN",
  },
  {
    id: "50000000-0000-4000-8000-000000000003",
    email: "lab@virelon.local",
    ssoKey: "VF-DEV-LAB-01",
    displayName: "Kavita Shah (Laboratory)",
    role: "laboratory",
    facilityId: "00000000-0000-4000-8000-000000000101",
    preferredLocale: "en-IN",
  },
  {
    id: "50000000-0000-4000-8000-000000000004",
    email: "ops@virelon.local",
    ssoKey: "VF-DEV-OPS-01",
    displayName: "Rohan Desai (Operations)",
    role: "operations",
    facilityId: "00000000-0000-4000-8000-000000000101",
    preferredLocale: "en-IN",
  },
  {
    id: "50000000-0000-4000-8000-000000000005",
    email: "patient@virelon.local",
    ssoKey: "VF-DEV-PAT-01",
    displayName: "Priya Nair (Patient Desk)",
    role: "patient_assisted",
    facilityId: "00000000-0000-4000-8000-000000000101",
    preferredLocale: "en-IN",
  },
] as const;

export function findSyntheticSsoAccount(
  email: string,
  ssoKey: string
): SyntheticSsoAccount | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedKey = ssoKey.trim();
  return SYNTHETIC_SSO_DIRECTORY.find(
    (acc) =>
      acc.email.toLowerCase() === normalizedEmail &&
      acc.ssoKey === normalizedKey
  );
}
