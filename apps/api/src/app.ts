import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";

import { authPlugin } from "./plugins/auth.js";
import { dbPlugin } from "./plugins/db.js";
import { errorHandler } from "./plugins/errorHandler.js";
import { hospitalAdapterPlugin } from "./plugins/hospitalAdapter.js";

import { authRoutes } from "./modules/auth/routes.js";
import { patientRoutes } from "./modules/patients/routes.js";
import { appointmentRoutes } from "./modules/appointments/routes.js";
import { encounterRoutes } from "./modules/encounters/routes.js";
import { queueRoutes } from "./modules/queue/routes.js";
import { reportRoutes } from "./modules/reports/routes.js";
import { operationsRoutes } from "./modules/operations/routes.js";
import { docSummaryRoutes } from "./modules/doc-summary/routes.js";
import { pharmacyRoutes } from "./modules/pharmacy/routes.js";
import { familyRoutes } from "./modules/family/routes.js";

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env["LOG_LEVEL"] ?? "info",
      // Redact sensitive fields from logs — no PHI, no tokens
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers.cookie",
          "*.password",
          "*.token",
          "*.accessToken",
          "*.refreshToken",
          "*.patientName",
          "*.dateOfBirth",
        ],
        censor: "[REDACTED]",
      },
      ...(process.env["NODE_ENV"] === "development"
        ? { transport: { target: "pino-pretty" } }
        : {}),
    },
    trustProxy: true,
    requestIdHeader: "x-correlation-id",
    requestIdLogLabel: "correlationId",
  });

  // ─── Security ───────────────────────────────────────────────────────────────
  await app.register(helmet, {
    contentSecurityPolicy: false, // handled by Tauri CSP on the desktop side
  });

  const allowedOrigins = process.env["CORS_ORIGIN"]
    ? process.env["CORS_ORIGIN"].split(",").map((o) => o.trim())
    : [
        "http://localhost:1420",
        "http://127.0.0.1:1420",
        "tauri://localhost",
        "http://tauri.localhost",
      ];

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  await app.register(rateLimit, {
    max: 300,
    timeWindow: "1 minute",
  });

  // ─── API docs (dev only) ───────────────────────────────────────────────────
  if (process.env["NODE_ENV"] !== "production") {
    await app.register(swagger, {
      openapi: {
        openapi: "3.1.0",
        info: {
          title: "PulseFlow API",
          description: "Hospital workflow API — synthetic data only until production approval",
          version: "0.1.0",
        },
        tags: [
          { name: "auth", description: "Authentication and session" },
          { name: "patients", description: "Patient identity and Nexus ID" },
          { name: "appointments", description: "Appointments and check-in" },
          { name: "encounters", description: "Assigned encounters and clinical notes" },
          { name: "queue", description: "Lab queue and PulseQueue" },
          { name: "reports", description: "PulseVault reports and reviews" },
          { name: "operations", description: "PulseOps facility view" },
        ],
      },
    });

    await app.register(swaggerUi, {
      routePrefix: "/docs",
      uiConfig: { docExpansion: "list" },
    });
  }

  // ─── Plugins ────────────────────────────────────────────────────────────────
  await app.register(dbPlugin);
  await app.register(authPlugin);
  await app.register(hospitalAdapterPlugin);
  await app.register(errorHandler);

  // ─── Routes ─────────────────────────────────────────────────────────────────
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(patientRoutes, { prefix: "/patients" });
  await app.register(appointmentRoutes, { prefix: "/appointments" });
  await app.register(encounterRoutes, { prefix: "/encounters" });
  await app.register(queueRoutes, { prefix: "/queue" });
  await app.register(reportRoutes, { prefix: "/reports" });
  await app.register(operationsRoutes, { prefix: "/operations" });
  await app.register(docSummaryRoutes, { prefix: "/doc-summary" });
  await app.register(pharmacyRoutes, { prefix: "/pharmacy" });
  await app.register(familyRoutes, { prefix: "/family" });

  // ─── Health check ───────────────────────────────────────────────────────────
  app.get("/health", { schema: { hide: true } }, async () => ({
    status: "ok",
    version: "0.1.0",
    timestamp: new Date().toISOString(),
  }));

  return app;
}
