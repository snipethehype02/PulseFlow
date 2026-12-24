import type { FastifyPluginAsync } from "fastify";

export const authRoutes: FastifyPluginAsync = async (app) => {
  // GET /auth/me — returns current staff member from JWT claims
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
      return { staffMember: req.staff };
    }
  );

  // POST /auth/refresh — placeholder for token refresh flow
  // In production this delegates to Keycloak's token endpoint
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

  // POST /auth/signout — instructs client to discard token
  app.post(
    "/signout",
    {
      preHandler: [app.authenticate],
      schema: {
        tags: ["auth"],
        summary: "Sign out current staff member",
        security: [{ bearerAuth: [] }],
      },
    },
    async () => {
      // Server-side session invalidation is handled by Keycloak logout endpoint
      // Client must discard its token and redirect to IdP logout
      return { message: "Signed out. Discard your token and clear the session." };
    }
  );
};
