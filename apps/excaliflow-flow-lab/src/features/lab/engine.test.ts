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
    bytes: 213804,
    sha256: "b1ae6a5a1d163542318176d6d16393d0f3c090a7f47377e85338e7b4bd4e81e5",
  },
  "verify.js": {
    bytes: 26180,
    sha256: "5338b46435203cc915c940a0c37f7c011dcec3e670fefeb34d57f82ddc4eb811",
  },
  "README.md": {
    bytes: 3712,
    sha256: "0579ee57bd5a69d0cdba23012721c996f55d45677eaa3564e36dc165bcbb09b1",
  },
  "package.json": {
    bytes: 316,
    sha256: "4c36a35767138c8ad321a6cc63cdafe60f4b4b3a6f51619563e29c4e2ddf0c98",
  },
  "server.js": {
    bytes: 2572,
    sha256: "1067936f564e561ef694cd7a5f25746b7a5ab7a7ba5c9799d439e577da9dc052",
  },
}

const FONT_SHA: Record<string, string> = {
  "fonts/excalidraw/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2":
    "e4423b318e11432aff2e6e865e300b7ca270f92321a3f56632268fede01c1b48",
  "fonts/excalidraw/Virgil.woff2": "9976295bfe709bdea64839a4d4e9a1d436dd6eb67538399a5a0e8b8fadbcf1cf",
  "fonts/excalidraw/Cascadia.woff2": "6d27c0474bb6c7922911f90ae811918f6be943005f1c4a6ec0e5b70a2bfddf16",
}

describe("Vendored ExcaliFlow engine at fba2c90c", () => {
  for (const [rel, meta] of Object.entries(PINNED_FILES)) {
    test(`${rel} matches upstream hash`, () => {
      const file = path.join(ENGINE, rel)
      expect(statSync(file).size).toBe(meta.bytes)
      expect(sha256File(file)).toBe(meta.sha256)
    })
  }

  test("rewritten index.html keeps official markers and drops CDNs", () => {
    const html = readFileSync(path.join(ENGINE, "index.html"), "utf8")
    const templates = [
      "AI Agent Swarm",
      "How Browsers Work",
      "RAG Pipeline",
      "Microservices",
    ]
    for (const t of templates) {
      expect(html).toContain(`data-template="${t}"`)
    }
    for (const mode of ["comets", "pulses", "neon", "dashed"]) {
      expect(html).toContain(`data-flow-mode="${mode}"`)
    }
    expect(html).toContain('id="btnSavePng"')
    expect(html).toContain('id="btnRecordVideo"')
    expect(html).toContain('id="addCanvasTabBtn"')
    expect(html).not.toMatch(/esm\.sh|unpkg\.com|fonts\.googleapis|fonts\.gstatic/)
    expect(html).toContain("./fonts/google/fonts.css")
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