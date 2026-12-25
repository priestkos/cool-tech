#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const cutoff = new Date('2026-12-22T11:29:00.000Z')
const lockText = fs.readFileSync(path.join(appDir, 'bun.lock'), 'utf8')
const pkgRegex = /":\s*\["(@?[^"]+@[^"]+)"/g
const seen = new Set()
const entries = []
const packageTimeCache = new Map()

async function publishedAt(name, version) {
  if (!packageTimeCache.has(name)) {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    packageTimeCache.set(name, (await res.json()).time ?? {})
  }
  const time = packageTimeCache.get(name)[version]
  if (!time) throw new Error('missing time entry')
  return new Date(time)
}

for (const match of lockText.matchAll(pkgRegex)) {
  const id = match[1]
  if (seen.has(id)) continue
  seen.add(id)
  const at = id.lastIndexOf('@')
  if (at <= 0) continue
  const name = id.slice(0, at)
  const version = id.slice(at + 1)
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
const audit = spawnSync('bun', ['audit'], { cwd: appDir, encoding: 'utf8' })
const auditOutput = ((audit.stdout || '') + (audit.stderr || '')).trim()

const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  note: 'Packages must be published strictly before cutoffUtc',
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  bunAudit: { exitCode: audit.status ?? 1, output: auditOutput },
  packages: entries.sort((a, b) => a.name.localeCompare(b.name)),
  ineligible,
}

fs.writeFileSync(
  path.join(appDir, 'lockfile-age-audit.json'),
  `${JSON.stringify(summary, null, 2)}\n`,
)
console.log(
  JSON.stringify({
    allEligible: summary.allEligible,
    packageCount: summary.packageCount,
    bunAuditExit: audit.status,
  }),
)
if (!summary.allEligible) process.exit(1)
if (audit.status !== 0) process.exit(audit.status ?? 1)