#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const minAgeMs = 259200_000
const cutoff = new Date(Date.now() - minAgeMs)
const lockPath = path.join(appDir, "bun.lock")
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
  try {
    const published = await publishedAt(name, version)
    const eligible = published < cutoff
    entries.push({
      name,
      version,
      published: published.toISOString(),
      eligible,
    })
  } catch (error) {
    entries.push({ name, version, eligible: false, error: String(error) })
  }
}

const ineligible = entries.filter((e) => !e.eligible)
const audit = spawnSync("bun", ["audit"], { cwd: appDir, encoding: "utf8" })
const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  note: "Packages must be published strictly before cutoff (now minus 72h). @kovalang/kvt-headless@6.0.1 is an intentional pin.",
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  bunAuditExitCode: audit.status,
  bunAuditOutput: (audit.stdout || audit.stderr || "").trim(),
  ineligible,
}

const outPath = path.join(appDir, "lockfile-age-audit.json")
fs.writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
console.log(JSON.stringify(summary, null, 2))
if (!summary.allEligible || audit.status !== 0) process.exit(1)