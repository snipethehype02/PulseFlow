# PulseFlow — Architecture

**Version:** 0.1.0 · **Date:** 24 December 2026

## High-level topology

```
Windows Workstations
  └─ Tauri 2 Desktop App (React + TypeScript + Vite)
       └─ HTTPS REST + SSE
            └─ PulseFlow API (Fastify + Node.js LTS)
                 ├─ PostgreSQL (clinical data, queue, audit, outbox)
                 ├─ SeaweedFS / approved S3 (private report PDFs)
                 ├─ Keycloak (OIDC, MFA, staff identity)
                 └─ Hospital Adapter (read-only → Hospital DB replica)
```

## Rules that never change

1. The desktop app is a client. It never connects to any database.
2. All authorization is enforced server-side on every request.
3. No PHI in logs, prompts, localStorage, or notifications.
4. Synthetic data only until hospital governance approval (see docs/deployment-runbook.md).
5. The hospital's database is never written to directly — only through vendor-approved APIs.

## Folder ownership

| Path | Owner |
|---|---|
| `apps/api` | Kiro |
| `apps/worker` | Kiro |
| `database` | Kiro |
| `packages/contracts` | Kiro |
| `infra` | Kiro |
| `tests/api` | Kiro |
| `tests/security` | Kiro |
| `apps/desktop` | Antigravity |
| `packages/ui` | Antigravity |
| `packages/localization` | Antigravity |
| `tests/e2e` | Antigravity |
| `tests/desktop` | Antigravity |
| `docs` | Both (coordinate via docs/handoff.md) |

## Key decisions

See `docs/decisions/` for ADRs.

- **ADR-001:** Tauri 2 over Electron (smaller runtime, narrower capabilities)
- **ADR-002:** SeaweedFS over MinIO (MinIO community archived April 2026)
- **ADR-003:** Windows Credential Manager over Tauri Stronghold (Stronghold deprecated in Tauri v3 path)
- **ADR-004:** Keycloak as default IdP (hospital IdP preferred if available)
- **ADR-005:** PostgreSQL outbox over Redis/Kafka (sufficient for single facility)
