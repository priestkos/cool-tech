#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"

const root = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.join(root, "..")
const cutoff = new Date("2026-12-22T08:31:00.000Z")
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
const audit = spawnSync("bun", ["audit"], { cwd: appDir, encoding: "utf8" })

const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  note: "72h publish-age gate for losat-blast-lab (Dec 25, 2026 build); direct devDep playwright@1.66.1",
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  bunAuditExitCode: audit.status,
  bunAuditOutput: (audit.stdout || audit.stderr || "").trim(),
  packages: entries.sort((a, b) => a.name.localeCompare(b.name)),
  ineligible,
}

const outPath = path.join(appDir, "lockfile-age-audit.json")
fs.writeFileSync(outPath, JSON.stringify(summary, null, 2) + "\n")
console.log(JSON.stringify(summary, null, 2))
if (!summary.allEligible) process.exit(1)