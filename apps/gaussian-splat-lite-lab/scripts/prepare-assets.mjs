#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { rmSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.join(root, "..")
const assetsDir = path.join(appRoot, "public/assets")

const gen = spawnSync(process.execPath, [path.join(root, "generate-sample-ply.mjs")], {
  cwd: appRoot,
  stdio: "inherit",
})
if (gen.status !== 0) process.exit(gen.status ?? 1)

const gslBin = path.join(appRoot, "node_modules/.bin/gsl-build-rad")
const ply = path.join(assetsDir, "orbital-lab.ply")
const rad = path.join(assetsDir, "orbital-lab.rad")
try {
  rmSync(rad, { force: true })
} catch {
  /* ignore */
}

const radBuild = spawnSync(
  gslBin,
  [ply, "-o", rad, "--memory-budget", "1", "--lod-base", "1.55"],
  { cwd: appRoot, stdio: "inherit" },
)
if (radBuild.status !== 0) process.exit(radBuild.status ?? 1)

console.log(JSON.stringify({ prepared: true, ply, rad }))