#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.join(fileURLToPath(import.meta.url), "..", "..")
const assetsDir = path.join(root, "public/diagram-design/assets")
const typesFile = path.join(
  root,
  "vendor/diagram-design/skills/diagram-design/references",
)

const TYPE_SLUGS = fs
  .readdirSync(typesFile)
  .filter((f) => f.startsWith("type-") && f.endsWith(".md"))
  .map((f) => f.slice("type-".length, -".md".length))
  .sort()

function variantFor(name) {
  if (name.endsWith("-animated")) return "animated"
  if (name.endsWith("-terminal")) return "terminal"
  if (name.endsWith("-full")) return "full"
  if (name.endsWith("-dark")) return "dark"
  if (name.endsWith("-consultant")) return "consultant"
  return "light"
}

function baseType(filename) {
  const stem = filename.replace(/^example-/, "").replace(/\.html$/, "")
  for (const slug of TYPE_SLUGS) {
    if (stem === slug || stem.startsWith(`${slug}-`)) return slug
  }
  return stem.split("-")[0] ?? stem
}

const files = fs
  .readdirSync(assetsDir)
  .filter((f) => f.startsWith("example-") && f.endsWith(".html"))
  .sort()

const templates = fs
  .readdirSync(assetsDir)
  .filter((f) => f.startsWith("template") && f.endsWith(".html"))
  .sort()

const entries = files.map((file) => {
  const stem = file.replace(/^example-/, "").replace(/\.html$/, "")
  const type = baseType(file)
  return {
    file,
    url: `/diagram-design/assets/${file}`,
    type,
    variant: variantFor(stem),
    stem,
  }
})

const manifest = {
  generatedAtUtc: new Date().toISOString(),
  upstreamCommit: "8a6398c954b61fd98e0a7cfbd4f384ec10e1b7d6",
  typeCount: TYPE_SLUGS.length,
  types: TYPE_SLUGS,
  templates: templates.map((f) => `/diagram-design/assets/${f}`),
  galleryPrimary: TYPE_SLUGS.map((type) => {
    const pick = entries.find((e) => e.type === type && e.variant === "light" && e.stem === type)
    return pick ?? entries.find((e) => e.type === type && e.variant === "light")
  }).filter(Boolean),
  entries,
}

const out = path.join(root, "public/diagram-design/manifest.json")
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`manifest: ${entries.length} examples, ${TYPE_SLUGS.length} types`)