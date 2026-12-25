import { createHash } from "node:crypto"
import { execSync } from "node:child_process"
import { readFileSync, readdirSync, statSync } from "node:fs"
import path from "node:path"
import { describe, expect, test } from "bun:test"

const ROOT = path.join(import.meta.dirname, "../../..")
const ENGINE = path.join(ROOT, "public/excaliflow")

function sha256File(file: string) {
  const buf = readFileSync(file)
  return createHash("sha256").update(buf).digest("hex")
}

const PINNED_FILES: Record<string, { bytes: number; sha256: string }> = {
  "index.pristine.html": {
    bytes: 368696,
    sha256: "2e32f567dbec724694d7cf21399bfa7ef5b9f2d59c587a4a6bb4732dc2e63ce9",
  },
  "verify.js": {
    bytes: 42405,
    sha256: "e91524b457cccf4582692054babbeb0ba6d30f3dea0cdb5b6cb22a6697bd3bf0",
  },
  "README.md": {
    bytes: 10670,
    sha256: "76e1ec170acd6def1b115d6aa773a15ae24d5973e1711137784678f330e8814c",
  },
  "package.json": {
    bytes: 349,
    sha256: "3f788d0de5697f7d6ce1b0720a783eb07333adfc970233c00eb0d17b44d37e6e",
  },
  "server.js": {
    bytes: 12709,
    sha256: "39dc0b48a23a3c4b8905c89ccd4898e512b762f8a8ec05d47fa631688f212f01",
  },
}

const FONT_SHA: Record<string, string> = {
  "fonts/excalidraw/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2":
    "e4423b318e11432aff2e6e865e300b7ca270f92321a3f56632268fede01c1b48",
  "fonts/excalidraw/Virgil.woff2": "9976295bfe709bdea64839a4d4e9a1d436dd6eb67538399a5a0e8b8fadbcf1cf",
  "fonts/excalidraw/Cascadia.woff2": "6d27c0474bb6c7922911f90ae811918f6be943005f1c4a6ec0e5b70a2bfddf16",
}

describe("Vendored ExcaliFlow engine at 25204d2c", () => {
  for (const [rel, meta] of Object.entries(PINNED_FILES)) {
    test(`${rel} matches upstream hash`, () => {
      const file = path.join(ENGINE, rel)
      expect(statSync(file).size).toBe(meta.bytes)
      expect(sha256File(file)).toBe(meta.sha256)
    })
  }

  test("rewritten index.html keeps official markers and drops CDNs", () => {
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

  test("official verify.js passes against rewritten engine", () => {
    const out = execSync("node verify.js", { cwd: ENGINE, encoding: "utf8" })
    expect(out).toMatch(/passed|PASS|ok/i)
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