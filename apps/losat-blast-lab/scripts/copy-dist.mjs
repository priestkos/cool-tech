#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.join(root, "..")
const webDir = path.join(appDir, "web")
const distDir = path.join(appDir, "dist")
const samplesDir = path.join(appDir, "samples")

if (!fs.existsSync(path.join(webDir, "index.html"))) {
  console.error("Missing web/index.html — vendor LOSAT Web build into web/ first.")
  process.exit(1)
}

function rimraf(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src)
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true })
    for (const name of fs.readdirSync(src)) {
      copyRecursive(path.join(src, name), path.join(dest, name))
    }
    return
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.copyFileSync(src, dest)
}

rimraf(distDir)
copyRecursive(webDir, distDir)
if (fs.existsSync(samplesDir)) {
  copyRecursive(samplesDir, path.join(distDir, "samples"))
}

if (!fs.existsSync(path.join(distDir, "index.html"))) {
  console.error("build failed: dist/index.html missing")
  process.exit(1)
}

console.log(`Copied ${webDir} → ${distDir}`)