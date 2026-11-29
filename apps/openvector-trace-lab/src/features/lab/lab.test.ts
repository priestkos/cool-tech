import { describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { mkdirSync, unlinkSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { FIXTURE_SHA256 } from "../../lib/fixtures"
import { analyzeSvg } from "../../lib/svg-stats"

const root = join(import.meta.dir, "../../..")
const vendor = join(root, "vendor/openvector-web-sources")

describe("fixtures", () => {
  for (const [name, hash] of Object.entries(FIXTURE_SHA256)) {
    test(`${name} sha256`, () => {
      const bytes = readFileSync(join(root, "public/fixtures", name))
      const digest = createHash("sha256").update(bytes).digest("hex")
      expect(digest).toBe(hash)
    })
  }
})

describe("official web host sources at v0.1.6", () => {
  const expected: Record<string, string> = {
    "browser-host.js": "de6e54efe7b7f607ba31f91eb614ec046d675e6bdaebd56bb108ee1ffc77faac",
    "launch.js": "cce61eda34f932284691acf7713100cbb464098ffb83595a4ef391b67533701d",
    "build-browser.py": "e73d303e187660e3962ff806ce8f48bc704d741b0f67d0e44456c55b9825c6b9",
  }

  for (const [file, hash] of Object.entries(expected)) {
    test(`${file} hash`, () => {
      const digest = createHash("sha256").update(readFileSync(join(vendor, file))).digest("hex")
      expect(digest).toBe(hash)
    })
  }

  test("browser-host exports pickImages and download", () => {
    const src = readFileSync(join(vendor, "browser-host.js"), "utf8")
    expect(src).toContain("pickImages")
    expect(src).toContain("download")
    expect(src).toContain("importImages")
  })
})

describe("editor bundle", () => {
  test("official bundles expose wasm launcher and host hooks", () => {
    const entry = readFileSync(join(root, "public/app/openvector.js"), "utf8")
    const chunk = readFileSync(join(root, "public/app/chunk-RYG4OMSO.js"), "utf8")
    expect(entry).toContain("crossOriginIsolated")
    expect(chunk).toContain("openVectorHost")
    expect(chunk).toMatch(/pickImages|download/)
    expect(entry).toMatch(/edc4582b23b422d3c97ca1d371b9a778e1eca22e0457a972e5a580e622a14335\.wasm/)
  })

  test("index.html has no Cloudflare beacon script src", async () => {
    const html = readFileSync(join(root, "public/app/index.html"), "utf8")
    const { assertNoForbiddenInsightsScriptSrc } = await import(
      "../../../scripts/insights-script-guard.mjs"
    )
    expect(() => assertNoForbiddenInsightsScriptSrc(html)).not.toThrow()
  })
})

describe("npm openvector@0.1.6 CoreSession", () => {
  test("automatic trace writes svg for browser-session-logo.png", async () => {
    const { CoreSession } = await import("openvector")
    const png = readFileSync(join(root, "public/fixtures/browser-session-logo.png"))
    const session = new CoreSession()
    const doc = session.createDocument()
    doc.setSource(png, "browser-session-logo.png")
    doc.runAutomatic({ extension: ".png" })
    const outDir = join(tmpdir(), "openvector-trace-lab-test")
    mkdirSync(outDir, { recursive: true })
    const svgPath = join(outDir, "fixture.svg")
    const pdfPath = join(outDir, "fixture.pdf")
    const dxfPath = join(outDir, "fixture.dxf")
    for (const p of [svgPath, pdfPath, dxfPath]) {
      try {
        unlinkSync(p)
      } catch {
        /* missing */
      }
    }
    const svgResult = doc.saveVector(svgPath, { layout: "cutouts" }, () => true)
    expect(svgResult.status).toBe(0)
    const svg = readFileSync(svgPath)
    expect(svg.byteLength).toBeGreaterThan(100)
    const stats = analyzeSvg(svg.toString("utf8"))
    expect(stats.pathCount).toBeGreaterThan(0)

    const pdfResult = doc.saveVector(pdfPath, { layout: "cutouts" }, () => true)
    const dxfResult = doc.saveVector(dxfPath, { layout: "cutouts" }, () => true)
    expect(pdfResult.status).toBe(0)
    expect(dxfResult.status).toBe(0)
    expect(readFileSync(pdfPath).byteLength).toBeGreaterThan(50)
    expect(readFileSync(dxfPath).byteLength).toBeGreaterThan(50)
  })
})

describe("baseline tracers", () => {
  test("imagetracerjs module loads and exposes tracing API", async () => {
    const ImageTracer = (await import("imagetracerjs")).default
    expect(typeof ImageTracer.imagedataToSVG).toBe("function")
    expect(typeof ImageTracer.imageToSVG).toBe("function")
  })

  test("vtracer convertBuffer produces svg on fixture", () => {
    const { convertBuffer } = require("@visioncortex/vtracer") as typeof import("@visioncortex/vtracer")
    const png = readFileSync(join(root, "public/fixtures/browser-session-logo.png"))
    const svg = convertBuffer(new Uint8Array(png), { preset: "bw" })
    const stats = analyzeSvg(svg)
    expect(stats.pathCount).toBeGreaterThan(0)
  })
})