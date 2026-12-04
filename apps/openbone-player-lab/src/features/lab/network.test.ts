import { describe, expect, test } from "bun:test"

const ALLOWED_HOST_PATTERNS = [
  /^$/,
  /^localhost$/,
  /^127\.0\.0\.1$/,
]

/** Hosts the lab may contact at runtime (offline-first; tests assert app code does not hard-code CDNs). */
describe("No unexpected external runtime URLs in app source", () => {
  test("OpenBonePlayerLab and rigs only use local example paths", async () => {
    const fs = await import("node:fs/promises")
    const path = await import("node:path")
    const root = path.join(import.meta.dirname, "../..")
    const files = ["features/lab/OpenBonePlayerLab.tsx", "openbone/rigs.ts"]
    const external = /https?:\/\/[^\s"'`]+/g
    for (const rel of files) {
      const text = await fs.readFile(path.join(root, rel), "utf8")
      const hits = text.match(external) ?? []
      for (const url of hits) {
        const host = new URL(url).hostname
        const ok = ALLOWED_HOST_PATTERNS.some((re) => re.test(host))
        expect(ok).toBe(true)
      }
    }
  })
})