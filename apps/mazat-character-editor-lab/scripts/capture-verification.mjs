import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.join(__dirname, "..");
const artifacts = "/opt/cursor/artifacts";
const docsDir = path.join(appRoot, "docs");
fs.mkdirSync(artifacts, { recursive: true });
fs.mkdirSync(docsDir, { recursive: true });

const PORT = 4199;
const subpath = "/apps/mazat-character-editor-lab/";
const base = `http://127.0.0.1:${PORT}${subpath}`;

function run(cmd, args, cwd = appRoot) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit" });
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} failed: ${code}`)),
    );
  });
}

await run("bun", ["run", "build", "--", `--base=${subpath}`]);

const serveRoot = path.join(appRoot, ".verify-serve");
fs.rmSync(serveRoot, { recursive: true, force: true });
fs.mkdirSync(path.join(serveRoot, subpath), { recursive: true });
for (const entry of fs.readdirSync(path.join(appRoot, "dist"))) {
  fs.cpSync(
    path.join(appRoot, "dist", entry),
    path.join(serveRoot, subpath, entry),
    { recursive: true },
  );
}

const preview = spawn(
  "python3",
  ["-m", "http.server", String(PORT), "--directory", serveRoot],
  { stdio: "ignore" },
);
await new Promise((r) => setTimeout(r, 1500));

const glArgs = [
  "--use-gl=angle",
  "--use-angle=gl",
  "--ignore-gpu-blocklist",
  "--enable-gpu",
];

const browser = await chromium.launch({
  headless: false,
  args: glArgs,
});

function attachDiagnostics(page) {
  const consoleErrors = [];
  const failed = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (text.includes("workspace.json")) return;
    consoleErrors.push(text);
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("response", (res) => {
    const url = res.url();
    if (res.status() === 404) {
      if (url.includes("/library/")) failed.push(url);
      else if (!url.includes("favicon") && !url.includes("workspace.json"))
        consoleErrors.push(`404 ${url}`);
    }
  });
  return { consoleErrors, failed };
}

async function gpuInfo(page) {
  return page.evaluate(() => {
    const c = document.createElement("canvas");
    const gl =
      c.getContext("webgl2") ||
      c.getContext("webgl");
    if (!gl) return { error: "no webgl" };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      vendor: ext
        ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)
        : gl.getParameter(gl.VENDOR),
      renderer: ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
    };
  });
}

async function waitForStage(page) {
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector(".stage canvas");
      return (
        canvas &&
        canvas.clientWidth >= 120 &&
        canvas.clientHeight >= 120
      );
    },
    { timeout: 120_000 },
  );
  await page.evaluate(() => {
    window.dispatchEvent(new Event("resize"));
  });
  await page.waitForTimeout(1200);
}

async function frameCharacter(page) {
  const bodyTab = page.locator('nav button[data-tab="Body"]');
  if (await bodyTab.isVisible()) await bodyTab.click();
  const full = page.locator('button[data-camera="full"]');
  if (await full.isVisible()) await full.click();
  const resetView = page.locator("#reset-view");
  if (await resetView.isVisible()) await resetView.click();
  await waitForStage(page);
}

async function openLumi(page) {
  await page.goto(base, { waitUntil: "networkidle", timeout: 120_000 });
  await page.waitForSelector("#gallery .card", { timeout: 60_000 });
  const lumi = page.locator("#gallery .card").filter({ hasText: "Lumi" }).first();
  await lumi.click();
  await page.waitForFunction(
    () =>
      !document.getElementById("workspace")?.hidden &&
      document.getElementById("loading")?.hidden,
    { timeout: 120_000 },
  );
  await frameCharacter(page);
}

function copyOut(tmp, name) {
  const art = path.join(artifacts, name);
  const doc = path.join(docsDir, name);
  fs.copyFileSync(tmp, art);
  fs.copyFileSync(tmp, doc);
  return art;
}

function pageWait(page, ms) {
  return page.waitForTimeout(ms);
}

const desktop = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  recordVideo: {
    dir: artifacts,
    size: { width: 1440, height: 900 },
  },
});
const deskDiag = attachDiagnostics(desktop);

await openLumi(desktop);
const gpu = await gpuInfo(desktop);
fs.writeFileSync(
  path.join(artifacts, "mazat-webgl-renderer.json"),
  JSON.stringify(gpu, null, 2) + "\n",
);
fs.writeFileSync(
  path.join(docsDir, "mazat-webgl-renderer.json"),
  JSON.stringify(gpu, null, 2) + "\n",
);

const deskShot = path.join(artifacts, "mazat-desktop-1440x900.png");
await desktop.screenshot({ path: deskShot, fullPage: false });
copyOut(deskShot, "mazat-desktop-1440x900.png");

await desktop.click('button[data-tab="Hair"]');
await pageWait(desktop, 800);
await desktop.click('button[data-tab="Motion"]');
await pageWait(desktop, 800);
await desktop.click("#export", { force: true });
await pageWait(desktop, 500);

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
const mobDiag = attachDiagnostics(mobile);
await openLumi(mobile);
await mobile.evaluate(() => window.scrollTo(0, 0));
const mobShot = path.join(artifacts, "mazat-mobile-390x844.png");
await mobile.screenshot({ path: mobShot, fullPage: false });
copyOut(mobShot, "mazat-mobile-390x844.png");

const headed = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const headDiag = attachDiagnostics(headed);
await headed.goto(base, { waitUntil: "networkidle", timeout: 120_000 });
await pageWait(headed, 1500);
const headShot = path.join(artifacts, "mazat-headed.png");
await headed.screenshot({ path: headShot, fullPage: false });
copyOut(headShot, "mazat-headed.png");
await headed.close();

await mobile.close();

const report = {
  desktop: {
    consoleErrors: deskDiag.consoleErrors,
    library404: deskDiag.failed,
  },
  mobile: {
    consoleErrors: mobDiag.consoleErrors,
    library404: mobDiag.failed,
  },
  landing: {
    consoleErrors: headDiag.consoleErrors,
    library404: headDiag.failed,
  },
};
const reportPath = path.join(artifacts, "mazat-verification-report.json");
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
if (
  report.desktop.consoleErrors.length ||
  report.mobile.consoleErrors.length ||
  report.desktop.library404.length ||
  report.mobile.library404.length
) {
  console.error("verification issues", report);
  process.exitCode = 1;
}

await desktop.close();
const videoPath = fs
  .readdirSync(artifacts)
  .find((f) => f.endsWith(".webm") && f !== "mazat-walkthrough.webm");
if (videoPath) {
  const src = path.join(artifacts, videoPath);
  const dest = path.join(artifacts, "mazat-walkthrough.webm");
  const destDoc = path.join(docsDir, "mazat-walkthrough.webm");
  fs.renameSync(src, dest);
  fs.copyFileSync(dest, destDoc);
  console.log("video", dest);
}

console.log("gpu", gpu);
preview.kill();
await browser.close();