#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Strictly before this UTC instant (72h policy for daedala-sim-lab refreshes).
const cutoff = new Date(process.env.LOCKFILE_CUTOFF_UTC ?? '2026-12-22T11:29:00.000Z')
const lockPath = path.join(__dirname, '../bun.lock')
const lockText = fs.readFileSync(lockPath, 'utf8')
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

  if (version.startsWith('file:')) {
    entries.push({
      name,
      version,
      published: null,
      eligible: true,
      note: 'local vendored package (not from npm registry)',
    })
    continue
  }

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
const auditRun = spawnSync('bun', ['audit'], {
  cwd: path.join(__dirname, '..'),
  encoding: 'utf8',
})
const auditOut = `${auditRun.stdout ?? ''}${auditRun.stderr ?? ''}`
const bunAuditClean = auditRun.status === 0 && /No vulnerabilities found/i.test(auditOut)
const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  bunAuditClean,
  bunAuditExitCode: auditRun.status,
  packages: entries,
  ineligible,
}

const outPath = path.join(__dirname, '../lockfile-age-audit.json')
fs.writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
if (!summary.allEligible || !summary.bunAuditClean) {
  console.error('Lockfile age audit failed:', { ineligible, bunAuditClean: summary.bunAuditClean })
  process.exit(1)
}
console.log(`Wrote ${outPath} (${entries.length} packages, all eligible, bun audit clean)`)