# PulseFlow

Windows desktop hospital workflow application — Tauri 2 + React + Fastify + PostgreSQL.

**Languages:** English (en-IN) · ગુજરાતી (gu-IN) · हिन्दी (hi-IN)

> ⚠️ **Synthetic data only.** No real patient records until hospital governance, security and clinical approvals are complete.

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js LTS | ≥ 20 | https://nodejs.org |
| Rust | stable | https://rustup.rs |
| Git | any | https://git-scm.com |
| Docker Desktop | any | https://docker.com (for local DB) |
| Tauri CLI | v2 | `npm install -g @tauri-apps/cli` |

---

## Quick start

```bash
# 1. Clone
git clone <repo-url>
cd pulseflow

# 2. Install dependencies
npm install

# 3. Start local services (PostgreSQL + Keycloak + SeaweedFS)
docker compose -f infra/containers/docker-compose.dev.yml up -d

# 4. Copy env and configure
cp apps/api/.env.example apps/api/.env

# 5. Run migrations and seed synthetic data
npm run db:migrate
npm run db:seed

# 6. Start API
npm run dev:api

# 7. Start desktop app (in another terminal)
npm run dev:desktop
# or for full Tauri:
cd apps/desktop && npm run tauri:dev
```

API docs: http://127.0.0.1:3000/docs

---

## Project structure

```
pulseflow/
├─ apps/
│  ├─ api/          ← Fastify API (Kiro owns)
│  ├─ desktop/      ← Tauri + React (Antigravity owns)
│  └─ worker/       ← Outbox/notification worker (Kiro owns)
├─ packages/
│  ├─ contracts/    ← Shared Zod schemas and TypeScript types
│  ├─ ui/           ← Internal component library (Antigravity owns)
│  └─ localization/ ← Shared locale utilities (Antigravity owns)
├─ database/        ← Migrations and seeds (Kiro owns)
├─ docs/            ← Architecture, API contract, threat model
├─ infra/           ← Docker, reverse proxy, monitoring
└─ tests/           ← API, e2e, desktop, security tests
```

## Work packages

| WP | Status | Description |
|---|---|---|
| WP0 | Pending | Hospital discovery |
| **WP1** | **✅ Complete** | Repo scaffold, contracts, architecture |
| WP2 | Pending | Hospital adapter and data model |
| WP3 | Pending (Antigravity) | Design system and 3 languages |
| WP4–13 | Pending | See docs/PulseFlow-Build-Plan.md |

## CI checks

- Typecheck (all packages)
- ESLint
- i18n key consistency across en-IN, gu-IN, hi-IN
- API tests (requires PostgreSQL)
- Secret scan (gitleaks)

---

*Built by Kiro (API/infra) and Antigravity (desktop UI).*
