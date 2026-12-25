#!/usr/bin/env node
// Write the Cloudflare Pages index for a built site tree.
//
//   node scripts/make-index.mjs <site-dir> [status.tsv]
//
// Apps that call a server API this site does not host, or that cannot be
// published as a static Pages file, are left out of the list and shown under
// "Never deployed" instead. Keep NEVERDEPLOYED in sync with that reality.
//
// Static apps that build and deploy normally but could not be visually verified
// on software GPU are listed in UNVERIFIED. They stay in the live list with an
// "Unverified" note and are never skipped by the site build.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

// Apps whose runtime needs a server or a non-browser process, or that exceed Pages limits.
const NEVERDEPLOYED = [
  {
    group: "workers",
    slug: "openui-agent-ui",
    title: "OpenUI Agent UI",
    reason:
      "Integrate production API routing and validate runtime limits. Local mock mode is verified; live AI may incur separate model-provider charges.",
  },
  {
    group: "workers",
    slug: "copilotkit-genui-catalog",
    title: "CopilotKit Generative UI Catalog",
    reason:
      "Port and secure the streaming backend, including authentication and usage limits. Its labelled mock-only demo could be hosted statically, but is not published here.",
  },
  {
    group: "workers",
    slug: "web-fetch-lab",
    title: "Web Fetch Lab",
    reason:
      "Adapt the fetch backend for Workers while preserving SSRF protections. Free-tier suitability is unverified; the current fixture flow also depends on a backend.",
  },
  {
    group: "process",
    slug: "bun-fmt-playground",
    title: "Bun fmt Playground",
    reason:
      "Needs an isolated Bun runtime to run the actual Bun formatter; static hosting alone is not a useful formatter.",
  },
  {
    group: "process",
    slug: "hyperframes-studio-lite",
    title: "HyperFrames Studio Lite",
    reason:
      "Needs browser/FFmpeg video rendering and compatible isolated compute/storage.",
  },
  {
    group: "process",
    slug: "open-code-review-playground",
    title: "Open Code Review Playground",
    reason:
      "Needs Git, review CLI execution and workspaces on an isolated execution service. Live reviews may additionally require model access.",
  },
  {
    group: "process",
    slug: "sandbox-runtime-playground",
    title: "Sandbox Runtime Playground",
    reason:
      "Needs a compatible isolation host for real commands and an OS sandbox. Its labelled policy simulation could be static, but would not provide a real sandbox.",
  },
  {
    group: "process",
    slug: "hyper-elements-studio",
    title: "Hyper Elements Studio",
    reason:
      "Cards render in the Bun server (satori + resvg) behind POST /api/studio; the bundle ships no client-side renderer to fall back on.",
  },
  {
    group: "process",
    slug: "screen-relay-console",
    title: "screen-relay Console",
    reason:
      "The mock relay that feeds frames and control state is a Bun endpoint (/api/lab/*), so a static page has nothing to attach to.",
  },
  {
    group: "process",
    slug: "sprite-stack-studio",
    title: "Sprite Stack Studio",
    reason:
      "Slicing runs the upstream Python slicer behind POST /api/slice, so the studio cannot carve sprites from a static host.",
  },
  {
    group: "process",
    slug: "eve-agent-lab",
    title: "Eve Agent Lab",
    reason:
      "Agent-folder editing and the trace/step panels are served by a Vite dev plugin (/lab/api/*). Only the mock-model chat would survive static hosting.",
  },
  {
    group: "process",
    slug: "megamemory-graph-lab",
    title: "MegaMemory Graph Lab",
    reason:
      "Knowledge search, graph APIs, and the vendored explorer need Bun.serve with libsql SQLite and vendored ONNX embeddings (megamemory@1.6.2); a static page has no database or /api/* backend.",
  },
  {
    group: "process",
    slug: "psychoscript-lab",
    title: "Psychoscript Lab",
    reason:
      "The psychoscript VM runs in server/index.ts (Bun.serve) behind POST /api/run, /api/resume, and related routes; child resume uses Bun.spawn. The static build has no in-browser interpreter.",
  },
  {
    group: "process",
    slug: "img-auto-parallax-lab",
    title: "img-auto-parallax Lab",
    reason:
      "Bundled ONNX models fit Pages file limits, but the production build also emits onnxruntime-web asyncify WASM (~29 MiB), above Cloudflare Pages' 25 MiB per-file cap. Verified locally with bun run dev/preview; models load from node_modules, not a CDN.",
  },
  {
    group: "process",
    slug: "tui-terminal-lab",
    title: "tui Terminal Lab",
    reason: "needs Node >= 24 terminal runtime",
  },
  {
    group: "process",
    slug: "open-scenes-lab",
    title: "Open Scenes Lab",
    reason:
      "Runs the vendored Open Scenes director (server/director.mjs) with local scene bundles, SSE bootstrap, and signed blob routes; a static page cannot host the 3D runtime or /api/* backend.",
  },
  {
    group: "process",
    slug: "archify-map-lab",
    title: "Archify Map Lab",
    reason:
      "Live JSON editing runs vendored Archify v3.3.5 validate/render via Bun.serve (POST /api/validate-render and /api/architecture-delta); a static host has no diagram renderer or repair receipts.",
  },
  {
    group: "process",
    slug: "unslop-detector-lab",
    title: "unslop-anything Detector Lab",
    reason:
      "Runs the real unslop-anything detector (scanSource) via Bun.serve on loopback; the static bundle cannot load the Node detector module.",
  },
  {
    group: "process",
    slug: "tla-ts-lab",
    title: "TLA-ts Lab",
    reason:
      "TLA-ts compile() records a Node 26 host realm and cannot run in the browser or on Bun; verification is POST /api/verify via Bun.serve spawning a Node 26 worker.",
  },
  {
    group: "process",
    slug: "anagram-detector-lab",
    title: "Anagram Detector Lab",
    reason:
      "Runs the vendored MIT cal-data-audit/anagram Ettin 400M detector on Python 3.11+ / PyTorch CPU behind POST /api/analyze; first run downloads ~1.58 GB Hugging Face weights at runtime.",
  },
  {
    group: "excluded",
    slug: "agent-desktop-tree-lab",
    title: "Agent Desktop Tree Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "anatomy-machine-lab",
    title: "Anatomy Machine Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "asog-player-lab",
    title: "ASOG Player Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "astryx-agent-ui-lab",
    title: "Astryx Agent UI Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "benchup-board-lab",
    title: "BenchUp Board Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "bobine-media-lab",
    title: "Bobine Media Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "motion-previs-stage-lab",
    title: "ComfyUI Motion Previs Studio",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "cve-triage",
    title: "CVE Triage Desk",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "diagram-design-lab",
    title: "diagram-design Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "bottle-studio-lab",
    title: "Bottle Studio Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "glass-logo-reveal",
    title: "Glass Logo Reveal",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "glorpies-agent-roster",
    title: "Glorpies Agent Roster",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "kitesurf-cdp-lab",
    title: "Kitesurf CDP Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "mirage-terminal-lab",
    title: "Mirage Terminal Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "opencrawl-board-lab",
    title: "OpenCrawl Board Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "openvector-trace-lab",
    title: "OpenVector Trace Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "panelo-agent-dashboard",
    title: "vite-scaffold",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "pele-diagram-race",
    title: "Pele Diagram Race",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "threert-scene-lab",
    title: "ThreeRT Scene Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "screenshot-to-tokens-lab",
    title: "Screenshot to Tokens Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "recreate-aaa-replay-lab",
    title: "Recreate-AAA Replay Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "vybbench-lab",
    title: "VybBench Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "spark-radix-explorer",
    title: "Spark Radix Explorer",
    reason: "Removed from Pages deployment by maintainer.",
  },
  {
    group: "excluded",
    slug: "reverb-voice-lab",
    title: "Reverb Voice Lab",
    reason: "Removed from Pages deployment by maintainer.",
  },
]

// Static apps that deploy with the rest but were not visually verified on software GPU.
const UNVERIFIED = [
  {
    slug: "swash-beach-lab",
    title: "Swash Beach Lab",
    reason:
      "Not visually verified on software GPU: headless Chromium Dawn on our Linux build/capture environment falls back to SwiftShader (maxSampledTexturesPerShaderStage = 16), while Swash needs 17-20 sampled fragment textures. The app is static and deploys with the rest.",
  },
  {
    slug: "mote-planet-lab",
    title: "Mote Planet Lab",
    reason:
      "Not visually verified on software GPU: headless Chrome SwiftShader WebGPU on our Linux build/capture environment lacks the desktop WebGPU features mote requires (64-bit atomics via atomic-vec2u-min-max, and texture-formats-tier1). The app is static and deploys with the rest.",
  },
  {
    slug: "shaders-layer-lab",
    title: "Shaders Layer Lab",
    reason:
      "Marked UNVERIFIED (maintainer-approved): not signed off on software-GPU visual capture in the cloud build environment. The app is static and deploys with the rest.",
  },
  {
    slug: "pascal-building-lab",
    title: "Pascal Building Lab",
    reason:
      "Marked UNVERIFIED (maintainer-approved): not signed off on software-GPU visual capture in the cloud build environment. The app is static and deploys with the rest.",
  },
  {
    slug: "sharingan-hero-gallery",
    title: "Sharingan Hero Gallery",
    reason:
      "Marked UNVERIFIED (maintainer-approved): not signed off on software-GPU visual capture in the cloud build environment. The app is static and deploys with the rest.",
  },
  {
    slug: "stained-glass-vfx-lab",
    title: "Stained Glass VFX Lab",
    reason:
      "Marked UNVERIFIED (maintainer-approved): not signed off on software-GPU visual capture in the cloud build environment. The app is static and deploys with the rest.",
  },
]

const neverdeployedSlugs = new Set(NEVERDEPLOYED.map((item) => item.slug))
const unverifiedSlugs = new Set(UNVERIFIED.map((item) => item.slug))
const siteDir = process.argv[2]
// --pending-slugs is kept as a backwards-compatible alias for --neverdeployed-slugs.
if (siteDir === "--neverdeployed-slugs" || siteDir === "--pending-slugs") {
  console.log([...neverdeployedSlugs].join("\n"))
  process.exit(0)
}
if (!siteDir) {
  console.error("usage: node scripts/make-index.mjs <site-dir> [status.tsv] | --neverdeployed-slugs")
  process.exit(1)
}

function prettify(slug) {
  const acronyms = new Map([
    ["asog", "ASOG"],
    ["cve", "CVE"],
    ["ui", "UI"],
    ["sdk", "SDK"],
    ["cdp", "CDP"],
    ["rt", "RT"],
    ["api", "API"],
    ["devl", "devl.dev"],
  ])
  const named = new Map([
    ["soundcn-board", "soundcn Board"],
    ["vybbench-lab", "VybBench Lab"],
    ["threert-scene-lab", "ThreeRT Scene Lab"],
    ["audiocn-mixer", "Audio Mixer Board"],
    ["drawio-board", "Diagram Desk"],
    ["leather-wallet-playground", "Wallet Playground"],
    ["pixelfx-forge", "PixelFX Forge"],
  ])
  if (named.has(slug)) return named.get(slug)
  return slug
    .split("-")
    .map((word) => acronyms.get(word) ?? word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

function titleFor(slug) {
  const file = join(siteDir, "apps", slug, "index.html")
  if (!existsSync(file)) return prettify(slug)
  const match = readFileSync(file, "utf8").match(/<title>([^<]*)</)
  const raw = match?.[1]?.replace(/\s*·.*$/, "").trim()
  if (!raw) return prettify(slug)
  // A title that is just the slug in lower case adds nothing over prettifying it.
  if (raw.toLowerCase() === slug.toLowerCase()) return prettify(slug)
  if (raw === raw.toLowerCase() && raw.includes("-")) return prettify(slug)
  return raw
}

function stubCatalog() {
  const FALLBACK_CATEGORY = "Playgrounds"
  return {
    CATEGORY_ORDER: [FALLBACK_CATEGORY],
    FALLBACK_CATEGORY,
    catalogFor: () => ({
      category: FALLBACK_CATEGORY,
      description: "Open this browser playground and explore what it does in the live build.",
    }),
    categoryAnchorId: (category) =>
      `cat-${String(category)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")}`,
  }
}

async function loadCatalog() {
  try {
    return await import("./catalog.mjs")
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "ERR_MODULE_NOT_FOUND") {
      return stubCatalog()
    }
    throw err
  }
}

const { CATEGORY_ORDER, FALLBACK_CATEGORY, catalogFor, categoryAnchorId } = await loadCatalog()

const appsDir = join(siteDir, "apps")
const built = existsSync(appsDir)
  ? readdirSync(appsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(appsDir, entry.name, "index.html")))
      .map((entry) => entry.name)
      .filter((slug) => !neverdeployedSlugs.has(slug))
      .map((slug) => ({ slug, title: titleFor(slug) }))
      .sort((a, b) => a.title.localeCompare(b.title))
  : []

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

const groupNeverDeployed = (kind) =>
  NEVERDEPLOYED.filter((item) => item.group === kind)
    .map(
      (item) =>
        `    <dt><code>${escapeHtml(item.slug)}</code></dt>\n    <dd>${escapeHtml(item.reason)}</dd>`,
    )
    .join("\n")

const published = built.length

const byCategory = Object.create(null)
for (const category of CATEGORY_ORDER) byCategory[category] = []
byCategory[FALLBACK_CATEGORY] = []

for (const app of built) {
  const { category } = catalogFor(app.slug)
  const bucket = byCategory[category] ?? byCategory[FALLBACK_CATEGORY]
  bucket.push(app)
}

for (const category of Object.keys(byCategory)) {
  byCategory[category].sort((a, b) => a.title.localeCompare(b.title))
}

function renderCard(app) {
  const { description } = catalogFor(app.slug)
  const searchBlob = `${app.slug} ${app.title} ${description}`.toLowerCase()
  const verified = unverifiedSlugs.has(app.slug)
    ? `<div class="card-badges"><span class="unverified">Unverified</span><span class="unverified-note">Not visually verified on software GPU.</span></div>`
    : ""
  return `        <article class="card" data-app-card data-search="${escapeHtml(searchBlob)}">
          <a class="card-link" href="/apps/${escapeHtml(app.slug)}/">
            <h3 class="card-title">${escapeHtml(app.title)}</h3>
            <p class="card-desc">${escapeHtml(description)}</p>
            <span class="card-slug">${escapeHtml(app.slug)}</span>
          </a>
          ${verified}
        </article>`
}

const categoryNav = CATEGORY_ORDER.filter((category) => byCategory[category].length > 0)
  .map(
    (category) =>
      `<a class="jump-link" data-jump-link href="#${categoryAnchorId(category)}">${escapeHtml(category)}</a>`,
  )
  .join("\n")

let fallbackSection = ""
const showFallbackSection =
  byCategory[FALLBACK_CATEGORY].length > 0 && !CATEGORY_ORDER.includes(FALLBACK_CATEGORY)
if (showFallbackSection) {
  const id = categoryAnchorId(FALLBACK_CATEGORY)
  fallbackSection = `
    <section class="category-block" data-category-section id="${id}">
      <div class="category-head">
        <h2 class="category-title">${escapeHtml(FALLBACK_CATEGORY)}</h2>
        <span class="category-count" data-category-count>${byCategory[FALLBACK_CATEGORY].length}</span>
      </div>
      <div class="card-grid">
${byCategory[FALLBACK_CATEGORY].map((app) => renderCard(app)).join("\n")}
      </div>
    </section>`
}

const liveSections = CATEGORY_ORDER.filter((category) => byCategory[category].length > 0)
  .map((category) => {
    const id = categoryAnchorId(category)
    const cards = byCategory[category].map((app) => renderCard(app)).join("\n")
    return `
    <section class="category-block" data-category-section id="${id}">
      <div class="category-head">
        <h2 class="category-title">${escapeHtml(category)}</h2>
        <span class="category-count" data-category-count>${byCategory[category].length}</span>
      </div>
      <div class="card-grid">
${cards}
      </div>
    </section>`
  })
  .join("\n")

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cool Tech Playgrounds</title>
<style>
:root{
  color-scheme:dark;
  --bg:#0c0d0f;
  --bg-elev:#12141a;
  --ink:#f2ebe3;
  --muted:#a39e96;
  --line:rgba(242,235,227,.12);
  --accent:#c9a227;
  --accent-dim:rgba(201,162,39,.35);
  --radius:12px;
  --font-sans:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  --font-display:ui-serif,"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
  --font-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;
}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:5.5rem}
body{
  margin:0;
  min-height:100vh;
  font-family:var(--font-sans);
  font-size:16px;
  line-height:1.55;
  color:var(--ink);
  background:
    radial-gradient(1200px 700px at 12% -10%,rgba(201,162,39,.08),transparent 55%),
    radial-gradient(900px 520px at 88% 0%,rgba(242,235,227,.04),transparent 50%),
    radial-gradient(ellipse at center,rgba(0,0,0,0) 40%,rgba(0,0,0,.55) 100%),
    var(--bg);
}
.wrap{max-width:1180px;margin:0 auto;padding:0 24px 80px}
.site-head{padding:56px 0 32px;border-bottom:1px solid var(--line)}
.site-kicker{font:600 11px/1 var(--font-mono);letter-spacing:.14em;text-transform:uppercase;color:var(--accent);margin:0 0 12px}
.site-title{font-family:var(--font-display);font-weight:500;font-size:clamp(2rem,4vw,3rem);letter-spacing:-.02em;margin:0 0 14px}
.site-lead{max-width:52ch;margin:0;color:var(--muted);font-size:1.05rem}
.site-stats{margin-top:18px;font-family:var(--font-mono);font-size:13px;color:var(--muted)}
.site-stats strong{color:var(--ink);font-weight:600}
.toolbar{
  position:sticky;
  top:0;
  z-index:20;
  display:flex;
  flex-wrap:wrap;
  gap:12px 16px;
  align-items:center;
  padding:14px 0;
  margin:0 0 8px;
  background:linear-gradient(to bottom,rgba(12,13,15,.94) 70%,rgba(12,13,15,0));
  backdrop-filter:saturate(1.2) blur(8px);
  border-bottom:1px solid var(--line);
}
.search-wrap{flex:1 1 220px;min-width:0}
.search{
  width:100%;
  padding:10px 14px;
  border-radius:999px;
  border:1px solid var(--line);
  background:var(--bg-elev);
  color:var(--ink);
  font:inherit;
  outline:none;
}
.search:focus{border-color:var(--accent-dim);box-shadow:0 0 0 1px var(--accent-dim)}
.search::placeholder{color:var(--muted)}
.jump-nav{display:flex;flex-wrap:wrap;gap:8px}
.jump-link{
  font-size:12px;
  font-family:var(--font-mono);
  color:var(--muted);
  text-decoration:none;
  padding:6px 10px;
  border-radius:999px;
  border:1px solid transparent;
}
.jump-link:hover{color:var(--ink);border-color:var(--line)}
.jump-link[hidden]{display:none}
.filter-note{font-family:var(--font-mono);font-size:12px;color:var(--muted);white-space:nowrap}
.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.category-block{padding:36px 0 12px;border-top:1px solid var(--line);scroll-margin-top:5.5rem}
.category-block[hidden]{display:none}
.category-head{display:flex;align-items:baseline;gap:12px;margin-bottom:20px}
.category-title{font-family:var(--font-display);font-size:1.35rem;font-weight:500;margin:0;letter-spacing:-.01em}
.category-count{font-family:var(--font-mono);font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:2px 8px}
.card-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.card{
  border:1px solid var(--line);
  border-radius:var(--radius);
  background:linear-gradient(165deg,rgba(242,235,227,.03),rgba(242,235,227,.01));
  transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease;
}
.card[hidden]{display:none}
.card:hover{transform:translateY(-2px);border-color:var(--accent-dim);box-shadow:0 10px 28px rgba(0,0,0,.35)}
.card-link{display:block;padding:18px 18px 14px;color:inherit;text-decoration:none}
.card-title{margin:0 0 8px;font-size:1rem;font-weight:600;line-height:1.35}
.card-desc{margin:0 0 12px;font-size:.92rem;color:var(--muted);line-height:1.45}
.card-slug{display:inline-block;font-family:var(--font-mono);font-size:11px;color:rgba(242,235,227,.55);letter-spacing:.02em}
.card-badges{display:flex;flex-wrap:wrap;gap:6px 8px;padding:0 18px 14px;align-items:center}
.unverified{font-size:11px;font-family:var(--font-mono);color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:2px 8px}
.unverified-note{font-size:12px;color:var(--muted)}
.never-deployed{margin-top:64px;padding-top:32px;border-top:1px solid var(--line);scroll-margin-top:5.5rem}
.never-deployed h2{font-family:var(--font-display);font-size:1.5rem;font-weight:500;margin:0 0 12px}
.never-deployed h3{font-size:1rem;font-weight:600;margin:28px 0 12px;color:var(--ink)}
.never-deployed p,.never-deployed dd{color:var(--muted);margin:0 0 12px;max-width:72ch}
.never-deployed dt{font-weight:600;margin-top:16px;font-family:var(--font-mono);font-size:13px}
.never-deployed code{font-family:var(--font-mono);font-size:12px;color:var(--ink);overflow-wrap:anywhere}
.never-deployed strong{color:var(--ink)}
@media(max-width:960px){.card-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){
  .wrap{padding:0 16px 64px}
  .site-head{padding:40px 0 24px}
  .card-grid{grid-template-columns:1fr}
  .jump-nav{width:100%}
}
</style>
</head>
<body>
<div class="wrap">
  <header class="site-head">
    <p class="site-kicker">Cool Tech</p>
    <h1 class="site-title">Playgrounds</h1>
    <p class="site-lead">${published} browser demos grouped by theme. Public feeds, embedded editors, and graphics APIs only: no paid backend or model on this site.</p>
    <p class="site-stats"><strong id="visible-count">${published}</strong> of ${published} visible</p>
  </header>
  <div class="toolbar">
    <label class="search-wrap">
      <span class="visually-hidden">Filter playgrounds</span>
      <input class="search" id="search" type="search" placeholder="Filter by name, slug, or topic" autocomplete="off" spellcheck="false">
    </label>
    <nav class="jump-nav" aria-label="Categories">
${categoryNav}
    </nav>
    <span class="filter-note" id="filter-hint"></span>
  </div>
  <main id="live">
${liveSections}
${fallbackSection}
  </main>
  <section class="never-deployed" id="never-deployed" aria-labelledby="never-deployed-heading">
    <h2 id="never-deployed-heading">Never deployed</h2>
    <p>All ${published} playgrounds above are live. The ${NEVERDEPLOYED.length} apps below are excluded from this deployment: some need a backend, a local runtime, or a paid Workers plan rather than a static page; some cannot be published within Pages file limits; and some were removed from deployment by the maintainer. Listing them here does not enable them or any paid services.</p>
    <h3>Can become static with a Workers function</h3>
    <dl>
${groupNeverDeployed("workers")}
    </dl>
    <h3>Needs a real process at runtime</h3>
    <dl>
${groupNeverDeployed("process")}
    </dl>
    <p><strong>Paying for standard Workers alone will not make these apps work unchanged.</strong> They need a compatible execution service, potentially paid; container compatibility has not been established. No paid backend has been activated for this site.</p>
    <h3>Excluded from deployment by maintainer</h3>
    <dl>
${groupNeverDeployed("excluded")}
    </dl>
  </section>
</div>
<script>
(function () {
  var search = document.getElementById("search");
  var visibleCount = document.getElementById("visible-count");
  var filterHint = document.getElementById("filter-hint");
  var cards = document.querySelectorAll("[data-app-card]");
  var sections = document.querySelectorAll("[data-category-section]");
  var jumpLinks = document.querySelectorAll("[data-jump-link]");
  function applyFilter() {
    var raw = search.value || "";
    var q = raw.toLowerCase();
    var visible = 0;
    var i;
  for (i = 0; i < cards.length; i++) {
      var card = cards[i];
      var hay = card.getAttribute("data-search") || "";
      var show = q === "" || hay.indexOf(q) !== -1;
      card.hidden = !show;
      if (show) visible += 1;
    }
    for (i = 0; i < sections.length; i++) {
      var section = sections[i];
      var inner = section.querySelectorAll("[data-app-card]");
      var any = false;
      var j;
      for (j = 0; j < inner.length; j++) {
        if (!inner[j].hidden) {
          any = true;
          break;
        }
      }
      section.hidden = !any;
      var countEl = section.querySelector("[data-category-count]");
      if (countEl) {
        var shown = 0;
        for (j = 0; j < inner.length; j++) {
          if (!inner[j].hidden) shown += 1;
        }
        countEl.textContent = String(shown);
      }
    }
    for (i = 0; i < jumpLinks.length; i++) {
      var link = jumpLinks[i];
      var targetId = "";
      if (link.getAttribute) {
        var href = link.getAttribute("href") || "";
        if (href.charAt(0) === "#") targetId = href.slice(1);
      }
      var target = targetId ? document.getElementById(targetId) : null;
      link.hidden = Boolean(target && target.hidden);
    }
    if (visibleCount) visibleCount.textContent = String(visible);
    if (filterHint) {
      filterHint.textContent = q === "" ? "" : "Filtering";
    }
  }
  if (search) {
    search.addEventListener("input", applyFilter);
    applyFilter();
  }
})();
</script>
</body>
</html>
`

writeFileSync(join(siteDir, "index.html"), html)
console.log(`index.html: ${published} live, ${NEVERDEPLOYED.length} never deployed`)
