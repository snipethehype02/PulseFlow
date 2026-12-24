import fp from "fastify-plugin";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { FastifyPluginAsync } from "fastify";

declare module "fastify" {
  interface FastifyInstance {
    db: ReturnType<typeof drizzle>;
  }
}

const dbPlugin: FastifyPluginAsync = fp(async (app) => {
  const pool = new pg.Pool({
    connectionString: process.env["DATABASE_URL"],
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 10_000, // 10s statement timeout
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

  app.addHook("onClose", async () => {
    await pool.end();
    app.log.info("Database pool closed");
  });
});

export { dbPlugin };
