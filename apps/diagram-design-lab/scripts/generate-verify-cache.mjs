#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.join(fileURLToPath(import.meta.url), "..", "..")
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, "public/diagram-design/manifest.json"), "utf8"),
)
const verifyScript = path.join(
  root,
  "vendor/diagram-design/skills/diagram-design/scripts/verify_geometry.py",
)
const assetsDir = path.join(root, "public/diagram-design/assets")

const results = {}

for (const item of manifest.galleryPrimary) {
  const filePath = path.join(assetsDir, item.file)
  const proc = spawnSync("python3", [verifyScript, filePath], {
    encoding: "utf8",
    cwd: path.dirname(verifyScript),
  })
  const ok = proc.status === 0
  results[item.file] = {
    ok,
    exitCode: proc.status ?? -1,
    stdout: (proc.stdout || "").trim().slice(0, 2000),
    stderr: (proc.stderr || "").trim().slice(0, 500),
  }
}

const out = path.join(root, "public/diagram-design/verify-cache.json")
fs.writeFileSync(
  out,
  `${JSON.stringify(
    {
      generatedAtUtc: new Date().toISOString(),
      note: "Upstream verify_geometry.py (Python) — not runnable in the browser; cached at build.",
      results,
    },
    null,
    2,
  )}\n`,
)
console.log(
  `verify-cache: ${Object.values(results).filter((r) => r.ok).length}/${Object.keys(results).length} primary diagrams ok`,
)