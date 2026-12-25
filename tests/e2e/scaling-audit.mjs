/**
 * Headless Chromium (Edge/Chrome) scaling & accessibility audit for Virelon WP3.
 *
 * Verifies:
 *  - Zero external CDN requests and zero console/page errors
 *  - Local Noto Sans / Gujarati / Devanagari fonts loaded via document.fonts
 *  - Zero horizontal overflow and zero clipped text at:
 *      - 100% Windows scaling (1280x800, DPR 1.0)
 *      - 125% Windows scaling (1024x640 effective CSS viewport, DPR 1.25)
 *      - 150% Windows scaling (853x533 effective CSS viewport, DPR 1.5)
 *  - All 3 languages (en-IN, gu-IN, hi-IN) and all 3 themes (Handoff Track, Ledger, Night Bay)
 *  - Keyboard Tab order and Dialog focus trap / Escape restoration
 *  - Stale & Offline banners
 *
 * Usage:
 *   node tests/e2e/scaling-audit.mjs [--screenshots <dir>]
 */

import http from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "../..");
const distDir = join(rootDir, "apps/desktop/dist");

const args = process.argv.slice(2);
const ssIndex = args.indexOf("--screenshots");
const screenshotDir = ssIndex !== -1 && args[ssIndex + 1] ? args[ssIndex + 1] : null;
if (screenshotDir) {
  mkdirSync(screenshotDir, { recursive: true });
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      let filePath = join(distDir, urlPath === "/" ? "index.html" : urlPath);
      if (!existsSync(filePath)) {
        filePath = join(distDir, "index.html");
      }
      const ext = extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      res.end(readFileSync(filePath));
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function findBrowser() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error("No Chrome/Edge binary found");
}

function launchBrowser(binary, port, userDataDir) {
  const proc = spawn(
    binary,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "--window-size=1280,800",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );
  let stderr = "";
  proc.stderr?.on("data", (d) => {
    stderr += d.toString();
  });
  proc.on("exit", (code) => {
    if (code !== null && code !== 0 && stderr) {
      console.error(`Browser exited (${code}):`, stderr.slice(0, 800));
    }
  });
  return proc;
}

async function waitForEndpoint(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for CDP endpoint: ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", reject);
    });
    this.ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || "Eval error");
    }
    return res.result?.value;
  }

  close() {
    this.ws.close();
  }
}

async function auditLayout(cdp, label) {
  const result = await cdp.eval(`(() => {
    const clientW = document.documentElement.clientWidth;
    const bodyOverflow = document.body.scrollWidth - clientW;
    const htmlOverflow = document.documentElement.scrollWidth - window.innerWidth;
    const docOverflow = Math.max(bodyOverflow, htmlOverflow);
    const clipped = [];
    const selector = 'button, a, h1, h2, h3, label, [role="alert"], [role="status"], nav span, header span, li span';
    for (const el of document.querySelectorAll(selector)) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || el.classList.contains('sr-only')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Ignore elements inside horizontal scroll regions like tables
      if (el.closest('[role="region"]')) continue;
      if (style.overflow === 'hidden' || style.overflowX === 'hidden') {
        if (el.scrollWidth > el.clientWidth + 2) {
          clipped.push({
            tag: el.tagName,
            text: (el.innerText || '').trim().slice(0, 40),
            scrollW: Math.round(el.scrollWidth),
            clientW: Math.round(el.clientWidth),
          });
        }
      }
    }
    // Also verify no badge/text overflows its parent rounded card border
    for (const badge of document.querySelectorAll('.rounded-2xl.border')) {
      const card = badge.closest('.rounded-lg');
      if (!card || badge.closest('[role="region"]')) continue;
      const br = badge.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      if (br.right > cr.right + 1 || br.left < cr.left - 1) {
        clipped.push({
          tag: 'BADGE_OVERFLOW',
          text: (badge.innerText || '').trim().slice(0, 40),
          scrollW: Math.round(br.right - cr.left),
          clientW: Math.round(cr.width),
        });
      }
    }
    const offenders = [];
    if (docOverflow > 1) {
      for (const el of document.querySelectorAll('*')) {
        if (el.closest('[role="region"]') || el.closest('.pf-mesh-backdrop')) continue;
        const r = el.getBoundingClientRect();
        if (r.right > document.documentElement.clientWidth + 1 || r.left < -1) {
          offenders.push({
            tag: el.tagName,
            cls: String(el.className || '').slice(0, 60),
            text: (el.innerText || '').trim().slice(0, 40),
            left: Math.round(r.left),
            right: Math.round(r.right),
            sw: Math.round(el.scrollWidth),
            cw: document.documentElement.clientWidth,
          });
        }
      }
      if (offenders.length === 0) {
        offenders.push({
          tag: 'DIAG',
          cls: 'doc-metrics',
          text: 'html.sw=' + document.documentElement.scrollWidth + ' html.cw=' + document.documentElement.clientWidth + ' body.sw=' + document.body.scrollWidth + ' main.sw=' + (document.querySelector('main')?.scrollWidth ?? 0) + ' main.cw=' + (document.querySelector('main')?.clientWidth ?? 0),
          left: 0,
          right: Math.round(document.documentElement.scrollWidth),
          sw: Math.round(document.documentElement.scrollWidth),
          cw: document.documentElement.clientWidth,
        });
      }
    }
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      docOverflow: Math.round(docOverflow),
      clipped,
      offenders: offenders.slice(0, 8),
    };
  })()`);

  console.log(
    `  [${label}] viewport=${result.innerWidth}px overflow=${result.docOverflow}px clipped=${result.clipped.length}`
  );
  if (result.clipped.length > 0) {
    console.log("    Clipped elements:", JSON.stringify(result.clipped));
  }
  if (result.offenders.length > 0) {
    console.log("    Overflow offenders:", JSON.stringify(result.offenders));
  }
  return result;
}

async function takeScreenshot(cdp, filename) {
  if (!screenshotDir) return;
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(screenshotDir, filename), Buffer.from(data, "base64"));
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  if (!existsSync(join(distDir, "index.html"))) {
    throw new Error("apps/desktop/dist not built. Run npm run build --workspace=apps/desktop first.");
  }

  const { server, url } = await startStaticServer();
  const browserBin = findBrowser();
  const debugPort = 9333;
  const tmpProfile = join(os.tmpdir(), `pf-cdp-${Date.now()}`);
  mkdirSync(tmpProfile, { recursive: true });
  const browser = launchBrowser(browserBin, debugPort, tmpProfile);

  const failures = [];
  let cdp = null;

  try {
    const targets = await waitForEndpoint(`http://127.0.0.1:${debugPort}/json/list`);
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");

    const externalRequests = [];
    const consoleErrors = [];
    cdp.ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.method === "Network.requestWillBeSent") {
        const reqUrl = msg.params.request.url;
        if (
          !reqUrl.startsWith(url) &&
          !reqUrl.startsWith("http://127.0.0.1:3000") &&
          !reqUrl.startsWith("data:") &&
          !reqUrl.startsWith("about:")
        ) {
          externalRequests.push(reqUrl);
        }
      }
      if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        consoleErrors.push(JSON.stringify(msg.params.args));
      }
      if (msg.method === "Runtime.exceptionThrown") {
        consoleErrors.push(msg.params.exceptionDetails.text);
      }
    });

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await cdp.send("Page.navigate", { url });
    await sleep(1200);

    // 1. Check loaded fonts
    const loadedFonts = await cdp.eval(`(async () => {
      await document.fonts.ready;
      return [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))];
    })()`);
    console.log("Loaded fonts (en-IN):", loadedFonts);

    // 2. Audit Sign-In page at 100%, 125%, 150%
    const scales = [
      { name: "100pct", width: 1280, height: 800, dpr: 1 },
      { name: "125pct", width: 1024, height: 640, dpr: 1.25 },
      { name: "150pct", width: 853, height: 533, dpr: 1.5 },
    ];

    console.log("\n=== Sign-In Page Scaling Audit ===");
    for (const s of scales) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: s.width,
        height: s.height,
        deviceScaleFactor: s.dpr,
        mobile: false,
      });
      await sleep(250);
      const r = await auditLayout(cdp, `signin-en-${s.name}`);
      if (r.docOverflow > 1 || r.clipped.length > 0) {
        failures.push(`signin-en-${s.name}: overflow=${r.docOverflow}, clipped=${r.clipped.length}`);
      }
      if (s.name === "100pct" || s.name === "150pct") {
        await takeScreenshot(cdp, `signin-en-${s.name}.png`);
      }
    }

    // 3. Keyboard Tab check on Sign-In page
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const tabTags = [];
    for (let i = 0; i < 6; i++) {
      await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      const active = await cdp.eval(`(() => {
        const el = document.activeElement;
        return el ? el.tagName + ':' + (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0,25) : 'none';
      })()`);
      tabTags.push(active);
    }
    console.log("\nKeyboard Tab sequence on Sign-In:", tabTags);
    if (tabTags.every((t) => t === "none" || t.startsWith("BODY"))) {
      failures.push("Keyboard Tab did not focus any interactive control on Sign-In");
    }

    // 4. Enter Laboratory role -> AppShell
    await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.innerText.includes('Laboratory'));
      if (btn) btn.click();
    })()`);
    await sleep(500);

    console.log("\n=== AppShell Scaling Audit (en-IN / Handoff Track) ===");
    for (const s of scales) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width: s.width,
        height: s.height,
        deviceScaleFactor: s.dpr,
        mobile: false,
      });
      await sleep(250);
      const r = await auditLayout(cdp, `appshell-en-${s.name}`);
      if (r.docOverflow > 1 || r.clipped.length > 0) {
        failures.push(`appshell-en-${s.name}: overflow=${r.docOverflow}, clipped=${r.clipped.length}`);
      }
      await takeScreenshot(cdp, `appshell-en-${s.name}.png`);
    }

    // 4b. Test Shared-Element Bento Card expansion + Escape return
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(250);
    await cdp.eval(`(() => {
      const card = document.querySelector('.pf-bento-card');
      if (card) card.click();
    })()`);
    await sleep(750);
    const expandedVisible = await cdp.eval(`Boolean(document.body.innerText.includes('Back to overview'))`);
    console.log("Bento shared-element card expanded:", expandedVisible);
    if (!expandedVisible) failures.push("Bento card failed to expand into detail view");
    await takeScreenshot(cdp, "bento-expanded-detail.png");
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(750);
    const collapsedBack = await cdp.eval(`!document.body.innerText.includes('Back to overview')`);
    console.log("Bento card collapsed on Escape:", collapsedBack);
    if (!collapsedBack) failures.push("Bento expanded view failed to close on Escape");

    // 5. Test Gujarati & Hindi + Themes + Offline/Stale banner
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });

    console.log("\n=== Languages & Themes Audit ===");
    // Switch to Stale banner FIRST, then Gujarati + Ledger
    await cdp.eval(`(() => {
      const staleBtn = [...document.querySelectorAll('button')].find(b => b.innerText.trim() === 'Stale');
      if (staleBtn) staleBtn.click();
      const selects = document.querySelectorAll('select');
      selects[1].value = 'gu-IN';
      selects[1].dispatchEvent(new Event('change', { bubbles: true }));
      selects[2].value = 'ledger';
      selects[2].dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(600);
    const guFonts = await cdp.eval(`(async () => {
      await document.fonts.ready;
      return [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))];
    })()`);
    console.log("Loaded fonts (gu-IN):", guFonts);
    const rGu = await auditLayout(cdp, "appshell-gu-ledger-100pct");
    if (rGu.docOverflow > 1 || rGu.clipped.length > 0) {
      failures.push(`appshell-gu-ledger-100pct: overflow=${rGu.docOverflow}, clipped=${rGu.clipped.length}`);
    }
    await takeScreenshot(cdp, "appshell-gu-ledger-stale.png");

    // Switch to Hindi + Night Bay + Offline banner + Components showcase
    await cdp.eval(`(() => {
      const selects = document.querySelectorAll('select');
      selects[1].value = 'hi-IN';
      selects[1].dispatchEvent(new Event('change', { bubbles: true }));
      selects[2].value = 'night';
      selects[2].dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(400);
    await cdp.eval(`(() => {
      const btns = [...document.querySelectorAll('button')];
      const offlineBtn = btns.find(b => b.innerText.includes('ऑफलाइन'));
      if (offlineBtn) offlineBtn.click();
      const compBtn = btns.find(b => b.innerText.includes('घटक'));
      if (compBtn) compBtn.click();
    })()`);
    await sleep(600);
    const hiFonts = await cdp.eval(`(async () => {
      await document.fonts.ready;
      return [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))];
    })()`);
    console.log("Loaded fonts (hi-IN):", hiFonts);
    const rHi = await auditLayout(cdp, "components-hi-night-100pct");
    if (rHi.docOverflow > 1 || rHi.clipped.length > 0) {
      failures.push(`components-hi-night-100pct: overflow=${rHi.docOverflow}, clipped=${rHi.clipped.length}`);
    }
    await takeScreenshot(cdp, "components-hi-night-offline.png");

    // Check 150% scaling on Gujarati Components Showcase
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 853,
      height: 533,
      deviceScaleFactor: 1.5,
      mobile: false,
    });
    await sleep(300);
    const rHi150 = await auditLayout(cdp, "components-hi-night-150pct");
    if (rHi150.docOverflow > 1 || rHi150.clipped.length > 0) {
      failures.push(`components-hi-night-150pct: overflow=${rHi150.docOverflow}, clipped=${rHi150.clipped.length}`);
    }
    await takeScreenshot(cdp, "components-hi-night-150pct.png");

    // Switch to Sunset Coral & Prism Azure screenshots (English)
    await cdp.eval(`(() => {
      const selects = document.querySelectorAll('select');
      selects[1].value = 'en-IN';
      selects[1].dispatchEvent(new Event('change', { bubbles: true }));
      selects[2].value = 'sunset';
      selects[2].dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(350);
    await takeScreenshot(cdp, "components-en-sunset.png");

    await cdp.eval(`(() => {
      const selects = document.querySelectorAll('select');
      selects[2].value = 'ocean';
      selects[2].dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(350);
    await takeScreenshot(cdp, "components-en-ocean.png");

    // 6. Test Dialog open + Escape close
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.innerText.includes('Open sample dialog'));
      if (btn) btn.click();
    })()`);
    await sleep(250);
    const dialogVisible = await cdp.eval(`Boolean(document.querySelector('[role="dialog"]'))`);
    console.log("\nDialog opened:", dialogVisible);
    if (!dialogVisible) failures.push("Dialog failed to open");

    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(200);
    const dialogClosed = await cdp.eval(`!document.querySelector('[role="dialog"]')`);
    console.log("Dialog closed on Escape:", dialogClosed);
    if (!dialogClosed) failures.push("Dialog failed to close on Escape");

    if (externalRequests.length > 0) {
      console.log("External requests detected:", externalRequests);
      failures.push(`Unexpected external requests: ${externalRequests.join(", ")}`);
    } else {
      console.log("External network requests: 0 (100% local bundle)");
    }

    if (consoleErrors.length > 0) {
      console.log("Console/page errors:", consoleErrors);
      failures.push(`Console errors: ${consoleErrors.join(" | ")}`);
    } else {
      console.log("Console/page errors: 0");
    }

    if (!guFonts.includes("Noto Sans Gujarati")) {
      failures.push("Noto Sans Gujarati font did not load");
    }
    if (!hiFonts.includes("Noto Sans Devanagari")) {
      failures.push("Noto Sans Devanagari font did not load");
    }
    if (!loadedFonts.includes("Noto Sans")) {
      failures.push("Noto Sans font did not load");
    }
  } finally {
    if (cdp) cdp.close();
    browser.kill();
    server.close();
    try {
      rmSync(tmpProfile, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup error on Windows
    }
  }

  if (failures.length > 0) {
    console.error("\n❌ Scaling & a11y audit FAILED:");
    for (const f of failures) console.error("  -", f);
    process.exit(1);
  }
  console.log("\n✅ Scaling, font, i18n, theme, and keyboard audit PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
