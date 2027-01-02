import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { APP_CATALOG, CATEGORY_ORDER } from "./catalog.mjs"

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const script = path.join(repoRoot, "scripts/make-index.mjs")

const NEVERDEPLOYED_SLUGS = [
  "openui-agent-ui",
  "copilotkit-genui-catalog",
  "web-fetch-lab",
  "bun-fmt-playground",
  "hyperframes-studio-lite",
  "open-code-review-playground",
  "sandbox-runtime-playground",
  "hyper-elements-studio",
  "screen-relay-console",
  "sprite-stack-studio",
  "eve-agent-lab",
  "megamemory-graph-lab",
  "psychoscript-lab",
  "img-auto-parallax-lab",
  "tui-terminal-lab",
  "open-scenes-lab",
  "archify-map-lab",
  "unslop-detector-lab",
  "tla-ts-lab",
  "anagram-detector-lab",
  "agent-desktop-tree-lab",
  "anatomy-machine-lab",
  "asog-player-lab",
  "astryx-agent-ui-lab",
  "benchup-board-lab",
  "bobine-media-lab",
  "motion-previs-stage-lab",
  "cve-triage",
  "diagram-design-lab",
  "bottle-studio-lab",
  "glass-logo-reveal",
  "glorpies-agent-roster",
  "kitesurf-cdp-lab",
  "kvt-terminal-lab",
  "mirage-terminal-lab",
  "opencrawl-board-lab",
  "openvector-trace-lab",
  "panelo-agent-dashboard",
  "pele-diagram-race",
  "threert-scene-lab",
  "screenshot-to-tokens-lab",
  "recreate-aaa-replay-lab",
  "vybbench-lab",
  "spark-radix-explorer",
  "reverb-voice-lab",
  "polyfork-kit-lab",
  "svedit-canvas-lab",
  "signudoc-seal-lab",
  "unkernel-shell-lab",
  "security-audit-explorer",
]

const UNVERIFIED_SLUGS = ["living-materials-lab"]

function run(args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" })
}

function writeApp(siteDir, slug, titleTag) {
  const dir = path.join(siteDir, "apps", slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, "index.html"), `<!doctype html><title>${titleTag}</title>`)
}

function expectedLiveSlugs() {
  const appsDir = path.join(repoRoot, "apps")
  const never = new Set(NEVERDEPLOYED_SLUGS)
  return readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((slug) => !never.has(slug))
    .sort()
}

test("catalog lists every live deployed app with category and description", () => {
  const live = expectedLiveSlugs()
  assert.equal(live.length, 83, "expected 83 live apps in apps/")
  const catalogSlugs = Object.keys(APP_CATALOG).sort()
  assert.deepEqual(catalogSlugs, live)
  for (const slug of live) {
    const entry = APP_CATALOG[slug]
    assert.ok(entry.category, slug)
    assert.ok(CATEGORY_ORDER.includes(entry.category), `${slug} category`)
    assert.ok(entry.description.length >= 20, slug)
    assert.equal(entry.description.includes("—"), false, `${slug} em dash`)
  }
})

test("missing site dir argument exits with usage", () => {
  const result = run([])
  assert.equal(result.status, 1)
  assert.match(result.stderr, /usage: node scripts\/make-index\.mjs <site-dir>/)
})

test("make-index.mjs still declares UNVERIFIED for software-GPU badges", () => {
  const source = readFileSync(script, "utf8")
  assert.match(source, /const UNVERIFIED = \[\s*\{/)
  assert.match(source, /slug: "living-materials-lab"/)
  assert.match(source, /unverifiedSlugs\.has\(app\.slug\)/)
  assert.match(source, /<span class="unverified">Unverified<\/span>/)
})

test("--neverdeployed-slugs lists only never-deployed apps, and --pending-slugs is an alias", () => {
  const current = run(["--neverdeployed-slugs"])
  const legacy = run(["--pending-slugs"])
  assert.equal(current.status, 0, current.stderr)
  assert.equal(legacy.status, 0, legacy.stderr)
  const slugs = current.stdout.trim().split("\n")
  assert.deepEqual(slugs, NEVERDEPLOYED_SLUGS)
  assert.equal(legacy.stdout, current.stdout)
  for (const slug of UNVERIFIED_SLUGS) assert.equal(slugs.includes(slug), false, slug)
})

test("never-deployed labs stay off the live list and unverified labs stay on it", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-"))
  try {
    writeApp(siteDir, "zen-sand-garden", "Zen Sand Garden · a demo")
    writeApp(siteDir, "koipond-lab", "Koipond Lab")
    writeApp(siteDir, "lower-case-lab", "lower-case-lab")
    writeApp(siteDir, "blank-title", "   ")
    writeApp(siteDir, "soundcn-board", "soundcn-board")
    writeApp(siteDir, "ding-toast-lab", "Ding Toast Lab")
    writeApp(siteDir, "rich-title", "Hi <b>there</b>")
    writeApp(siteDir, "megamemory-graph-lab", "MegaMemory Graph Lab")
    writeApp(siteDir, "psychoscript-lab", "Psychoscript Lab")
    writeApp(siteDir, "swash-beach-lab", "Swash Beach Lab")
    writeApp(siteDir, "mote-planet-lab", "Mote Planet Lab")
    writeApp(siteDir, "shaders-layer-lab", "Shaders Layer Lab")
    writeApp(siteDir, "pascal-building-lab", "Pascal Building Lab")
    writeApp(siteDir, "sharingan-hero-gallery", "Sharingan Hero Gallery")
    writeApp(siteDir, "stained-glass-vfx-lab", "Stained Glass VFX Lab")
    mkdirSync(path.join(siteDir, "apps", "notes-only"), { recursive: true })
    writeFileSync(path.join(siteDir, "apps", "notes-only", "readme.txt"), "no index")

    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 13 live, 50 never deployed/)

    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    assert.match(html, /13 browser demos/)
    assert.match(html, /data-app-card/)
    assert.match(html, /id="search"/)
    assert.match(html, /<h2 id="never-deployed-heading">Never deployed<\/h2>/)
    assert.match(html, /The 50 apps below/)
    assert.equal(html.includes("Not yet deployed"), false)
    assert.match(html, /vendored ONNX embeddings/)
    assert.match(html, /no in-browser interpreter/)
    assert.match(html, /Removed from Pages deployment by maintainer\./)

    assert.equal(html.includes('href="/apps/megamemory-graph-lab/'), false)
    assert.equal(html.includes('href="/apps/psychoscript-lab/'), false)
    assert.equal(html.includes('href="/apps/notes-only/'), false)
    assert.equal(html.includes('href="/apps/asog-player-lab/'), false)

    assert.match(html, /href="\/apps\/zen-sand-garden\/"/)
    assert.match(html, />Zen Sand Garden<\/h3>/)
    assert.match(html, /href="\/apps\/ding-toast-lab\/"/)
    assert.match(html, /card-slug">lower-case-lab</)

    assert.equal((html.match(/<span class="unverified">Unverified<\/span>/g) ?? []).length, 0)
    assert.equal((html.match(/Not visually verified on software GPU\./g) ?? []).length, 0)

    for (const slug of UNVERIFIED_SLUGS) assert.equal(html.includes(`<code>${slug}</code>`), false, slug)

    const positions = NEVERDEPLOYED_SLUGS.map((slug) => html.indexOf(`<code>${slug}</code>`))
    for (const at of positions) assert.ok(at > 0)
    for (let i = 1; i < positions.length; i += 1) {
      assert.ok(positions[i] > positions[i - 1], NEVERDEPLOYED_SLUGS[i])
    }
    const workersAt = html.indexOf("Can become static with a Workers function")
    const processAt = html.indexOf("Needs a real process at runtime")
    const excludedAt = html.indexOf("Excluded from deployment by maintainer")
    assert.ok(workersAt > 0 && workersAt < positions[0])
    assert.ok(processAt > positions[2] && processAt < positions[3])
    assert.ok(excludedAt > positions[19] && excludedAt < positions[20])
    assert.equal((html.match(/<code>/g) ?? []).length, 50)

    assert.equal(html.includes("innerHTML"), false)
    assert.equal(html.includes("RegExp"), false)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})

test("a site with no apps still lists every never-deployed lab", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-empty-"))
  try {
    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 0 live, 50 never deployed/)
    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    assert.match(html, /0 browser demos/)
    assert.equal(html.includes('class="card" data-app-card'), false)
    assert.match(html, /<code>megamemory-graph-lab<\/code>/)
    assert.match(html, /<code>psychoscript-lab<\/code>/)
    assert.match(html, /<code>reverb-voice-lab<\/code>/)
    assert.match(html, /Excluded from deployment by maintainer/)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})

test("full repo mirror build includes catalog copy for every built live slug", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-full-"))
  try {
    const never = new Set(NEVERDEPLOYED_SLUGS)
    for (const slug of expectedLiveSlugs()) {
      const src = path.join(repoRoot, "apps", slug, "index.html")
      const title = existsSync(src)
        ? readFileSync(src, "utf8").match(/<title>([^<]*)</)?.[1] ?? slug
        : slug
      writeApp(siteDir, slug, title)
    }

    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 83 live/)

    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    for (const slug of Object.keys(APP_CATALOG)) {
      const desc = APP_CATALOG[slug].description
      assert.match(html, new RegExp(escapeRegExp(desc.slice(0, 40))), slug)
    }
    assert.equal(
      (html.match(/<span class="unverified">Unverified<\/span>/g) ?? []).length,
      UNVERIFIED_SLUGS.length,
    )
    for (const slug of UNVERIFIED_SLUGS) {
      assert.match(html, new RegExp(`href="/apps/${slug}/"`))
      assert.match(html, new RegExp(`<span class="unverified">Unverified</span>`))
    }
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

test("fixture build without catalog.mjs does not duplicate cards", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-stub-catalog-"))
  const onlyScript = mkdtempSync(path.join(tmpdir(), "make-index-script-only-"))
  try {
    const isolatedScript = path.join(onlyScript, "make-index.mjs")
    writeFileSync(isolatedScript, readFileSync(script))
    writeApp(siteDir, "zen-sand-garden", "Zen Sand Garden")
    writeApp(siteDir, "koipond-lab", "Koipond Lab")
    const result = spawnSync(process.execPath, [isolatedScript, siteDir], {
      encoding: "utf8",
      cwd: onlyScript,
    })
    assert.equal(result.status, 0, result.stderr)
    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    assert.equal((html.match(/<article class="card" data-app-card/g) ?? []).length, 2)
    assert.equal((html.match(/id="cat-playgrounds"/g) ?? []).length, 1)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
    rmSync(onlyScript, { recursive: true, force: true })
  }
})