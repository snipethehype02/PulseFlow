import type { IHospitalAdapter } from "../index.js";
import { loadAdapterConfig } from "../types.js";
import { SyntheticAdapter } from "./synthetic.js";
import { PostgresAdapter } from "./postgres.js";

/**
 * Returns the correct adapter based on HOSPITAL_DB_ENGINE env var.
 *
 * synthetic  — always-available fake data for development and testing
 * pg         — PostgreSQL or compatible (hospital replica)
 * mysql2     — MySQL / MariaDB hospital database
 * mssql      — Microsoft SQL Server hospital database
 * oracledb   — Oracle hospital database
 *
 * mysql2, mssql and oracledb stubs are ready for WP10 (integration phase).
 * They return a clear NOT_IMPLEMENTED error so nothing silently breaks.
 */
export function createEngine(): IHospitalAdapter {
  const config = loadAdapterConfig();

  switch (config.engine) {
    case "synthetic":
      return new SyntheticAdapter();

    case "pg":
      if (!config.connectionString) {
        throw new Error(
          "HOSPITAL_DB_URL is required when HOSPITAL_DB_ENGINE=pg. " +
          "Set it in your .env file. Use a read-only account on a replica."
        );
      }
      return new PostgresAdapter(config);

    case "mysql2":
    case "mssql":
    case "oracledb":
      throw new Error(
        `Hospital adapter engine "${config.engine}" is scaffolded but not yet implemented. ` +
        "It will be built in WP10 once the hospital's DB engine is confirmed. " +
        "Use HOSPITAL_DB_ENGINE=synthetic for development."
      );

    default:
      throw new Error(
        `Unknown HOSPITAL_DB_ENGINE: "${config.engine as string}". ` +
        "Valid values: synthetic | pg | mysql2 | mssql | oracledb"
      );
  }
}
