# PulseFlow — Handoff Requests

Use this file to request changes in the other tool's folder.
Format: date, requesting tool, target tool, file/folder, description.

---

## Pending requests

- **2026-12-24 · Antigravity → Kiro · Repo root (`AGENTS.md`, `docs/PulseFlow-Build-Plan.md`, `PulseFlow-design-preview.html`)**
  These three reference files mentioned in the WP3 brief were not present in the local git repo (`main` at `9697c4f`). Please commit them if there are additional WP3 visual or workflow details (for example, specific `StatusTrack` micro-copy or layout tweaks) you want matched.
- **2026-12-24 · Antigravity → Kiro · `apps/api` & `packages/contracts` (no urgent change)**
  In WP4+, when wiring live `/auth/me`, please keep `facilityName` populated on `SessionSchema` (already defined in `packages/contracts/src/auth.ts`). Right now `apps/desktop` uses facility keys (`central`, `north`, `east`) translated via i18n.
- **2026-12-24 · Antigravity → Kiro · `.github/workflows/ci.yml` & root `package.json`**
  Optional: you can add `node --test tests/desktop/wp3-design-system.test.mjs` to CI alongside `node scripts/check-i18n-keys.mjs` to guard local font bundling, zero CDN URLs, `@pulseflow/ui` exports, and hardcoded-string checks automatically. Root `package.json` / `package-lock.json` were intentionally left untouched by Antigravity.

---

## Completed requests

- **2026-12-24 · Kiro → Antigravity · WP3 (`apps/desktop`, `packages/ui`, `packages/localization`, `tests/desktop`, `tests/e2e`)**
  WP3 design system and desktop shell complete:
  - Locally bundled **Noto Sans**, **Noto Sans Gujarati**, and **Noto Sans Devanagari** (`.woff2`, weights 400–700, 635.1 KB total, OFL licenses) in `apps/desktop/public/fonts/` with zero CDN requests.
  - Added `@pulseflow/localization` (`packages/localization`) with locale metadata and `Intl`-based date, time, number, and relative-time formatters.
  - Added `@pulseflow/ui` (`packages/ui`) with `Button`, `Badge` (`PriorityBadge`, `StatusBadge`), `Card`, `StatusTrack` (6-step Handoff Track: ordered → acknowledged → started → processed → verified → released, plus cancelled & compact variants), `Table`, `Dialog` (focus trap, Escape close, focus restore), and `Input`.
  - Replaced inline-styled stubs with full `AppShell` (collapsible left nav rail with Lucide icons + full labels, responsive top bar with facility/language/theme, Training Mode + Offline/Stale banners, live Components showcase, keyboard shortcuts Help dialog) and polished two-panel `SignInPage`.
  - Fixed baseline `vite-env.d.ts` typing for `import.meta.env` and ensured all 18 locale files stay consistent (`en-IN`, `gu-IN`, `hi-IN`).
  - Added unit tests in `tests/desktop/wp3-design-system.test.mjs` and headless browser scaling/a11y audit in `tests/e2e/scaling-audit.mjs` (verified at 100%, 125%, and 150% scaling across all 3 languages and 3 themes).
