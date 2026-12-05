#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const sloplint = join(root, "vendor/hallmark/skills/hallmark/scripts/sloplint.mjs")
const outDir = join(root, "public/lint")
mkdirSync(outDir, { recursive: true })

const fixtures = ["sloppy", "cleaned"]
const env = {
  ...process.env,
  CHROME_PATH: process.env.CHROME_PATH || "/usr/local/bin/google-chrome",
  HALLMARK_PUPPETEER: join(root, "node_modules"),
}

for (const id of fixtures) {
  const target = join(root, "public/fixtures", id, "index.html")
  console.log(`sloplint --render ${id}…`)
  const run = spawnSync(
    process.execPath,
    [sloplint, target, "--render", "--json"],
    { encoding: "utf8", env, cwd: root, maxBuffer: 64 * 1024 * 1024 },
  )
  if (run.stderr) process.stderr.write(run.stderr)
  if (run.status !== 0 && run.status !== 1) {
    console.error(run.stdout)
    throw new Error(`sloplint exited ${run.status} for ${id}`)
  }
  const text = run.stdout.trim()
  if (!text) throw new Error(`empty sloplint output for ${id}`)
  const json = JSON.parse(text)
  writeFileSync(join(outDir, `${id}.json`), `${JSON.stringify(json, null, 2)}\n`)
  console.log(
    JSON.stringify({
      fixture: id,
      fails: json.summary.fails,
      reflex: json.summary.reflex,
      warns: json.summary.warns,
      render: json.summary.render,
      findings: json.findings.length,
    }),
  )
}