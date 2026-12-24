import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

const errorHandler: FastifyPluginAsync = fp(async (app) => {
  app.setErrorHandler((error, req, reply) => {
    const correlationId = req.id;

    // Validation errors from Zod/JSON Schema
    if (error.validation) {
      return reply.status(422).send({
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        correlationId,
        details: error.validation,
      });
    }

    // Known application errors (thrown with statusCode set)
    if (error.statusCode && error.statusCode < 500) {
      return reply.status(error.statusCode).send({
        code: error.code ?? "CLIENT_ERROR",
        message: error.message,
        correlationId,
      });
    }

    // Unexpected server errors — log full detail, send nothing sensitive to client
    app.log.error({ err: error, correlationId }, "Unhandled server error");
    return reply.status(500).send({
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred. Please try again.",
      correlationId,
    });
  });

  // 404 handler
  app.setNotFoundHandler((req, reply) => {
    return reply.status(404).send({
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.url} not found`,
      correlationId: req.id,
    });
  });
});

export { errorHandler };
