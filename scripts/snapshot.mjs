// Breakout regression snapshot: captures the visible text and a full-page screenshot of
// the four Breakout routes, then compares a later capture against the stored baseline.
//
//   npm run snapshot            capture into tests/baseline (against a running server)
//   npm run snapshot:compare    capture into tests/current and diff against tests/baseline
//
// BASE_URL defaults to http://localhost:3100. The text diff is the pass/fail signal; the
// screenshots are kept for a visual check. Areas added by the strategy-switcher change
// (the strategy control and the Returns section) are removed before reading or masked.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3100";
const MASK = ["[data-strategy-switch]", "#returns"];
const WIDTHS = [1280, 375];
const ROOT = path.resolve("tests");
const mode = process.argv[2] === "compare" ? "compare" : "capture";
const outDir = path.join(ROOT, mode === "compare" ? "current" : "baseline");
const baselineDir = path.join(ROOT, "baseline");

const browser = await chromium.launch();
try {
  const meta = mode === "compare" ? JSON.parse(await readFile(path.join(baselineDir, "meta.json"), "utf8")) : null;
  const page = await browser.newPage();
  // A server still running an older build serves pages whose CSS no longer exists; unstyled
  // innerText differs everywhere, so fail on that instead of reporting false differences.
  page.on("response", (res) => {
    if (res.url().includes("/_next/static/") && res.status() >= 400) {
      throw new Error(`${res.status()} for ${res.url()}: is the server running the current build?`);
    }
  });

  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const processedThrough = await dataThrough(page);
  if (meta && meta.processedThrough !== processedThrough) {
    throw new Error(
      `Data changed since the baseline (baseline ${meta.processedThrough}, now ${processedThrough}). Recapture the baseline from main.`,
    );
  }
  const tradeId = meta?.tradeId ?? (await firstTradeId(page));
  const routes = { home: "/", review: "/review", runs: "/runs", trade: `/trade/${tradeId}` };

  await mkdir(outDir, { recursive: true });
  const diffs = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const [name, route] of Object.entries(routes)) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      const file = `${name}-${width}`;
      await page.screenshot({ path: path.join(outDir, `${file}.png`), fullPage: true, mask: MASK.map((s) => page.locator(s)) });
      const text = await visibleText(page);
      await writeFile(path.join(outDir, `${file}.txt`), text);
      if (mode === "compare") {
        // git may check text files out with CRLF on Windows
        const before = (await readFile(path.join(baselineDir, `${file}.txt`), "utf8")).replace(/\r\n/g, "\n");
        if (before !== text) diffs.push({ file, before, after: text });
      }
    }
  }

  if (mode === "capture") {
    await writeFile(path.join(outDir, "meta.json"), JSON.stringify({ processedThrough, tradeId, baseUrl: BASE_URL }, null, 2) + "\n");
    console.log(`Baseline captured for data through ${processedThrough} (trade ${tradeId}) in ${outDir}`);
  } else if (diffs.length === 0) {
    console.log(`No differences across ${WIDTHS.length * Object.keys(routes).length} captures (data through ${processedThrough}).`);
  } else {
    for (const d of diffs) console.log(`\n✗ ${d.file}\n${lineDiff(d.before, d.after)}`);
    console.log(`\n${diffs.length} capture(s) differ from the baseline.`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}

/** Text of the nav and main, with masked areas removed and whitespace normalised. */
async function visibleText(page) {
  return page.evaluate((mask) => {
    for (const sel of mask) document.querySelectorAll(sel).forEach((el) => el.remove());
    const part = (sel) => (document.querySelector(sel)?.innerText ?? "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
    return `[nav]\n${part("nav")}\n[main]\n${part("main")}\n`;
  }, MASK);
}

async function dataThrough(page) {
  const text = await page.locator("main header").innerText();
  const m = text.match(/Data through ([^\n·]+)/);
  if (!m) throw new Error(`No "Data through" date on the home page (is ${BASE_URL} running?)`);
  return m[1].trim();
}

async function firstTradeId(page) {
  const href = await page.locator('main a[href^="/trade/"]').first().getAttribute("href");
  if (!href) throw new Error("No /trade/ link on the home page to snapshot");
  return href.split("/").pop();
}

/** Minimal line diff: lines only in the baseline (-) and only in the current capture (+). */
function lineDiff(before, after) {
  const a = before.split("\n");
  const b = after.split("\n");
  const inA = new Set(a);
  const inB = new Set(b);
  return [...a.filter((l) => !inB.has(l)).map((l) => `- ${l}`), ...b.filter((l) => !inA.has(l)).map((l) => `+ ${l}`)].join("\n");
}
