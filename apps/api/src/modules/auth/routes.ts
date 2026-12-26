import type { FastifyPluginAsync } from "fastify";
import { resolveFacilityName, issueDevToken } from "./service.js";
import {
  SYNTHETIC_SSO_DIRECTORY,
  findSyntheticSsoAccount,
} from "./syntheticDirectory.js";

export const authRoutes: FastifyPluginAsync = async (app) => {
  // ─── GET /auth/me ─────────────────────────────────────────────────────────
  // Returns the current staff member (from verified JWT) + their facility name.
  app.get(
    "/me",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["auth"],
        summary: "Get current authenticated staff member",
        security: [{ bearerAuth: [] }],
      },
    },
    async (req) => {
      return {
        staffMember: req.staff,
        facilityName: resolveFacilityName(req.staff.facilityId),
      };
    }
  );

  // ─── POST /auth/dev-signin ────────────────────────────────────────────────
  // Issues a real HS256 JWT for development/training use only.
  // The desktop app calls this instead of Keycloak when NODE_ENV=development.
  // In production this route is not registered.
  if (process.env["NODE_ENV"] !== "production") {
    app.post(
      "/dev-signin",
      {
        schema: {
          tags: ["auth"],
          summary: "Issue a dev/training JWT (non-production only)",
          body: {
            type: "object",
            required: ["role", "facilityId"],
            properties: {
              role: {
                type: "string",
                enum: ["reception", "doctor", "laboratory", "operations", "patient_assisted"],
              },
              facilityId: { type: "string" },
              displayName: { type: "string" },
              email: { type: "string" },
              locale: {
                type: "string",
                enum: ["en-IN", "gu-IN", "hi-IN"],
                default: "en-IN",
              },
            },
          },
        },
      },
      async (req) => {
        const {
          role,
          facilityId,
          displayName = `Dev ${role}`,
          email = `${role}@dev.local`,
          locale = "en-IN",
        } = req.body as {
          role: string;
          facilityId: string;
          displayName?: string;
          email?: string;
          locale?: string;
        };

        const staffId = crypto.randomUUID();

        const token = await issueDevToken(app, {
          sub: staffId,
          email,
          name: displayName,
          organization_id: "00000000-0000-4000-8000-000000000001",
          facility_id: facilityId,
          role,
          locale,
          mfa_enabled: false,
        });

        return {
          accessToken: token,
          tokenType: "Bearer" as const,
          expiresIn: 28800, // 8 hours in seconds
          staffMember: {
            id: staffId,
            email,
            displayName,
            organizationId: "00000000-0000-4000-8000-000000000001",
            facilityId,
            role,
            preferredLocale: locale,
            mfaEnabled: false,
          },
          facilityName: resolveFacilityName(facilityId),
        };
      }
    );

    // ─── GET /auth/sso-test-directory ─────────────────────────────────────
    app.get(
      "/sso-test-directory",
      {
        schema: {
          tags: ["auth"],
          summary: "List synthetic SSO test accounts and keys (non-production only)",
        },
      },
      async () => {
        return {
          accounts: SYNTHETIC_SSO_DIRECTORY.map((a) => ({
            email: a.email,
            ssoKey: a.ssoKey,
            displayName: a.displayName,
            role: a.role,
            facilityId: a.facilityId,
          })),
        };
      }
    );

    // ─── POST /auth/sso-test-signin ───────────────────────────────────────
    app.post(
      "/sso-test-signin",
      {
        schema: {
          tags: ["auth"],
          summary: "Sign in with synthetic email + SSO test key (non-production only)",
          body: {
            type: "object",
            required: ["email", "ssoKey"],
            properties: {
              email: { type: "string", minLength: 3 },
              ssoKey: { type: "string", minLength: 3 },
              facilityId: { type: "string" },
              locale: {
                type: "string",
                enum: ["en-IN", "gu-IN", "hi-IN"],
              },
            },
          },
        },
      },
      async (req, reply) => {
        const { email, ssoKey, facilityId, locale } = req.body as {
          email: string;
          ssoKey: string;
          facilityId?: string;
          locale?: "en-IN" | "gu-IN" | "hi-IN";
        };

        const account = findSyntheticSsoAccount(email, ssoKey);
        if (!account) {
          return reply.status(401).send({
            code: "INVALID_SSO_KEY",
            message: "Invalid work email or SSO test key.",
            correlationId: req.id,
          });
        }

        const effectiveFacilityId = facilityId || account.facilityId;
        const effectiveLocale = locale ?? account.preferredLocale;

        const token = await issueDevToken(app, {
          sub: account.id,
          email: account.email,
          name: account.displayName,
          organization_id: "00000000-0000-4000-8000-000000000001",
          facility_id: effectiveFacilityId,
          role: account.role,
          locale: effectiveLocale,
          mfa_enabled: true,
        });

        return {
          accessToken: token,
          tokenType: "Bearer" as const,
          expiresIn: 28800,
          staffMember: {
            id: account.id,
            email: account.email,
            displayName: account.displayName,
            organizationId: "00000000-0000-4000-8000-000000000001",
            facilityId: effectiveFacilityId,
            role: account.role,
            preferredLocale: effectiveLocale,
            mfaEnabled: true,
          },
          facilityName: resolveFacilityName(effectiveFacilityId),
        };
      }
    );
  }

  // ─── POST /auth/refresh ───────────────────────────────────────────────────
  // In production, token refresh is handled by Keycloak's token endpoint.
  // The desktop app should redirect to the IdP with the refresh_token.
  app.post(
    "/refresh",
    {
      schema: {
        tags: ["auth"],
        summary: "Refresh session token (delegates to identity provider)",
      },
    },
    async (_req, reply) => {
      return reply.status(501).send({
        code: "NOT_IMPLEMENTED",
        message: "Token refresh must be handled through the identity provider",
        correlationId: _req.id,
      });
    }
  );

  // ─── POST /auth/signout ───────────────────────────────────────────────────
  // Server-side session invalidation is handled by Keycloak's logout endpoint.
  // The client must discard its in-memory token and redirect to IdP logout.
  app.post(
    "/signout",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["auth"],
        summary: "Sign out current staff member",
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: "object",
            properties: {
              message: { type: "string" },
              staffId: { type: "string" },
            },
          },
        },
      },
    },
    async (req) => {
      app.log.info(
        { staffId: req.staff.id, role: req.staff.role, facilityId: req.staff.facilityId },
        "Staff member signed out"
      );
      return {
        message: "Signed out. Discard your token and clear the session.",
        staffId: req.staff.id,
      };
    }
  );
};
