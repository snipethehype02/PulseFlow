/**
 * Minimal SQL migration runner using `pg`.
 * Applies database/migrations/*.sql in lexical order and records applied files
 * in `schema_migrations` so re-runs are idempotent.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, "../migrations");

const connectionString =
  process.env["DATABASE_MIGRATION_URL"] ?? process.env["DATABASE_URL"];

if (!connectionString) {
  console.error("DATABASE_MIGRATION_URL or DATABASE_URL is required");
  process.exit(1);
}

const client = new pg.Client({ connectionString });

try {
  await client.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const appliedRes = await client.query("SELECT filename FROM schema_migrations");
  const applied = new Set(appliedRes.rows.map((r) => String(r.filename)));

  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`Skipping already applied migration: ${file}`);
      continue;
    }
    const sql = readFileSync(join(migrationsDir, file), "utf-8");
    console.log(`Applying migration: ${file}`);
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [file]
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  }

  console.log("Database migrations complete.");
} finally {
  await client.end().catch(() => {});
}
