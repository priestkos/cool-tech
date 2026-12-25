#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const outDir = path.join(root, "public", "samples")
fs.mkdirSync(outDir, { recursive: true })

const samples = [
  {
    url: "https://raw.githubusercontent.com/extend-hq/react-xlsx/v0.27.0/apps/playground/public/examples/crazy-chart-zoo-subtypes.xlsx",
    file: "crazy-chart-zoo-subtypes.xlsx",
  },
  {
    url: "https://raw.githubusercontent.com/extend-hq/react-pptx/v0.8.0/apps/playground/public/samples/generative-ai.pptx",
    file: "generative-ai.pptx",
  },
]

for (const { url, file } of samples) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed ${url}: ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const dest = path.join(outDir, file)
  fs.writeFileSync(dest, buf)
  console.log(`Wrote ${dest} (${buf.length} bytes)`)
}