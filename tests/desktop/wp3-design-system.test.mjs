import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "../..");
const desktopDir = join(rootDir, "apps/desktop");
const uiDir = join(rootDir, "packages/ui");

const LOCALES = ["en-IN", "gu-IN", "hi-IN"];
const NAMESPACES = ["common", "reception", "doctor", "laboratory", "reports", "operations"];

function flatEntries(obj, prefix = "") {
  return Object.entries(obj).flatMap(([k, v]) => {
    const full = prefix ? `${prefix}.${k}` : k;
    return typeof v === "object" && v !== null ? flatEntries(v, full) : [[full, v]];
  });
}

test("all 18 locale files exist and have consistent keys", () => {
  for (const ns of NAMESPACES) {
    const mapByLocale = {};
    for (const locale of LOCALES) {
      const file = join(desktopDir, "src/i18n", locale, `${ns}.json`);
      assert.equal(existsSync(file), true, `Missing ${locale}/${ns}.json`);
      const json = JSON.parse(readFileSync(file, "utf-8"));
      mapByLocale[locale] = new Map(flatEntries(json));
    }

    const refKeys = [...mapByLocale["en-IN"].keys()].sort();
    for (const locale of LOCALES) {
      const targetKeys = [...mapByLocale[locale].keys()].sort();
      assert.deepEqual(targetKeys, refKeys, `Key mismatch in ${locale}/${ns}.json`);

      for (const [k, val] of mapByLocale[locale].entries()) {
        assert.equal(typeof val, "string", `${locale}/${ns}.${k} must be a string`);
        if (k !== "showcase.errorInputValue") {
          assert.ok(val.trim().length > 0, `${locale}/${ns}.${k} must not be empty`);
        }
      }
    }
  }
});

test("all bundled Noto fonts exist locally with zero CDN references", () => {
  const fontsCss = readFileSync(join(desktopDir, "src/styles/fonts.css"), "utf-8");
  assert.doesNotMatch(fontsCss, /https?:\/\//i, "fonts.css must not reference external URLs");

  const urls = [...fontsCss.matchAll(/url\("\/fonts\/([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(urls.length >= 16, `Expected >=16 font-face urls, got ${urls.length}`);

  for (const filename of new Set(urls)) {
    const fullPath = join(desktopDir, "public/fonts", filename);
    assert.equal(existsSync(fullPath), true, `Missing font file: ${filename}`);
  }

  for (const family of ["Noto Sans", "Noto Sans Gujarati", "Noto Sans Devanagari"]) {
    assert.ok(
      fontsCss.includes(`font-family: "${family}"`),
      `fonts.css missing font family: ${family}`
    );
  }
});

test("index.html and globals.css keep strict local CSP, focus rings, and reduced motion", () => {
  const indexHtml = readFileSync(join(desktopDir, "index.html"), "utf-8");
  assert.doesNotMatch(indexHtml, /fonts\.googleapis|cdn\.|unpkg\.|jsdelivr/i);
  assert.match(indexHtml, /font-src 'self'/);

  const globalsCss = readFileSync(join(desktopDir, "src/styles/globals.css"), "utf-8");
  assert.match(globalsCss, /:focus-visible/);
  assert.match(globalsCss, /prefers-reduced-motion:\s*reduce/);
  assert.match(globalsCss, /\[data-theme="night"\]/);
  assert.match(globalsCss, /\[data-theme="ledger"\]/);
  assert.match(globalsCss, /\[data-theme="sunset"\]/);
  assert.match(globalsCss, /\[data-theme="ocean"\]/);
  assert.match(globalsCss, /backdrop-filter:\s*blur/);
  assert.match(globalsCss, /pfMeshFloatA/);
  assert.match(globalsCss, /::view-transition-group/);
  assert.doesNotMatch(globalsCss, /#006B60/i, "Old greenish default color should be replaced");
});

test("@virelon/ui exports all required WP3 components", () => {
  const uiIndex = readFileSync(join(uiDir, "src/index.ts"), "utf-8");
  const required = [
    "Button",
    "Badge",
    "PriorityBadge",
    "StatusBadge",
    "BentoCard",
    "Card",
    "StatusTrack",
    "HANDOFF_STEPS",
    "Table",
    "Dialog",
    "Input",
  ];
  for (const symbol of required) {
    assert.ok(uiIndex.includes(symbol), `packages/ui/src/index.ts missing export: ${symbol}`);
  }
});

test("UI components avoid hardcoded English text literals inside JSX", () => {
  const files = [
    "src/app/App.tsx",
    "src/components/ui/LoadingScreen.tsx",
    "src/components/layout/AppShell.tsx",
    "src/components/layout/ComponentShowcase.tsx",
    "src/features/auth/SignInPage.tsx",
  ];

  // Look for suspicious JSX text like >Some English Words<
  const forbidden = [
    "Training Mode — Synthetic Data Only",
    "Loading PulseFlow",
    "Loading Virelon",
    "Hospital Workflow",
    "Dev Mode — Synthetic Data Only",
    "In production, sign in",
    "Signed in as:",
    "WP1 scaffold is running",
  ];

  for (const rel of files) {
    const content = readFileSync(join(desktopDir, rel), "utf-8");
    for (const phrase of forbidden) {
      assert.equal(
        content.includes(phrase),
        false,
        `${rel} still contains hardcoded string: "${phrase}"`
      );
    }
  }
});

test("StatusTrack contains the 6 required workflow steps", () => {
  const source = readFileSync(join(uiDir, "src/StatusTrack.tsx"), "utf-8");
  for (const step of [
    "ordered",
    "acknowledged",
    "started",
    "processed",
    "verified",
    "released",
  ]) {
    assert.ok(source.includes(`"${step}"`), `StatusTrack missing step: ${step}`);
  }
});
