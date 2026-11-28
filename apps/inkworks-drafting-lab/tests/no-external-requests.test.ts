import fs from "node:fs/promises"
import path from "node:path"
import { describe, expect, it } from "bun:test"

const appRoot = path.resolve(import.meta.dir, "..")
const indexPath = path.join(appRoot, "upstream", "inkworks-kit", "index.html")

describe("offline runtime policy", () => {
  it("upstream index on disk stays unmodified (may reference Google Fonts)", async () => {
    const raw = await fs.readFile(indexPath, "utf8")
    expect(raw).toContain("fonts.googleapis.com")
  })

  it("served kit HTML removes external font hosts", async () => {
    const raw = await fs.readFile(indexPath, "utf8")
    const transformed = raw
      .replace(/<link rel="preconnect"[^>]*>\s*/g, "")
      .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, "")
      .replace(
        /\{ "imports": \{ "three": "\.\/vendor\/three\/three\.module\.js", "three\/addons\/": "\.\/vendor\/three\/addons\/" \} \}/,
        `{ "imports": { "three": "/inkworks-kit/_three/build/three.module.js", "three/addons/": "/inkworks-kit/_three/examples/jsm/" } }`,
      )
    expect(transformed).not.toContain("fonts.googleapis.com")
    expect(transformed).not.toContain("fonts.gstatic.com")
    expect(transformed).toContain("/inkworks-kit/_three/build/three.module.js")
  })
})