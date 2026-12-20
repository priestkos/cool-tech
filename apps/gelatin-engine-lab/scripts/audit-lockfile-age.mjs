#!/usr/bin/env node
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIN_AGE_MS = 259200 * 1000
const cutoff = new Date(Date.now() - MIN_AGE_MS)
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
      eligible: published <= cutoff,
    })
  } catch (error) {
    entries.push({ name, version, eligible: false, error: String(error) })
  }
}

const ineligible = entries.filter((e) => !e.eligible)
const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  packages: entries,
  ineligible,
}

let auditText = ''
let auditExit = 0
try {
  auditText = execSync('bun audit', {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
} catch (error) {
  auditExit = error.status ?? 1
  auditText = `${error.stdout ?? ''}${error.stderr ?? ''}`
}
const vulnMatch = auditText.match(/(\d+)\s+vulnerabilit/i)
summary.bunAudit = {
  runAtUtc: new Date().toISOString(),
  exitCode: auditExit,
  vulnerabilities:
    auditText.includes('No vulnerabilities') ? 0 : vulnMatch ? Number(vulnMatch[1]) : null,
  note: auditExit === 0 ? 'bun audit clean' : auditText.slice(0, 400),
}

const outPath = path.join(__dirname, '../lockfile-age-audit.json')
fs.writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
if (summary.bunAudit.exitCode !== 0) {
  console.error('bun audit failed:', auditText)
  process.exit(1)
}
if (!summary.allEligible) {
  console.error('Lockfile age audit failed:', ineligible)
  process.exit(1)
}
console.log(`Wrote ${outPath} (${entries.length} packages, all eligible)`)