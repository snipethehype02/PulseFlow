/**
 * PulseFlow — Synthetic seed data
 * IMPORTANT: This is fictional data only. Never use real patient records.
 */

import "dotenv/config";
import pg from "pg";
import { randomUUID } from "crypto";

const client = new pg.Client({ connectionString: process.env["DATABASE_URL"] });

async function seed() {
  await client.connect();
  console.log("🌱 Seeding synthetic data...");

  // ─── Organization ────────────────────────────────────────────────────────
  const orgId = randomUUID();
  await client.query(
    `INSERT INTO organizations (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [orgId, "Synthetic Hospital (Training Data)"]
  );

  // ─── Facility ────────────────────────────────────────────────────────────
  const facilityId = randomUUID();
  await client.query(
    `INSERT INTO facilities (id, organization_id, name, city) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
    [facilityId, orgId, "PulseFlow Demo Clinic", "Ahmedabad"]
  );

  // ─── Staff ───────────────────────────────────────────────────────────────
  const staff = [
    { role: "reception",   name: "Priya Desai",    email: "priya@demo.local",   locale: "gu-IN" },
    { role: "doctor",      name: "Dr. Arjun Mehta", email: "arjun@demo.local",  locale: "en-IN" },
    { role: "laboratory",  name: "Kavya Shah",      email: "kavya@demo.local",  locale: "hi-IN" },
    { role: "operations",  name: "Ravi Patel",      email: "ravi@demo.local",   locale: "gu-IN" },
  ];

  const staffIds: Record<string, string> = {};
  for (const s of staff) {
    const id = randomUUID();
    staffIds[s.role] = id;
    await client.query(
      `INSERT INTO staff_members (id, organization_id, facility_id, keycloak_sub, email, display_name, role, preferred_locale)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT DO NOTHING`,
      [id, orgId, facilityId, `synthetic-${s.role}`, s.email, s.name, s.role, s.locale]
    );
  }

  // ─── Patients (synthetic only) ────────────────────────────────────────────
  const patients = [
    { nexus: "NX-DEMO000001", name: "Synthetic Patient A", dob: "1985-04-12", sex: "F" },
    { nexus: "NX-DEMO000002", name: "Synthetic Patient B", dob: "1972-09-23", sex: "M" },
    { nexus: "NX-DEMO000003", name: "Synthetic Patient C", dob: "1990-01-07", sex: "M" },
  ];

  const patientIds: string[] = [];
  for (const p of patients) {
    const id = randomUUID();
    patientIds.push(id);
    await client.query(
      `INSERT INTO patients (id, facility_id, nexus_id, display_name, date_of_birth, sex)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
      [id, facilityId, p.nexus, p.name, p.dob, p.sex]
    );
  }

  // ─── Lab orders ───────────────────────────────────────────────────────────
  const orders = [
    { patient: patientIds[0]!, test: "Complete Blood Count", priority: "emergency" },
    { patient: patientIds[1]!, test: "Lipid Panel", priority: "urgent" },
    { patient: patientIds[2]!, test: "Thyroid Function Test", priority: "normal" },
  ];

  for (const o of orders) {
    await client.query(
      `INSERT INTO lab_orders (id, patient_id, facility_id, ordered_by_id, assigned_lab_id, test_name, priority, status, ready_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'ordered', now()) ON CONFLICT DO NOTHING`,
      [randomUUID(), o.patient, facilityId, staffIds["doctor"]!, facilityId, o.test, o.priority]
    );
  }

  console.log("✅ Synthetic seed complete.");
  console.log("   Organization:", orgId);
  console.log("   Facility:    ", facilityId);
  console.log("   Staff IDs:   ", staffIds);
  console.log("");
  console.log("⚠️  TRAINING DATA ONLY — not for use with real patient records");
  await client.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
