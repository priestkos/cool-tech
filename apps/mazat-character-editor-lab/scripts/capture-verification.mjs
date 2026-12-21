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
  await page.waitForTimeout(2000);
}

function copyOut(tmp, name) {
  const art = path.join(artifacts, name);
  const doc = path.join(docsDir, name);
  fs.copyFileSync(tmp, art);
  fs.copyFileSync(tmp, doc);
  return art;
}

const desktop = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  recordVideo: {
    dir: artifacts,
    size: { width: 1440, height: 900 },
  },
});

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
await openLumi(mobile);
const mobShot = path.join(artifacts, "mazat-mobile-390x844.png");
await mobile.screenshot({ path: mobShot, fullPage: false });
copyOut(mobShot, "mazat-mobile-390x844.png");
await mobile.close();

await desktop.close();
const videoPath = fs
  .readdirSync(artifacts)
  .find((f) => f.endsWith(".webm"));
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

function pageWait(page, ms) {
  return page.waitForTimeout(ms);
}