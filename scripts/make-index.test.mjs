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
]

// Static apps that deploy with the rest but were not visually verified on software GPU.
const UNVERIFIED_SLUGS = ["swash-beach-lab", "mote-planet-lab"]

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
    writeApp(siteDir, "asog-player-lab", "asog-player-lab")
    writeApp(siteDir, "lower-case-lab", "lower-case-lab")
    writeApp(siteDir, "blank-title", "   ")
    writeApp(siteDir, "soundcn-board", "soundcn-board")
    writeApp(siteDir, "cve-triage", "CVE Triage Lab")
    writeApp(siteDir, "rich-title", "Hi <b>there</b>")
    writeApp(siteDir, "megamemory-graph-lab", "MegaMemory Graph Lab")
    writeApp(siteDir, "psychoscript-lab", "Psychoscript Lab")
    writeApp(siteDir, "swash-beach-lab", "Swash Beach Lab")
    writeApp(siteDir, "mote-planet-lab", "Mote Planet Lab")
    mkdirSync(path.join(siteDir, "apps", "notes-only"), { recursive: true })
    writeFileSync(path.join(siteDir, "apps", "notes-only", "readme.txt"), "no index")

    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 9 live, 20 never deployed/)

    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    const liveHrefs = [
      '/apps/asog-player-lab/">ASOG Player Lab',
      '/apps/blank-title/">Blank Title',
      '/apps/cve-triage/">CVE Triage Lab',
      '/apps/rich-title/">Hi',
      '/apps/lower-case-lab/">Lower Case Lab',
      '/apps/mote-planet-lab/">Mote Planet Lab</a> <span class="unverified">Unverified</span>',
      '/apps/soundcn-board/">soundcn Board',
      '/apps/swash-beach-lab/">Swash Beach Lab</a> <span class="unverified">Unverified</span>',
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
    assert.match(html, /9 browser-based demos/)
    assert.match(html, /<h2 id="never-deployed-heading">Never deployed<\/h2>/)
    assert.match(html, /The 20 apps below/)
    assert.equal(html.includes("Not yet deployed"), false)
    assert.match(html, /vendored ONNX embeddings/)
    assert.match(html, /no in-browser interpreter/)

    // Only the two unverified labs carry the badge and note.
    assert.equal((html.match(/<span class="unverified">Unverified<\/span>/g) ?? []).length, 2)
    assert.equal((html.match(/Not visually verified on software GPU\./g) ?? []).length, 2)
    assert.match(html, /<a href="\/apps\/zen-sand-garden\/">Zen Sand Garden<\/a><\/li>/)

    const positions = NEVERDEPLOYED_SLUGS.map((slug) => html.indexOf(`<code>${slug}</code>`))
    for (const at of positions) assert.ok(at > 0)
    for (let i = 1; i < positions.length; i += 1) {
      assert.ok(positions[i] > positions[i - 1], NEVERDEPLOYED_SLUGS[i])
    }
    for (const slug of UNVERIFIED_SLUGS) assert.equal(html.includes(`<code>${slug}</code>`), false, slug)
    const workersAt = html.indexOf("Can become static with a Workers function")
    const processAt = html.indexOf("Needs a real process at runtime")
    assert.ok(workersAt > 0 && workersAt < positions[0])
    assert.ok(processAt > positions[2] && processAt < positions[3])
    assert.equal((html.match(/<code>/g) ?? []).length, 20)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})

test("a site with no apps still lists every never-deployed lab", () => {
  const siteDir = mkdtempSync(path.join(tmpdir(), "make-index-empty-"))
  try {
    const result = run([siteDir])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /index\.html: 0 live, 20 never deployed/)
    const html = readFileSync(path.join(siteDir, "index.html"), "utf8")
    assert.match(html, /0 browser-based demos/)
    assert.equal(html.includes("<li>"), false)
    assert.match(html, /<code>megamemory-graph-lab<\/code>/)
    assert.match(html, /<code>psychoscript-lab<\/code>/)
  } finally {
    rmSync(siteDir, { recursive: true, force: true })
  }
})
