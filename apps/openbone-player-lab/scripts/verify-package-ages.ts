/**
 * Verify every package in bun.lock was published >= 72h before now.
 */
import { readFileSync } from "node:fs"
import path from "node:path"

const HOURS = 72
const cutoff = new Date(Date.now() - HOURS * 60 * 60 * 1000)
console.log(`Cutoff (now - ${HOURS}h): ${cutoff.toISOString()}`)

const lockPath = path.join(import.meta.dirname, "..", "bun.lock")
const raw = readFileSync(lockPath, "utf8")
const entries = [...raw.matchAll(/"([^"]+)"@([^,\s]+)/g)]
const seen = new Set<string>()
const packages: Array<{ name: string; version: string }> = []
for (const m of entries) {
  const name = m[1]
  const version = m[2].replace(/^npm:/, "").replace(/^\^|~/, "")
  const key = `${name}@${version}`
  if (seen.has(key) || name.startsWith(".") || version.includes("*")) continue
  seen.add(key)
  packages.push({ name, version })
}

const tooNew: Array<{ key: string; published: string }> = []
const failures: string[] = []

for (const { name, version } of packages.sort((a, b) => a.name.localeCompare(b.name))) {
  try {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}/${encodeURIComponent(version)}`)
    if (!res.ok) {
      failures.push(`${name}@${version}: registry ${res.status}`)
      continue
    }
    const data = (await res.json()) as { time?: Record<string, string> }
    const published = data.time?.[version]
    if (!published) {
      failures.push(`${name}@${version}: no time field`)
      continue
    }
    const pub = new Date(published)
    if (pub > cutoff) {
      tooNew.push({ key: `${name}@${version}`, published })
    }
  } catch (e) {
    failures.push(`${name}@${version}: ${e}`)
  }
}

if (failures.length) {
  console.error("Lookup failures:", failures.slice(0, 20))
}

if (tooNew.length) {
  console.error("\nTOO NEW (published after cutoff):")
  for (const t of tooNew) {
    console.error(`  ${t.key} @ ${t.published}`)
  }
  process.exit(1)
}

console.log(`\nOK: ${packages.length} unique packages, all published before cutoff.`)
if (failures.length) process.exit(1)