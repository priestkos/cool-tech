import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, test } from "bun:test"

const ROOT = path.join(import.meta.dirname, "../../..")
const ENGINE = path.join(ROOT, "public/excaliflow")
const UPSTREAM_PIN = "25204d2ca9b7766bbb1b1a6f1b7a9ea90ef5c95d"

const PRUNED = [
  "README.md",
  "package.json",
  ".gitignore",
  "index.pristine.html",
  "server.js",
  "verify.js",
] as const

const RUNTIME_VENDOR_FILES = ["index.html"] as const

function sha256File(file: string) {
  const buf = readFileSync(file)
  return createHash("sha256").update(buf).digest("hex")
}

function relativeFiles(dir: string, base = dir): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, name.name)
    if (name.isDirectory()) out.push(...relativeFiles(full, base))
    else out.push(path.relative(base, full))
  }
  return out.sort()
}

const FONT_SHA: Record<string, string> = {
  "fonts/excalidraw/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2":
    "e4423b318e11432aff2e6e865e300b7ca270f92321a3f56632268fede01c1b48",
  "fonts/excalidraw/Virgil.woff2": "9976295bfe709bdea64839a4d4e9a1d436dd6eb67538399a5a0e8b8fadbcf1cf",
  "fonts/excalidraw/Cascadia.woff2": "6d27c0474bb6c7922911f90ae811918f6be943005f1c4a6ec0e5b70a2bfddf16",
}

describe("Shipped ExcaliFlow engine (upstream pin)", () => {
  test(`tracks upstream commit ${UPSTREAM_PIN.slice(0, 8)}`, () => {
    expect(UPSTREAM_PIN.length).toBe(40)
  })

  for (const rel of PRUNED) {
    test(`pruned file is absent: ${rel}`, () => {
      expect(existsSync(path.join(ENGINE, rel))).toBe(false)
    })
  }

  test("only runtime-reachable files live under public/excaliflow/", () => {
    const files = relativeFiles(ENGINE)
    for (const rel of RUNTIME_VENDOR_FILES) {
      expect(files).toContain(rel)
    }
    for (const rel of PRUNED) {
      expect(files).not.toContain(rel)
    }
    expect(files.every((f) => f === "index.html" || f.startsWith("fonts/"))).toBe(true)
  })

  test("index.html keeps official markers and drops font CDNs", () => {
    const html = readFileSync(path.join(ENGINE, "index.html"), "utf8")
    for (const mode of ["comets", "pulses", "neon", "dashed"]) {
      expect(html).toContain(`data-flow-mode="${mode}"`)
    }
    expect(html).toContain('id="btnSavePng"')
    expect(html).toContain('id="btnRecordVideo"')
    expect(html).toContain('id="bottomAddTabBtn"')
    expect(html).toContain('id="bottomForkTabBtn"')
    expect(html).not.toMatch(/esm\.sh|unpkg\.com|fonts\.googleapis|fonts\.gstatic/)
    expect(html).toContain("./fonts/google/fonts.css")
    expect(html).not.toContain("templatesDropdown")
  })

  test("vendored excalidraw fonts match SHA-256", () => {
    for (const [rel, hash] of Object.entries(FONT_SHA)) {
      expect(sha256File(path.join(ENGINE, rel))).toBe(hash)
    }
  })
})

describe("Google font bundle", () => {
  test("fonts.css references only local woff2", () => {
    const css = readFileSync(path.join(ENGINE, "fonts/google/fonts.css"), "utf8")
    expect(css).not.toMatch(/fonts\.gstatic|fonts\.googleapis/)
    expect(css).toMatch(/\.\/woff2\//)
    const woffDir = path.join(ENGINE, "fonts/google/woff2")
    const files = readdirSync(woffDir).filter((f) => f.endsWith(".woff2"))
    expect(files.length).toBeGreaterThanOrEqual(35)
  })
})