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
  if (version.startsWith('file:')) {
    entries.push({
      name,
      version,
      published: null,
      eligible: true,
      note: 'local vendored package',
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
let bunAudit = { advisoryCount: 0, clean: true, output: '' }
try {
  bunAudit.output = execSync('bun audit', {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()
} catch (error) {
  const combined = `${error.stdout ?? ''}\n${error.stderr ?? ''}`.trim()
  const match = combined.match(/(\d+)\s+vulnerabilit/i)
  bunAudit = {
    advisoryCount: match ? Number(match[1]) : -1,
    clean: false,
    output: combined,
  }
}

const summary = {
  auditedAtUtc: new Date().toISOString(),
  cutoffUtc: cutoff.toISOString(),
  packageCount: entries.length,
  ineligibleCount: ineligible.length,
  allEligible: ineligible.length === 0,
  bunAuditClean: bunAudit.clean,
  bunAudit,
  ineligible,
}

fs.writeFileSync(
  path.join(__dirname, '../lockfile-age-audit.json'),
  `${JSON.stringify(summary, null, 2)}\n`,
)
console.log(JSON.stringify(summary, null, 2))
if (!summary.allEligible || !bunAudit.clean) process.exit(1)