# PulseFlow — Roles & Permissions

## Staff roles

| Role | Can access |
|---|---|
| `reception` | Patient search, appointment slots, check-in token issuance, today's schedule |
| `doctor` | Assigned encounters only, patient brief, clinical notes (append), orders, review inbox |
| `laboratory` | Lab queue for assigned facility, sample claim, acknowledgment, result entry, report release |
| `operations` | Facility aggregate counts, overdue handoffs (opaque tokens), audit log (no PHI) |
| `patient_assisted` | Released reports for the confirmed patient only, review request |

## Cross-cutting authorization rules (enforced server-side, every request)

- Facility boundary: a staff member can only access patients/orders/reports in their `facilityId`
- Doctor can only fetch encounters assigned to them
- Lab cannot access unrelated patient history or clinical notes
- Operations cannot download PDFs or view clinical entries
- Patient-assisted mode shows one patient's released records only — after staff confirms identity
- No role can directly modify the hospital database
- No role can suppress an alert, auto-triage, or set AI-generated priority

## API error codes

| Code | Meaning |
|---|---|
| 401 | Unauthenticated — no valid token |
| 403 | Forbidden — authenticated but role/facility/ownership check failed |
| 404 | Not found or not accessible (deliberately indistinct for security) |
| 409 | Conflict — stale version, double-booked slot, bench claim race |
| 422 | Validation failure |
| 503 | Hospital adapter unavailable |
