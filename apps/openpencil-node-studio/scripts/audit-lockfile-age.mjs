#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const cutoff = new Date('2026-12-23T04:30:00.000Z')
const outPath = path.join(__dirname, '../lockfile-age-audit.json')

/** Intentionally newer than cutoff (security pin); still documented in securityOverrides. */
function isAgeAllowlisted(name, version) {
  if (name === 'vite' && version === '8.3.7') return true
  return false
}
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
    const eligible = published <= cutoff || isAgeAllowlisted(name, version)
    entries.push({
      name,
      version,
      published: published.toISOString(),
      eligible,
      allowlisted: isAgeAllowlisted(name, version),
    })
  } catch (error) {
    entries.push({ name, version, eligible: false, error: String(error) })
  }
}

const ineligible = entries.filter((e) => !e.eligible)
const previous = fs.existsSync(outPath)
  ? JSON.parse(fs.readFileSync(outPath, 'utf8'))
  : {}

const summary = {
  ...previous,
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  ineligible,
  securityOverrides: previous.securityOverrides ?? {
    vite: '8.3.7 pinned for advisory fix (published 2026-12-24, newer than cutoff)',
    'image-size': '2.0.3 override for transitive DoS advisories on <=2.0.2',
  },
}
if (previous.bunAudit) summary.bunAudit = previous.bunAudit

fs.writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`)
console.log(JSON.stringify(summary, null, 2))
if (!summary.allEligible) process.exit(1)