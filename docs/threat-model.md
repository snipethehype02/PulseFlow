# PulseFlow — Threat Model (WP1 draft)

**Status:** Draft — expand before WP4 security review

## Assets to protect

1. Patient records, encounters, clinical notes
2. Lab orders, results, report PDFs
3. Staff credentials and sessions
4. Audit integrity
5. Hospital database (read-only access — no writes)

## Trust boundary diagram

```
[Staff workstation] --HTTPS--> [PulseFlow API] --read-only--> [Hospital DB replica]
                                      |
                              [PostgreSQL + SeaweedFS]
                                      |
                              [Keycloak OIDC]
```

The desktop app is untrusted input from the API's perspective. Every request is re-authenticated and re-authorized.

## Key threats

| Threat | Mitigation |
|---|---|
| Stolen session token | Short-lived JWT, Keycloak logout invalidation, OS-protected storage (not localStorage) |
| Cross-patient data access | Facility + patient ownership check on every API call |
| Stale click claims wrong order | Expected version/ID on claim-next; 409 on mismatch |
| File upload bypass | Type check (not extension), size cap, SHA-256 digest, malware scan before release |
| Audit tampering | Append-only audit table, no UPDATE/DELETE on audit rows |
| PHI in logs | Pino redaction, no patient name/DOB/token in log fields |
| Prompt injection via patient data | Patient names/notes are never sent to AI tools; AI is WP13 only |
| Tauri renderer compromise | Strict CSP, minimal capabilities, no broad filesystem/shell permission |
| Hospital DB write | Adapter is read-only account on replica; no INSERT/UPDATE/DELETE |

## Gaps to close before WP4

- [ ] Finalize OIDC/Keycloak configuration and JWKS verification
- [ ] Define session storage design (Windows Credential Manager vs memory-only)
- [ ] Threat model for SSE stream authorization
- [ ] File upload quarantine and malware scanning approach
- [ ] Rate limiting on auth endpoints
