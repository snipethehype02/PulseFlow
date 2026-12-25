-- PulseFlow initial schema
-- Migration: 0001_initial_schema
-- Run with: drizzle-kit migrate
-- WARNING: Synthetic/development data only until hospital production approval

-- ─── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for fuzzy patient name search

-- ─── Organizations & Facilities ───────────────────────────────────────────────
CREATE TABLE organizations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE facilities (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  name            TEXT NOT NULL,
  city            TEXT NOT NULL,
  timezone        TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Staff ────────────────────────────────────────────────────────────────────
CREATE TABLE staff_members (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id),
  facility_id      UUID NOT NULL REFERENCES facilities(id),
  keycloak_sub     TEXT NOT NULL UNIQUE, -- Keycloak subject
  email            TEXT NOT NULL UNIQUE,
  display_name     TEXT NOT NULL,
  role             TEXT NOT NULL CHECK (role IN ('reception','doctor','laboratory','operations','patient_assisted')),
  preferred_locale TEXT NOT NULL DEFAULT 'en-IN' CHECK (preferred_locale IN ('en-IN','gu-IN','hi-IN')),
  mfa_enabled      BOOLEAN NOT NULL DEFAULT false,
  active           BOOLEAN NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_staff_facility ON staff_members(facility_id);
CREATE INDEX idx_staff_keycloak ON staff_members(keycloak_sub);

-- ─── Patients ─────────────────────────────────────────────────────────────────
CREATE TABLE patients (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id  UUID NOT NULL REFERENCES facilities(id),
  nexus_id     TEXT NOT NULL UNIQUE,  -- format: NX-XXXXXXXXXX
  display_name TEXT NOT NULL,
  date_of_birth DATE NOT NULL,
  sex          TEXT NOT NULL CHECK (sex IN ('M','F','O','U')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_patients_facility ON patients(facility_id);
CREATE INDEX idx_patients_nexus ON patients(nexus_id);
CREATE INDEX idx_patients_name_trgm ON patients USING GIN (display_name gin_trgm_ops);

-- ─── Appointments ─────────────────────────────────────────────────────────────
CREATE TABLE appointment_slots (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id      UUID NOT NULL REFERENCES facilities(id),
  doctor_id        UUID NOT NULL REFERENCES staff_members(id),
  starts_at        TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 5 AND 120),
  capacity         INTEGER NOT NULL DEFAULT 1 CHECK (capacity >= 1),
  booked           INTEGER NOT NULL DEFAULT 0 CHECK (booked >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT capacity_not_exceeded CHECK (booked <= capacity)
);

CREATE INDEX idx_slots_facility_time ON appointment_slots(facility_id, starts_at);

CREATE TABLE appointments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  facility_id     UUID NOT NULL REFERENCES facilities(id),
  slot_id         UUID NOT NULL REFERENCES appointment_slots(id),
  doctor_id       UUID NOT NULL REFERENCES staff_members(id),
  status          TEXT NOT NULL DEFAULT 'scheduled'
                    CHECK (status IN ('scheduled','checked_in','in_progress','completed','cancelled','no_show')),
  scheduled_at    TIMESTAMPTZ NOT NULL,
  checked_in_at   TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  version         INTEGER NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_appointments_facility ON appointments(facility_id, scheduled_at);
CREATE INDEX idx_appointments_patient ON appointments(patient_id);

-- Check-in tokens (hashed, 90-second expiry)
CREATE TABLE checkin_tokens (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash     TEXT NOT NULL UNIQUE, -- SHA-256 of the plain token
  patient_id     UUID NOT NULL REFERENCES patients(id),
  appointment_id UUID NOT NULL REFERENCES appointments(id),
  facility_id    UUID NOT NULL REFERENCES facilities(id),
  expires_at     TIMESTAMPTZ NOT NULL,
  consumed_at    TIMESTAMPTZ,          -- set atomically on redemption
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Lab orders & queue ───────────────────────────────────────────────────────
CREATE SEQUENCE lab_order_seq START 1;

CREATE TABLE lab_orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id          UUID NOT NULL REFERENCES patients(id),
  encounter_id        UUID,            -- linked in WP6
  facility_id         UUID NOT NULL REFERENCES facilities(id),
  ordered_by_id       UUID NOT NULL REFERENCES staff_members(id),
  assigned_lab_id     UUID NOT NULL REFERENCES facilities(id),
  test_name           TEXT NOT NULL,
  priority            TEXT NOT NULL DEFAULT 'normal'
                        CHECK (priority IN ('emergency','urgent','normal')),
  status              TEXT NOT NULL DEFAULT 'ordered'
                        CHECK (status IN ('ordered','acknowledged','started','processed','verified','released','cancelled')),
  ready_at            TIMESTAMPTZ,
  insertion_sequence  BIGINT NOT NULL DEFAULT nextval('lab_order_seq'),
  acknowledged_at     TIMESTAMPTZ,
  started_at          TIMESTAMPTZ,
  processed_at        TIMESTAMPTZ,
  verified_at         TIMESTAMPTZ,
  released_at         TIMESTAMPTZ,
  bench_id            UUID,
  version             INTEGER NOT NULL DEFAULT 1,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Priority queue sort: emergency first, then urgent, then normal, then ready_at, then insertion_sequence
CREATE INDEX idx_queue_sort ON lab_orders(
  facility_id,
  status,
  priority,
  ready_at NULLS LAST,
  insertion_sequence
) WHERE status IN ('ordered','acknowledged');

-- ─── Receipts ────────────────────────────────────────────────────────────────
CREATE TABLE receipts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES lab_orders(id),
  event       TEXT NOT NULL CHECK (event IN ('acknowledged','started','processed','critical_result','priority_changed','released')),
  actor_id    UUID NOT NULL REFERENCES staff_members(id),
  actor_role  TEXT NOT NULL,
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT now(),
  note        TEXT
);

CREATE INDEX idx_receipts_order ON receipts(order_id, timestamp);

-- ─── Reports (PulseVault) ─────────────────────────────────────────────────────
CREATE TABLE reports (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id   UUID NOT NULL REFERENCES lab_orders(id),
  patient_id UUID NOT NULL REFERENCES patients(id),
  facility_id UUID NOT NULL REFERENCES facilities(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE report_versions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id       UUID NOT NULL REFERENCES reports(id),
  order_id        UUID NOT NULL REFERENCES lab_orders(id),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  facility_id     UUID NOT NULL REFERENCES facilities(id),
  status          TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft','verified','released','superseded')),
  version_number  INTEGER NOT NULL DEFAULT 1,
  uploaded_by_id  UUID NOT NULL REFERENCES staff_members(id),
  verified_by_id  UUID REFERENCES staff_members(id),
  released_by_id  UUID REFERENCES staff_members(id),
  object_key      TEXT NOT NULL,     -- random key in object store
  mime_type       TEXT NOT NULL,
  size_bytes      BIGINT NOT NULL,
  sha256          TEXT NOT NULL,     -- hex digest
  released_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_report_versions_patient ON report_versions(patient_id, status);
CREATE INDEX idx_report_versions_order ON report_versions(order_id);

-- ─── Idempotency keys ─────────────────────────────────────────────────────────
CREATE TABLE idempotency_keys (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key          TEXT NOT NULL UNIQUE,
  actor_id     UUID NOT NULL,
  operation    TEXT NOT NULL,
  response     JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '24 hours')
);

CREATE INDEX idx_idempotency_key ON idempotency_keys(key);

-- ─── Outbox (notifications & events) ─────────────────────────────────────────
CREATE TABLE outbox_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type   TEXT NOT NULL,
  payload      JSONB NOT NULL,
  facility_id  UUID NOT NULL REFERENCES facilities(id),
  processed_at TIMESTAMPTZ,
  failed_at    TIMESTAMPTZ,
  retry_count  INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_outbox_unprocessed ON outbox_events(created_at) WHERE processed_at IS NULL AND failed_at IS NULL;

-- ─── Audit events (append-only, no PHI) ──────────────────────────────────────
CREATE TABLE audit_events (
  id             UUID NOT NULL DEFAULT gen_random_uuid(),
  correlation_id TEXT NOT NULL,
  actor_id       UUID NOT NULL,
  actor_role     TEXT NOT NULL,
  facility_id    UUID NOT NULL REFERENCES facilities(id),
  action         TEXT NOT NULL,     -- e.g. "report.release", "order.priority_change"
  object_type    TEXT NOT NULL,
  object_id      UUID NOT NULL,
  outcome        TEXT NOT NULL CHECK (outcome IN ('success','failure','denied')),
  timestamp      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, timestamp)
  -- No patient name, no report body, no PDF bytes, no tokens in this table
) PARTITION BY RANGE (timestamp);

CREATE TABLE audit_events_2026_q4 PARTITION OF audit_events
  FOR VALUES FROM ('2026-10-01') TO ('2027-01-01');

CREATE TABLE audit_events_2027_q1 PARTITION OF audit_events
  FOR VALUES FROM ('2027-01-01') TO ('2027-04-01');

CREATE INDEX idx_audit_facility_time ON audit_events(facility_id, timestamp);
CREATE INDEX idx_audit_actor ON audit_events(actor_id, timestamp);
