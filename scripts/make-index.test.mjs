import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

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
]

// Static apps that deploy with the rest but were not visually verified on software GPU.
const UNVERIFIED_SLUGS = [
  "swash-beach-lab",
  "mote-planet-lab",
  "shaders-layer-lab",
  "pascal-building-lab",
  "sharingan-hero-gallery",
  "stained-glass-vfx-lab",
]

function run(args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" })
}

function writeApp(siteDir, slug, titleTag) {
  const dir = path.join(siteDir, "apps", slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, "index.html"), `<!doctype html><title>${titleTag}</title>`)
}

test("missing site dir argument exits with usage", () => {
  const result = run([])
  assert.equal(result.status, 1)
  assert.match(result.stderr, /usage: node scripts\/make-index\.mjs <site-dir>/)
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
    assert.match(result.stdout, /index\.html: 13 live, 44 never deployed/)

    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    const unverified =
      ' <span class="unverified">Unverified</span> <span class="unverified-note">Not visually verified on software GPU.</span>'
    const liveHrefs = [
      '/apps/blank-title/">Blank Title',
      '/apps/ding-toast-lab/">Ding Toast Lab',
      '/apps/rich-title/">Hi',
      '/apps/koipond-lab/">Koipond Lab',
      '/apps/lower-case-lab/">Lower Case Lab',
      `/apps/mote-planet-lab/">Mote Planet Lab</a>${unverified}`,
      `/apps/pascal-building-lab/">Pascal Building Lab</a>${unverified}`,
      `/apps/shaders-layer-lab/">Shaders Layer Lab</a>${unverified}`,
      `/apps/sharingan-hero-gallery/">Sharingan Hero Gallery</a>${unverified}`,
      '/apps/soundcn-board/">soundcn Board',
      `/apps/stained-glass-vfx-lab/">Stained Glass VFX Lab</a>${unverified}`,
      `/apps/swash-beach-lab/">Swash Beach Lab</a>${unverified}`,
      '/apps/zen-sand-garden/">Zen Sand Garden',
    ]
    let previous = -1
    for (const href of liveHrefs) {
      const at = html.indexOf(href)
      assert.ok(at > previous, href)
      previous = at
    }
    assert.equal(html.includes('href="/apps/asog-player-lab/'), false)
    assert.equal(html.includes('href="/apps/cve-triage/'), false)
    assert.equal(html.includes('href="/apps/megamemory-graph-lab/'), false)
    assert.equal(html.includes('href="/apps/psychoscript-lab/'), false)
    assert.equal(html.includes('href="/apps/notes-only/'), false)
    assert.match(html, /<code>asog-player-lab<\/code>/)
    assert.match(html, /<code>cve-triage<\/code>/)
    assert.match(html, /13 browser-based demos/)
    assert.match(html, /<h2 id="never-deployed-heading">Never deployed<\/h2>/)
    assert.match(html, /The 44 apps below/)
    assert.equal(html.includes("Not yet deployed"), false)
    assert.match(html, /vendored ONNX embeddings/)
    assert.match(html, /no in-browser interpreter/)
    assert.match(html, /Removed from Pages deployment by maintainer\./)

    assert.equal((html.match(/<span class="unverified">Unverified<\/span>/g) ?? []).length, 6)
    assert.equal((html.match(/Not visually verified on software GPU\./g) ?? []).length, 6)
    assert.match(html, /<a href="\/apps\/zen-sand-garden\/">Zen Sand Garden<\/a><\/li>/)

    const positions = NEVERDEPLOYED_SLUGS.map((slug) => html.indexOf(`<code>${slug}</code>`))
    for (const at of positions) assert.ok(at > 0)
    for (let i = 1; i < positions.length; i += 1) {
      assert.ok(positions[i] > positions[i - 1], NEVERDEPLOYED_SLUGS[i])
    }
    for (const slug of UNVERIFIED_SLUGS) assert.equal(html.includes(`<code>${slug}</code>`), false, slug)
    const workersAt = html.indexOf("Can become static with a Workers function")
    const processAt = html.indexOf("Needs a real process at runtime")
    const excludedAt = html.indexOf("Excluded from deployment by maintainer")
    assert.ok(workersAt > 0 && workersAt < positions[0])
    assert.ok(processAt > positions[2] && processAt < positions[3])
    assert.ok(excludedAt > positions[19] && excludedAt < positions[20])
    assert.equal((html.match(/<code>/g) ?? []).length, 44)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})

test("a site with no apps still lists every never-deployed lab", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-empty-"))
  try {
    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 0 live, 44 never deployed/)
    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    assert.match(html, /0 browser-based demos/)
    assert.equal(html.includes("<li>"), false)
    assert.match(html, /<code>megamemory-graph-lab<\/code>/)
    assert.match(html, /<code>psychoscript-lab<\/code>/)
    assert.match(html, /<code>reverb-voice-lab<\/code>/)
    assert.match(html, /Excluded from deployment by maintainer/)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})