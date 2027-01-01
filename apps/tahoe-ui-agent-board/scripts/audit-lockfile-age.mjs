#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CUTOFF_UTC = "2026-12-29T03:49:31.378Z"
const cutoff = new Date(CUTOFF_UTC)
const appRoot = path.join(__dirname, "..")
const lockText = fs.readFileSync(path.join(appRoot, "bun.lock"), "utf8")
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
      eligible: published < cutoff,
    })
  } catch (error) {
    entries.push({ name, version, eligible: false, error: String(error) })
  }
}

const ineligible = entries.filter((e) => !e.eligible)
const audit = spawnSync("bun", ["audit"], { cwd: appRoot, encoding: "utf8" })
const auditOutput = `${audit.stdout || ""}${audit.stderr || ""}`.trim()

const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  minimumAgeHours: 72,
  pinnedUpstream: { tahoeui: "0.1.4", commit: "04f4508633bd43fc7047da271103ad752090348d" },
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  ineligible,
  bunAudit: {
    exitCode: audit.status ?? 1,
    output: auditOutput,
    advisoryCount: audit.status === 0 && auditOutput.includes("No vulnerabilities") ? 0 : null,
  },
}

fs.writeFileSync(path.join(appRoot, "lockfile-age-audit.json"), `${JSON.stringify(summary, null, 2)}\n`)
console.log(JSON.stringify({ allEligible: summary.allEligible, packageCount: summary.packageCount }, null, 2))
if (!summary.allEligible) process.exit(1)
if (audit.status !== 0) process.exit(audit.status ?? 1)