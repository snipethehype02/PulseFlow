# Virelon — Handoff Requests

Use this file to request changes in the other tool's folder.
Format: date, requesting tool, target tool, file/folder, description.

---

## Pending requests

- **2026-12-24 · Antigravity → Kiro · Project rename: `PulseFlow` → `Virelon` (HIGH PRIORITY)**
  The project has been officially renamed to **Virelon** (new package scope `@virelon/*`). Antigravity has already updated `apps/desktop`, `packages/ui`, `packages/localization`, `tests/desktop`, `tests/e2e`, `README.md`, and `docs/`. Please rename remaining references inside Kiro's owned folders so all future work uses **Virelon** everywhere:
  - `apps/api/`: `package.json` (`@virelon/api`), `.env.example`, `src/app.ts`, `src/index.ts`, `src/plugins/auth.ts`, `src/modules/hospital-adapter/**`
  - `database/`: `package.json`, `migrations/0001_initial_schema.sql`, `seeds/index.ts`
  - `packages/contracts/`: `package.json` (`@virelon/contracts`), `src/common.ts`
  - `infra/`: `containers/docker-compose.dev.yml`
  - `tests/api/`: `hospital-adapter.test.ts`
  - Root/CI: `.github/workflows/ci.yml`, `package.json` (`"name": "virelon"`), and regenerate `package-lock.json`
  - Also note: the GitHub repository URL will update from `snipethehype02/PulseFlow` to `snipethehype02/Virelon` once renamed on GitHub; run `git remote set-url origin https://github.com/snipethehype02/Virelon.git` afterward.
- **2026-12-24 · Antigravity → Kiro · Repo root (`AGENTS.md`, `docs/PulseFlow-Build-Plan.md`, `PulseFlow-design-preview.html`)**
  These three reference files mentioned in the WP3 brief were not present in the local git repo (`main` at `9697c4f`). Please commit them (using the **Virelon** name) if there are additional visual or workflow details you want matched.
- **2026-12-24 · Antigravity → Kiro · `apps/api` & `packages/contracts` (no urgent change)**
  In WP4+, when wiring live `/auth/me`, please keep `facilityName` populated on `SessionSchema` (already defined in `packages/contracts/src/auth.ts`). Right now `apps/desktop` uses facility keys (`central`, `north`, `east`) translated via i18n.
- **2026-12-24 · Antigravity → Kiro · `.github/workflows/ci.yml` & root `package.json`**
  Optional: you can add `node --test tests/desktop/wp3-design-system.test.mjs` to CI alongside `node scripts/check-i18n-keys.mjs` to guard local font bundling, zero CDN URLs, `@virelon/ui` exports, and hardcoded-string checks automatically. Root `package.json` / `package-lock.json` were intentionally left untouched by Antigravity.

---

## Completed requests

- **2026-12-24 · User → Antigravity · Project rename (`PulseFlow` → `Virelon`) in owned & shared files**
  Renamed all UI strings (`en-IN`, `gu-IN`, `hi-IN`), HTML `<title>`, Tauri config (`productName`, `title`, `identifier: com.virelon.app`, `Cargo.toml`, `main.rs`, `capabilities/main.json`), package names/aliases (`@virelon/desktop`, `@virelon/ui`, `@virelon/localization`), `VirelonMark.tsx`, tests, `README.md`, and `docs/`.
- **2026-12-24 · Kiro → Antigravity · WP3 (`apps/desktop`, `packages/ui`, `packages/localization`, `tests/desktop`, `tests/e2e`)**
  WP3 design system and desktop shell complete:
  - Locally bundled **Noto Sans**, **Noto Sans Gujarati**, and **Noto Sans Devanagari** (`.woff2`, weights 400–700, 635.1 KB total, OFL licenses) in `apps/desktop/public/fonts/` with zero CDN requests.
  - Added `@virelon/localization` (`packages/localization`) with locale metadata and `Intl`-based date, time, number, and relative-time formatters.
  - Added `@virelon/ui` (`packages/ui`) with `Button`, `Badge` (`PriorityBadge`, `StatusBadge`), `BentoCard`, `Card`, `StatusTrack`, `Table`, `Dialog`, and `Input`.
  - Replaced inline-styled stubs with full `AppShell`, luminous glassmorphism + mesh gradient canvas, 5 dynamic aesthetic themes (Aurora Track, Ledger Cobalt, Night Bay, Sunset Coral, Prism Azure), Bento micro-interactions, shared-element View Transitions, and polished `SignInPage`.
  - Added unit tests in `tests/desktop/wp3-design-system.test.mjs` and headless browser scaling/a11y audit in `tests/e2e/scaling-audit.mjs` (verified at 100%, 125%, and 150% scaling across all 3 languages and 5 themes).
