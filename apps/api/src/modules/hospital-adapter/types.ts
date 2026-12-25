export interface PaginationQuery {
  limit: number;
  cursor?: string;
}

export interface AdapterConfig {
  engine: "pg" | "mysql2" | "mssql" | "oracledb" | "synthetic";
  connectionString?: string;
  /**
   * Maximum age of a cached response before it is considered stale.
   * Default: 60 seconds. Show a stale banner if exceeded.
   */
  staleTtlSeconds: number;
  /**
   * How long to wait for the hospital DB before declaring it unavailable.
   * Default: 5 seconds.
   */
  timeoutMs: number;
}

export function loadAdapterConfig(): AdapterConfig {
  const engine = (process.env["HOSPITAL_DB_ENGINE"] ?? "synthetic") as AdapterConfig["engine"];
  const connectionString = process.env["HOSPITAL_DB_URL"];
  return {
    engine,
    ...(connectionString !== undefined ? { connectionString } : {}),
    staleTtlSeconds: parseInt(process.env["HOSPITAL_STALE_TTL_SECONDS"] ?? "60", 10),
    timeoutMs: parseInt(process.env["HOSPITAL_DB_TIMEOUT_MS"] ?? "5000", 10),
  };
}
