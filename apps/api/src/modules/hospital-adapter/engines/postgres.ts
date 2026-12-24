/**
 * PostgresAdapter — read-only adapter for a PostgreSQL hospital database.
 *
 * Requirements before use (answer these with hospital IT — from Build Plan section 3):
 *   1. Which HIS/LIS product and PostgreSQL version?
 *   2. Is there a read-only replica or approved view set?
 *   3. Does the vendor contract allow third-party read access?
 *   4. Which columns hold patient name — English only or Unicode Gujarati/Hindi?
 *   5. What is the source of truth for each field?
 *
 * This adapter connects to those views only. It never writes.
 * Map columns to PulseFlow's internal models in the mapper file.
 */

import pg from "pg";
import type { IHospitalAdapter } from "../index.js";
import type {
  AdapterResult,
  HospitalPatient,
  HospitalEncounter,
  HospitalOrder,
  HospitalReport,
  AdapterUnavailableError,
} from "../models/index.js";
import type { AdapterConfig, PaginationQuery } from "../types.js";
import { mapPatientRow, mapEncounterRow, mapOrderRow, mapReportRow } from "../mappers/postgres.js";

export class PostgresAdapter implements IHospitalAdapter {
  readonly sourceSystem = "hospital-postgres";
  private pool: pg.Pool;
  private config: AdapterConfig;
  private lastAvailableAt: string | null = null;

  constructor(config: AdapterConfig) {
    this.config = config;
    this.pool = new pg.Pool({
      connectionString: config.connectionString,
      max: 5,                              // small pool — read-only replica
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: config.timeoutMs,
      statement_timeout: config.timeoutMs, // hard timeout per query
      // Read-only safety: set default_transaction_read_only at session level
      options: "-c default_transaction_read_only=on",
    });

    this.pool.on("error", () => {
      // Swallow pool errors — handled per-query via try/catch
    });
  }

  async isAvailable(): Promise<boolean> {
    try {
      const client = await this.pool.connect();
      client.release();
      this.lastAvailableAt = new Date().toISOString();
      return true;
    } catch {
      return false;
    }
  }

  private unavailable(reason: string): AdapterUnavailableError {
    return {
      type: "ADAPTER_UNAVAILABLE",
      sourceSystem: this.sourceSystem,
      reason,
      lastAvailableAt: this.lastAvailableAt,
    };
  }

  async searchPatients({ facilityId, query, pagination }: {
    facilityId: string;
    query: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalPatient[]; nextCursor: string | null }>> {
    try {
      // Uses parameterized query — never interpolate query string directly
      // Uses pg_trgm similarity for fuzzy name search
      // TODO WP10: replace view name with actual hospital view after IT confirms schema
      const result = await this.pool.query<Record<string, unknown>>(
        `SELECT * FROM pf_v_patients
         WHERE facility_external_id = $1
           AND (
             display_name ILIKE $2
             OR source_patient_id ILIKE $2
           )
         ORDER BY display_name
         LIMIT $3`,
        [facilityId, `%${query}%`, pagination.limit]
      );

      this.lastAvailableAt = new Date().toISOString();
      const items = result.rows.map((row) => mapPatientRow(row, facilityId));
      return { ok: true, data: { items, nextCursor: null } };
    } catch (err) {
      return { ok: false, error: this.unavailable(String(err)) };
    }
  }

  async getPatient({ facilityId, sourceId }: {
    facilityId: string;
    sourceId: string;
  }): Promise<AdapterResult<HospitalPatient | null>> {
    try {
      const result = await this.pool.query<Record<string, unknown>>(
        `SELECT * FROM pf_v_patients
         WHERE facility_external_id = $1
           AND source_patient_id = $2
         LIMIT 1`,
        [facilityId, sourceId]
      );

      this.lastAvailableAt = new Date().toISOString();
      const row = result.rows[0] ?? null;
      return { ok: true, data: row ? mapPatientRow(row, facilityId) : null };
    } catch (err) {
      return { ok: false, error: this.unavailable(String(err)) };
    }
  }

  async getEncountersByPatient({ facilityId, patientSourceId, pagination }: {
    facilityId: string;
    patientSourceId: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalEncounter[]; nextCursor: string | null }>> {
    try {
      const result = await this.pool.query<Record<string, unknown>>(
        `SELECT * FROM pf_v_encounters
         WHERE facility_external_id = $1
           AND patient_source_id = $2
         ORDER BY encountered_at DESC
         LIMIT $3`,
        [facilityId, patientSourceId, pagination.limit]
      );

      this.lastAvailableAt = new Date().toISOString();
      const items = result.rows.map((row) => mapEncounterRow(row, facilityId));
      return { ok: true, data: { items, nextCursor: null } };
    } catch (err) {
      return { ok: false, error: this.unavailable(String(err)) };
    }
  }

  async getOrdersByPatient({ facilityId, patientSourceId, pagination }: {
    facilityId: string;
    patientSourceId: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalOrder[]; nextCursor: string | null }>> {
    try {
      const result = await this.pool.query<Record<string, unknown>>(
        `SELECT * FROM pf_v_orders
         WHERE facility_external_id = $1
           AND patient_source_id = $2
         ORDER BY ordered_at DESC
         LIMIT $3`,
        [facilityId, patientSourceId, pagination.limit]
      );

      this.lastAvailableAt = new Date().toISOString();
      const items = result.rows.map((row) => mapOrderRow(row, facilityId));
      return { ok: true, data: { items, nextCursor: null } };
    } catch (err) {
      return { ok: false, error: this.unavailable(String(err)) };
    }
  }

  async getReportsByOrder({ facilityId, orderSourceId }: {
    facilityId: string;
    orderSourceId: string;
  }): Promise<AdapterResult<HospitalReport[]>> {
    try {
      const result = await this.pool.query<Record<string, unknown>>(
        `SELECT * FROM pf_v_reports
         WHERE facility_external_id = $1
           AND order_source_id = $2
         ORDER BY reported_at DESC`,
        [facilityId, orderSourceId]
      );

      this.lastAvailableAt = new Date().toISOString();
      const reports = result.rows.map((row) => mapReportRow(row, facilityId));
      return { ok: true, data: reports };
    } catch (err) {
      return { ok: false, error: this.unavailable(String(err)) };
    }
  }
}
