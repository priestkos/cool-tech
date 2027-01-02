#!/usr/bin/env node
import { execSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIN_AGE_MS = 259200 * 1000
const cutoff = new Date(Date.now() - MIN_AGE_MS)
const lockPath = path.join(__dirname, "../bun.lock")
const lockText = fs.readFileSync(lockPath, "utf8")
const pkgRegex = /":\s*\["(@?[^"]+@[^"]+)"/g
const seen = new Set()
const entries = []
const packageTimeCache = new Map()

async function publishedAt(name, version) {
  if (!packageTimeCache.has(name)) {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const meta = await res.json()
    packageTimeCache.set(name, meta.time ?? {})
  }
  const time = packageTimeCache.get(name)[version]
  if (!time) throw new Error("missing time entry")
  return new Date(time)
}

for (const match of lockText.matchAll(pkgRegex)) {
  const id = match[1]
  if (seen.has(id)) continue
  seen.add(id)

  const at = id.lastIndexOf("@")
  if (at <= 0) continue
  const name = id.slice(0, at)
  const version = id.slice(at + 1)
  if (!/^\d/.test(version)) continue

  try {
    const published = await publishedAt(name, version)
    entries.push({
      name,
      version,
      published: published.toISOString(),
      eligible: published <= cutoff,
    })
  } catch (error) {
    entries.push({ name, version, eligible: false, error: String(error) })
  }
}

const ineligible = entries.filter((e) => !e.eligible)

let bunAudit = { exitCode: 0, output: "" }
try {
  const output = execSync("bun audit", {
    cwd: path.join(__dirname, ".."),
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  })
  bunAudit = { exitCode: 0, output: output.trim() }
} catch (error) {
  const stdout = error?.stdout?.toString?.() ?? ""
  const stderr = error?.stderr?.toString?.() ?? ""
  bunAudit = { exitCode: error?.status ?? 1, output: `${stdout}\n${stderr}`.trim() }
}

const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  ineligible,
  bunAudit,
}

const outPath = path.join(__dirname, "../lockfile-age-audit.json")
fs.writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
if (!summary.allEligible) {
  console.error("Lockfile age audit failed:", ineligible)
  process.exit(1)
}
console.log(`Wrote ${outPath} (${entries.length} packages, all eligible)`)