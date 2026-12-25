import { randomBytes } from "node:crypto";
import fp from "fastify-plugin";
import jwt from "@fastify/jwt";
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from "fastify";
import type { StaffMember } from "@pulseflow/contracts";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireRole: (...roles: StaffMember["role"][]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    staff: StaffMember;
  }
}

function resolveJwtPublicKey(): string {
  const configured = process.env["KEYCLOAK_PUBLIC_KEY"];
  if (configured && configured.trim().length > 0) {
    return configured;
  }
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("KEYCLOAK_PUBLIC_KEY is required in production");
  }
  // Ephemeral per-process fallback for local development and tests — no hardcoded secret
  return randomBytes(32).toString("hex");
}

const authPlugin: FastifyPluginAsync = fp(async (app) => {
  // JWT verification using OIDC public key from Keycloak
  await app.register(jwt, {
    secret: {
      private: "",
      // In production, fetch the JWKS from Keycloak and verify RS256
      public: resolveJwtPublicKey(),
    },
    verify: {
      algorithms: ["HS256"], // Switch to RS256 with JWKS in production
    },
  });

  app.decorate("authenticate", async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
      // Attach staff member from token claims
      const claims = req.user as Record<string, unknown>;
      req.staff = {
        id: claims["sub"] as string,
        email: claims["email"] as string,
        displayName: claims["name"] as string,
        organizationId: claims["organization_id"] as string,
        facilityId: claims["facility_id"] as string,
        role: claims["role"] as StaffMember["role"],
        preferredLocale: (claims["locale"] as StaffMember["preferredLocale"]) ?? "en-IN",
        mfaEnabled: Boolean(claims["mfa_enabled"]),
      };
    } catch {
      await reply.status(401).send({
        code: "UNAUTHENTICATED",
        message: "Valid authentication required",
        correlationId: req.id,
      });
    }
  });

  app.decorate(
    "requireRole",
    (...roles: StaffMember["role"][]) =>
      async (req: FastifyRequest, reply: FastifyReply) => {
        await app.authenticate(req, reply);
        if (!roles.includes(req.staff.role)) {
          await reply.status(403).send({
            code: "FORBIDDEN",
            message: "Your role does not have access to this resource",
            correlationId: req.id,
          });
        }
      }
  );
});

export { authPlugin };
