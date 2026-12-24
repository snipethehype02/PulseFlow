/**
 * i18n key consistency checker
 * CI fails if any namespace has a key in one locale but not the others.
 * Run: node scripts/check-i18n-keys.mjs
 */

import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const i18nDir = join(__dirname, "../apps/desktop/src/i18n");
const locales = ["en-IN", "gu-IN", "hi-IN"];
const namespaces = ["common", "reception", "doctor", "laboratory", "reports", "operations"];

let failures = 0;

function flatKeys(obj, prefix = "") {
  return Object.entries(obj).flatMap(([k, v]) => {
    const full = prefix ? `${prefix}.${k}` : k;
    return typeof v === "object" && v !== null ? flatKeys(v, full) : [full];
  });
}

for (const ns of namespaces) {
  const keysByLocale = {};
  for (const locale of locales) {
    const file = join(i18nDir, locale, `${ns}.json`);
    try {
      const json = JSON.parse(readFileSync(file, "utf-8"));
      keysByLocale[locale] = new Set(flatKeys(json));
    } catch {
      console.error(`❌ Missing file: ${locale}/${ns}.json`);
      failures++;
      keysByLocale[locale] = new Set();
    }
  }

  // Check all locales have the same keys
  const reference = keysByLocale["en-IN"];
  for (const locale of ["gu-IN", "hi-IN"]) {
    const target = keysByLocale[locale];
    for (const key of reference) {
      if (!target.has(key)) {
        console.error(`❌ [${ns}] Key missing in ${locale}: "${key}"`);
        failures++;
      }
    }
    for (const key of target) {
      if (!reference.has(key)) {
        console.error(`❌ [${ns}] Extra key in ${locale} not in en-IN: "${key}"`);
        failures++;
      }
    }
  }
}

if (failures === 0) {
  console.log(`✅ i18n check passed — all keys consistent across en-IN, gu-IN, hi-IN`);
  process.exit(0);
} else {
  console.error(`\n❌ ${failures} i18n issue(s) found. Fix before merging.`);
  process.exit(1);
}
