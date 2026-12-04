import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { describe, expect, test } from "bun:test"

const SRC = path.join(import.meta.dirname, "../..")

function walk(dir: string, files: string[] = []): string[] {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, name.name)
    if (name.isDirectory() && name.name !== "node_modules") walk(full, files)
    else if (/\.(tsx?|css|html)$/.test(name.name)) files.push(full)
  }
  return files
}

describe("No runtime network in app sources", () => {
  test("source files avoid fetch to external hosts", () => {
    const files = walk(SRC)
    const bad: string[] = []
    const pattern =
      /https?:\/\/(?!localhost|127\.0\.0\.1|github\.com|x\.com)/i
    for (const file of files) {
      const text = readFileSync(file, "utf8")
      if (pattern.test(text) && !file.endsWith("AboutPanel.tsx")) {
        bad.push(file)
      }
    }
    expect(bad).toEqual([])
  })

  test("shell index.html has no external scripts or styles", () => {
    const html = readFileSync(path.join(import.meta.dirname, "../../../index.html"), "utf8")
    expect(html).not.toMatch(/src=["']https?:\/\//)
    expect(html).not.toMatch(/href=["']https?:\/\//)
  })

  test("engine index has no external font CDNs", () => {
    const html = readFileSync(path.join(import.meta.dirname, "../../../public/excaliflow/index.html"), "utf8")
    expect(html).not.toMatch(/esm\.sh|unpkg|fonts\.googleapis|fonts\.gstatic/)
  })
})