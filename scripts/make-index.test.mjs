import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const script = path.join(repoRoot, "scripts/make-index.mjs")

const PENDING_SLUGS = [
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
  "swash-beach-lab",
  "mote-planet-lab",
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

test("pending process labs stay off the live list", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-"))
  try {
    writeApp(siteDir, "zen-sand-garden", "Zen Sand Garden · a demo")
    writeApp(siteDir, "asog-player-lab", "asog-player-lab")
    writeApp(siteDir, "lower-case-lab", "lower-case-lab")
    writeApp(siteDir, "blank-title", "   ")
    writeApp(siteDir, "soundcn-board", "soundcn-board")
    writeApp(siteDir, "cve-triage", "CVE Triage Lab")
    writeApp(siteDir, "rich-title", "Hi <b>there</b>")
    writeApp(siteDir, "megamemory-graph-lab", "MegaMemory Graph Lab")
    writeApp(siteDir, "psychoscript-lab", "Psychoscript Lab")
    mkdirSync(path.join(siteDir, "apps", "notes-only"), { recursive: true })
    writeFileSync(path.join(siteDir, "apps", "notes-only", "readme.txt"), "no index")

    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 7 live, 22 pending/)

    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    const liveHrefs = [
      '/apps/asog-player-lab/">ASOG Player Lab',
      '/apps/blank-title/">Blank Title',
      '/apps/cve-triage/">CVE Triage Lab',
      '/apps/rich-title/">Hi',
      '/apps/lower-case-lab/">Lower Case Lab',
      '/apps/soundcn-board/">soundcn Board',
      '/apps/zen-sand-garden/">Zen Sand Garden',
    ]
    let previous = -1
    for (const href of liveHrefs) {
      const at = html.indexOf(href)
      assert.ok(at > previous, href)
      previous = at
    }
    assert.equal(html.includes('href="/apps/megamemory-graph-lab/'), false)
    assert.equal(html.includes('href="/apps/psychoscript-lab/'), false)
    assert.equal(html.includes('href="/apps/notes-only/'), false)
    assert.match(html, /7 browser-based demos/)
    assert.match(html, /The 22 apps below/)
    assert.match(html, /vendored ONNX embeddings/)
    assert.match(html, /no in-browser interpreter/)

    const positions = PENDING_SLUGS.map((slug) => html.indexOf(`<code>${slug}</code>`))
    for (const at of positions) assert.ok(at > 0)
    for (let i = 1; i < positions.length; i += 1) {
      assert.ok(positions[i] > positions[i - 1], PENDING_SLUGS[i])
    }
    const workersAt = html.indexOf("Can become static with a Workers function")
    const processAt = html.indexOf("Needs a real process at runtime")
    assert.ok(workersAt > 0 && workersAt < positions[0])
    assert.ok(processAt > positions[2] && processAt < positions[3])
    assert.equal((html.match(/<code>/g) ?? []).length, 22)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})

test("a site with no apps still lists every pending lab", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-empty-"))
  try {
    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 0 live, 22 pending/)
    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    assert.match(html, /0 browser-based demos/)
    assert.equal(html.includes("<li>"), false)
    assert.match(html, /<code>megamemory-graph-lab<\/code>/)
    assert.match(html, /<code>psychoscript-lab<\/code>/)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})
