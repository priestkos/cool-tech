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

const appsDir = join(siteDir, "apps")
const built = existsSync(appsDir)
  ? readdirSync(appsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(join(appsDir, entry.name, "index.html")))
      .map((entry) => entry.name)
      .filter((slug) => !neverdeployedSlugs.has(slug))
      .map((slug) => ({ slug, title: titleFor(slug) }))
      .sort((a, b) => a.title.localeCompare(b.title))
  : []

const unverifiedNote =
  ' <span class="unverified">Unverified</span> <span class="unverified-note">Not visually verified on software GPU.</span>'
const list = built
  .map(
    (app) =>
      `<li><a href="/apps/${app.slug}/">${app.title}</a>${unverifiedSlugs.has(app.slug) ? unverifiedNote : ""}</li>`,
  )
  .join("\n")

const group = (kind) =>
  NEVERDEPLOYED.filter((item) => item.group === kind)
    .map((item) => `    <dt><code>${item.slug}</code></dt>\n    <dd>${item.reason}</dd>`)
    .join("\n")

const published = built.length
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cool Tech Playgrounds</title>
<style>
body{font:16px system-ui;max-width:900px;padding:32px 24px;margin:auto;line-height:1.65}
section{margin-top:48px;padding-top:20px;border-top:1px solid #d1d5db}
dt{font-weight:600;margin-top:16px}
dd{margin:4px 0 12px}
code{overflow-wrap:anywhere}
ul{columns:2;column-gap:32px;padding-left:20px}
li{break-inside:avoid;margin:10px 0}
a{color:#165ccc}
.unverified{font-size:12px;color:#6b7280;border:1px solid #d1d5db;border-radius:999px;padding:1px 7px;margin-left:4px;white-space:nowrap}
.unverified-note{font-size:13px;color:#6b7280}
@media(max-width:600px){ul{columns:1}}
</style>
</head>
<body>
<h1>Cool Tech Playgrounds</h1>
<p>${published} browser-based demos. Some use public feeds, embedded editors or browser graphics APIs; no paid backend or model is enabled here.</p>
<ul>
${list}
</ul>
<section id="never-deployed" aria-labelledby="never-deployed-heading">
  <h2 id="never-deployed-heading">Never deployed</h2>
  <p>All ${published} playgrounds above are live. The ${NEVERDEPLOYED.length} apps below are excluded from this deployment: some need a backend, a local runtime, or a paid Workers plan rather than a static page; some cannot be published within Pages file limits; and some were removed from deployment by the maintainer. Listing them here does not enable them or any paid services.</p>
  <h3>Can become static with a Workers function</h3>
  <dl>
${group("workers")}
  </dl>
  <h3>Needs a real process at runtime</h3>
  <dl>
${group("process")}
  </dl>
  <p><strong>Paying for standard Workers alone will not make these apps work unchanged.</strong> They need a compatible execution service, potentially paid; container compatibility has not been established. No paid backend has been activated for this site.</p>
  <h3>Excluded from deployment by maintainer</h3>
  <dl>
${group("excluded")}
  </dl>
</section>
</body>
</html>
`

writeFileSync(join(siteDir, "index.html"), html)
console.log(`index.html: ${published} live, ${NEVERDEPLOYED.length} never deployed`)
