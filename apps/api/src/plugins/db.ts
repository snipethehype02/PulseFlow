import fp from "fastify-plugin";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { FastifyPluginAsync } from "fastify";

declare module "fastify" {
  interface FastifyInstance {
    db: ReturnType<typeof drizzle>;
    hasDatabase: boolean;
  }
}

const dbPlugin: FastifyPluginAsync = fp(async (app) => {
  const connectionString = process.env["DATABASE_URL"];

  // In test mode without a real DB, skip the pool entirely and provide a no-op stub.
  // Routes that require the DB will return 503 — which the auth tests verify explicitly.
  if (!connectionString) {
    app.log.warn("DATABASE_URL not set — database features disabled (test/stub mode)");

    // Stub that makes every DB call look like a recoverable 503 path:
    // - execute() returns empty rows (idempotency checks find nothing)
    // - $client.connect() returns a fake PoolClient that rolls back cleanly
    const fakeClient = {
      query: async () => ({ rows: [] as unknown[] }),
      release: () => void 0,
    };
    const stubDb = {
      execute: async () => ({ rows: [] as unknown[] }),
      $client: {
        connect: async () => fakeClient,
      },
    };
    app.decorate("db", stubDb as unknown as ReturnType<typeof drizzle>);
    app.decorate("hasDatabase", false);
    return;
  }

  const pool = new pg.Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 10_000,
  });

  pool.on("error", (err) => {
    app.log.error({ err }, "Unexpected database pool error");
  });

  // Test connection on startup
  const client = await pool.connect();
  client.release();
  app.log.info("Database connection established");

  const db = drizzle(pool);

  app.decorate("db", db);
  app.decorate("hasDatabase", true);

  app.addHook("onClose", async () => {
    await pool.end();
    app.log.info("Database pool closed");
  });
});

export { dbPlugin };
