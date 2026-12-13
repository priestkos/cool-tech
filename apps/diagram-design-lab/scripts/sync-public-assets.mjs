#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.join(fileURLToPath(import.meta.url), "..", "..")
const src = path.join(root, "vendor/diagram-design/skills/diagram-design/assets")
const dest = path.join(root, "public/diagram-design/assets")

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true })
  for (const name of fs.readdirSync(from)) {
    const s = path.join(from, name)
    const d = path.join(to, name)
    if (fs.statSync(s).isDirectory()) copyDir(s, d)
    else fs.copyFileSync(s, d)
  }
}

if (!fs.existsSync(src)) {
  console.error("missing vendor assets:", src)
  process.exit(1)
}
fs.rmSync(dest, { recursive: true, force: true })
copyDir(src, dest)
console.log("synced diagram-design assets → public/diagram-design/assets")