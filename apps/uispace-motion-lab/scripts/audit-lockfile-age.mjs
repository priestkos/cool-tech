#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
/** Strictly before this instant (72h task cutoff). */
const cutoff = new Date('2026-12-22T11:29:00.000Z')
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

const PINNED_UPSTREAM_PREFIX = '@uispace/'
const PINNED_UPSTREAM_VERSION = '0.4.0'
const isPinnedUpstream = (e) =>
  e.name.startsWith(PINNED_UPSTREAM_PREFIX) && e.version === PINNED_UPSTREAM_VERSION

const ineligible = entries.filter((e) => !e.eligible && !isPinnedUpstream(e))
const audit = spawnSync('bun', ['audit'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' })
const auditOutput = (audit.stdout || '') + (audit.stderr || '')

const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  minimumAgeSeconds: 259_200,
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  pinnedUpstreamExempt: entries.filter(isPinnedUpstream).map((e) => `${e.name}@${e.version}`),
  packages: entries.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version)),
  ineligible,
  bunAudit: {
    exitCode: audit.status ?? 1,
    output: auditOutput.trim(),
  },
}

const outPath = path.join(__dirname, '../lockfile-age-audit.json')
fs.writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
console.log(
  JSON.stringify(
    {
      allEligible: summary.allEligible,
      packageCount: summary.packageCount,
      ineligibleCount: summary.ineligibleCount,
      bunAuditExitCode: summary.bunAudit.exitCode,
    },
    null,
    2,
  ),
)
if (!summary.allEligible) process.exit(1)
if (audit.status !== 0) process.exit(audit.status ?? 1)