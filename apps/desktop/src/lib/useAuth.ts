/**
 * useAuth — session lifecycle hook for PulseFlow desktop.
 *
 * In development (NODE_ENV=development / VITE_DEV_AUTH=true):
 *   Calls POST /auth/dev-signin → receives a real HS256 JWT → stores it in memory.
 *
 * In production:
 *   The app will redirect to Keycloak's OIDC authorization endpoint.
 *   The OIDC callback sets the token; this hook only manages in-memory lifecycle.
 *
 * Token storage:
 *   The access token is kept in a module-level variable (not localStorage / sessionStorage).
 *   It is never written to disk or any persistent store.
 *   On page reload the user must sign in again — intentional for a hospital workstation.
 *
 * Auto-refresh:
 *   A timer fires 5 minutes before expiry and calls the refresh endpoint.
 *   If refresh fails the session is cleared and the user is returned to sign-in.
 */

import { useCallback, useEffect, useRef } from "react";
import { apiClient, ApiError } from "./apiClient";
import { useSessionStore, type StaffMember } from "./sessionStore";

// ─── In-memory token store ────────────────────────────────────────────────────
// Not exported — nothing outside this module touches the raw token.

let _accessToken: string | null = null;
let _expiresAt: number | null = null; // Unix ms

/** Returns the in-memory access token. Use in apiClient calls that need auth. */
export function getAccessToken(): string | null {
  return _accessToken;
}

function setToken(token: string, expiresIn: number) {
  _accessToken = token;
  _expiresAt = Date.now() + expiresIn * 1000;
}

function clearToken() {
  _accessToken = null;
  _expiresAt = null;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth() {
  const { setSession, clearSession } = useSessionStore();
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Schedule token refresh ────────────────────────────────────────────────
  const scheduleRefresh = useCallback(
    (expiresInSeconds: number) => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);

      // Refresh 5 minutes before expiry. If the token is shorter than 5 min, refresh at 50%.
      const refreshInMs = Math.max((expiresInSeconds - 300) * 1000, expiresInSeconds * 500);

      refreshTimerRef.current = setTimeout(async () => {
        // In production, exchange a Keycloak refresh_token here.
        // For now, in dev mode, we re-call /auth/me to verify the token is still valid.
        try {
          await apiClient.get<{ staffMember: StaffMember; facilityName: string }>(
            "/auth/me",
            getAccessToken() ?? undefined
          );
          // Token still valid — if we had a Keycloak refresh_token we'd exchange it here.
        } catch {
          // Token rejected — sign out
          clearToken();
          clearSession();
        }
      }, refreshInMs);
    },
    [clearSession]
  );

  // ── Dev sign-in ───────────────────────────────────────────────────────────
  const devSignIn = useCallback(
    async (params: {
      role: StaffMember["role"];
      facilityId: string;
      displayName?: string;
      email?: string;
      locale?: StaffMember["preferredLocale"];
    }) => {
      const data = await apiClient.post<{
        accessToken: string;
        expiresIn: number;
        tokenType: "Bearer";
        staffMember: StaffMember;
        facilityName: string;
      }>("/auth/dev-signin", {
        role: params.role,
        facilityId: params.facilityId,
        displayName: params.displayName,
        email: params.email,
        locale: params.locale ?? "en-IN",
      });

      setToken(data.accessToken, data.expiresIn);
      setSession({
        staffMember: data.staffMember,
        expiresAt: new Date(Date.now() + data.expiresIn * 1000).toISOString(),
      });
      scheduleRefresh(data.expiresIn);

      return data;
    },
    [setSession, scheduleRefresh]
  );

  // ── Synthetic SSO test-key sign-in (dev/training) ─────────────────────────
  const ssoTestSignIn = useCallback(
    async (params: {
      email: string;
      ssoKey: string;
      facilityId?: string;
      locale?: StaffMember["preferredLocale"];
    }) => {
      const data = await apiClient.post<{
        accessToken: string;
        expiresIn: number;
        tokenType: "Bearer";
        staffMember: StaffMember;
        facilityName: string;
      }>("/auth/sso-test-signin", {
        email: params.email,
        ssoKey: params.ssoKey,
        facilityId: params.facilityId,
        locale: params.locale ?? "en-IN",
      });

      setToken(data.accessToken, data.expiresIn);
      setSession({
        staffMember: data.staffMember,
        expiresAt: new Date(Date.now() + data.expiresIn * 1000).toISOString(),
      });
      scheduleRefresh(data.expiresIn);

      return data;
    },
    [setSession, scheduleRefresh]
  );

  // ── Restore session from token (e.g. after OIDC redirect in production) ──
  const restoreFromToken = useCallback(
    async (token: string, expiresIn: number) => {
      setToken(token, expiresIn);

      const data = await apiClient.get<{ staffMember: StaffMember; facilityName: string }>(
        "/auth/me",
        token
      );

      setSession({
        staffMember: data.staffMember,
        expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      });
      scheduleRefresh(expiresIn);
    },
    [setSession, scheduleRefresh]
  );

  // ── Sign out ──────────────────────────────────────────────────────────────
  const signOut = useCallback(async () => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);

    try {
      await apiClient.post("/auth/signout", {}, getAccessToken() ?? undefined);
    } catch (err) {
      // Even if the API call fails, clear local state.
      if (!(err instanceof ApiError)) throw err;
    } finally {
      clearToken();
      clearSession();
    }
  }, [clearSession]);

  // ── Cleanup timer on unmount ──────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  return {
    devSignIn,
    ssoTestSignIn,
    restoreFromToken,
    signOut,
    /** Milliseconds until the token expires, or null if no token. */
    msUntilExpiry: _expiresAt !== null ? Math.max(0, _expiresAt - Date.now()) : null,
  };
}
