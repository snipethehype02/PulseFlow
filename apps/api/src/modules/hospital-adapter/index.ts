/**
 * Hospital Adapter — public API
 *
 * This is the only module that talks to the hospital's database.
 * Everything outside this folder uses only the internal models.
 *
 * Architecture:
 *   PulseFlow API routes
 *     → HospitalAdapter (this interface)
 *       → engine-specific driver (pg / mysql2 / mssql / oracledb)
 *         → read-only views on hospital DB replica
 *
 * Rules enforced here:
 * - Read-only. No INSERT / UPDATE / DELETE on hospital tables ever.
 * - Facility-scoped. Every query receives a facilityId and enforces it.
 * - Fail visibly. When the source is down, return AdapterUnavailableError.
 *   Never silently serve stale data as current.
 * - Minimum fields only. Only the columns a workflow needs are fetched.
 */

import type {
  AdapterResult,
  HospitalPatient,
  HospitalEncounter,
  HospitalOrder,
  HospitalReport,
} from "./models/index.js";
import type { PaginationQuery } from "./types.js";
import { createEngine } from "./engines/factory.js";
import { PostgresAdapter } from "./engines/postgres.js";
import { SyntheticAdapter } from "./engines/synthetic.js";

export type { AdapterResult, HospitalPatient, HospitalEncounter, HospitalOrder, HospitalReport };

export interface IHospitalAdapter {
  readonly sourceSystem: string;
  readonly isAvailable: () => Promise<boolean>;

  searchPatients(params: {
    facilityId: string;
    query: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalPatient[]; nextCursor: string | null }>>;

  getPatient(params: {
    facilityId: string;
    sourceId: string;
  }): Promise<AdapterResult<HospitalPatient | null>>;

  getEncountersByPatient(params: {
    facilityId: string;
    patientSourceId: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalEncounter[]; nextCursor: string | null }>>;

  getOrdersByPatient(params: {
    facilityId: string;
    patientSourceId: string;
    pagination: PaginationQuery;
  }): Promise<AdapterResult<{ items: HospitalOrder[]; nextCursor: string | null }>>;

  getReportsByOrder(params: {
    facilityId: string;
    orderSourceId: string;
  }): Promise<AdapterResult<HospitalReport[]>>;
}

/** Factory — returns the correct adapter based on environment config */
export function createHospitalAdapter(): IHospitalAdapter {
  return createEngine();
}

export { PostgresAdapter, SyntheticAdapter };
