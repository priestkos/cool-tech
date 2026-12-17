import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, it } from "node:test"
import { checkAppBasePaths, scanApp } from "./check-app-base-paths.mjs"

describe("check-app-base-paths", () => {
  it("finds no root-absolute public paths in bundled app sources", () => {
    const violations = checkAppBasePaths()
    assert.deepEqual(
      violations,
      [],
      violations.map((v) => `${v.slug} ${v.file}:${v.line} ${v.pathname}`).join("\n") ||
        "expected no violations",
    )
  })
})

describe("scanApp", () => {
  /**
   * @param {(appDir: string) => void} run
   */
  function withApp(run) {
    const appDir = fs.mkdtempSync(path.join(os.tmpdir(), "base-paths-"))
    fs.mkdirSync(path.join(appDir, "public", "fixtures"), { recursive: true })
    fs.writeFileSync(path.join(appDir, "public", "fixtures", "demo.json"), "{}")
    fs.mkdirSync(path.join(appDir, "public", "docs"), { recursive: true })
    fs.writeFileSync(path.join(appDir, "public", "docs", "guide.html"), "<p>guide</p>")
    fs.mkdirSync(path.join(appDir, "public", "api"), { recursive: true })
    fs.writeFileSync(path.join(appDir, "public", "api", "health.json"), "{}")
    fs.mkdirSync(path.join(appDir, "src"), { recursive: true })
    fs.mkdirSync(path.join(appDir, "lib"), { recursive: true })
    try {
      run(appDir)
    } finally {
      fs.rmSync(appDir, { recursive: true, force: true })
    }
  }

  it("flags root-absolute fetches, urls, and html siblings of public files", () => {
    withApp((appDir) => {
      fs.writeFileSync(
        path.join(appDir, "src", "load.ts"),
        'const ready = true\n\nfetch("/fixtures/demo.json")\nnew URL("/fixtures/demo.json")\n',
      )
      fs.writeFileSync(
        path.join(appDir, "lib", "view.js"),
        'export const entry = { url: "/fixtures/demo.json", imageUrl: "/fixtures/demo.json", path: "/docs/guide" }\n',
      )
      const hits = scanApp(appDir, "demo")
      const pathnames = hits.map((hit) => hit.pathname).sort()
      assert.deepEqual(pathnames, [
        "/docs/guide",
        "/fixtures/demo.json",
        "/fixtures/demo.json",
        "/fixtures/demo.json",
        "/fixtures/demo.json",
      ])
      const fetchHit = hits.find((hit) => hit.snippet.startsWith("fetch"))
      assert.equal(fetchHit?.line, 3)
    })
  })

  it("ignores api and viewer routes, missing files, templates, tests, and vendor trees", () => {
    withApp((appDir) => {
      fs.writeFileSync(
        path.join(appDir, "src", "ok.ts"),
        [
          'fetch("/api/health.json")',
          'fetch("/viewer/scene")',
          'fetch("/lab/api/run")',
          'fetch("/missing.json")',
          "fetch(`/fixtures/${name}.json`)",
          'fetch("/@vite/client")',
          'fetch("/__open")',
          'fetch("/tmp")',
        ].join("\n"),
      )
      fs.writeFileSync(path.join(appDir, "src", "load.test.ts"), 'fetch("/fixtures/demo.json")\n')
      fs.mkdirSync(path.join(appDir, "src", "vendor"), { recursive: true })
      fs.writeFileSync(path.join(appDir, "src", "vendor", "hidden.ts"), 'fetch("/fixtures/demo.json")\n')
      assert.deepEqual(scanApp(appDir, "demo"), [])
    })
  })

  it("still flags a public file inside a backtick with no interpolation", () => {
    withApp((appDir) => {
      fs.writeFileSync(path.join(appDir, "src", "load.ts"), "fetch(`/fixtures/demo.json`)\n")
      const hits = scanApp(appDir, "demo")
      assert.ok(hits.length >= 1)
      assert.ok(hits.every((hit) => hit.pathname === "/fixtures/demo.json"))
    })
  })
})
