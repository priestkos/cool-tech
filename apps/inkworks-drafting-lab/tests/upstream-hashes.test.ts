import { createHash } from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import { describe, expect, it } from "bun:test"

const appRoot = path.resolve(import.meta.dir, "..")
const kitRoot = path.join(appRoot, "upstream", "inkworks-kit")
const pinMd = await fs.readFile(path.join(appRoot, "upstream", "PIN.md"), "utf8")

const hashLines = [...pinMd.matchAll(/- `([^`]+)`: `([a-f0-9]{64})`/g)].map((m) => ({
  file: m[1],
  sha256: m[2],
}))

describe("upstream PIN hashes", () => {
  it("lists every committed kit file", () => {
    expect(hashLines.length).toBeGreaterThan(0)
  })

  for (const { file, sha256 } of hashLines) {
    it(`matches ${file}`, async () => {
      const body = await fs.readFile(path.join(kitRoot, file))
      const actual = createHash("sha256").update(body).digest("hex")
      expect(actual).toBe(sha256)
    })
  }
})