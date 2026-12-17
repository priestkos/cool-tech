#!/usr/bin/env node
/**
 * Fail when bundled app source uses root-absolute paths to files that live in that app's `public/`.
 * API routes (/api/...), dev proxies (/viewer/...), and external URLs are ignored.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const APPS = path.join(ROOT, "apps")

const SOURCE_DIRS = ["src", "lib"]
const SOURCE_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".svelte", ".vue"])

/** @type {RegExp[]} */
const PATTERNS = [
  /\bfetch\s*\(\s*([`'"])(\/[^`'"]+)\1/g,
  /\bfetch\s*\(\s*`(\/[^`$][^`]*)`/g,
  /\bsrc\s*=\s*\{?\s*([`'"])(\/[^`'"]+)\1/g,
  /\bsrc\s*=\s*\{?\s*`(\/[^`$][^`]*)`/g,
  /\bhref\s*=\s*\{?\s*([`'"])(\/[^`'"]+)\1/g,
  /\bimageUrl\s*:\s*([`'"])(\/[^`'"]+)\1/g,
  /\burl\s*:\s*([`'"])(\/[^`'"]+)\1/g,
  /\bpath\s*:\s*([`'"])(\/[^`'"]+)\1/g,
  /\bnew\s+URL\s*\(\s*([`'"])(\/[^`'"]+)\1/g,
]

const ALLOW_PREFIXES = ["/api/", "/viewer/", "/lab/api/"]
const ALLOW_EXACT = new Set(["/tmp"])

function isAllowedPublicPath(pathname) {
  if (ALLOW_EXACT.has(pathname)) return true
  if (pathname.startsWith("http://") || pathname.startsWith("https://")) return true
  if (ALLOW_PREFIXES.some((p) => pathname.startsWith(p))) return true
  if (pathname.startsWith("/@") || pathname.startsWith("/__")) return true
  return false
}

function publicFileExists(appDir, pathname) {
  const rel = pathname.replace(/^\//, "")
  const candidate = path.join(appDir, "public", rel)
  if (fs.existsSync(candidate)) return true
  const noExt = rel.replace(/\.[^.]+$/, "")
  if (fs.existsSync(path.join(appDir, "public", `${noExt}.html`))) return true
  if (fs.existsSync(path.join(appDir, "public", noExt, "index.html"))) return true
  return false
}

function* walkSourceFiles(dir) {
  if (!fs.existsSync(dir)) return
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const st = fs.statSync(full)
    if (st.isDirectory()) {
      if (name === "vendor" || name === "node_modules" || name === "dist") continue
      yield* walkSourceFiles(full)
    } else if (SOURCE_EXT.has(path.extname(name))) {
      yield full
    }
  }
}

function lineAndCol(content, index) {
  const before = content.slice(0, index)
  const line = before.split("\n").length
  const col = before.length - before.lastIndexOf("\n")
  return { line, col }
}

export function scanApp(appDir, slug) {
  const hits = []
  for (const sub of SOURCE_DIRS) {
    for (const file of walkSourceFiles(path.join(appDir, sub))) {
      const relFile = path.relative(ROOT, file)
      if (relFile.includes(".test.") || relFile.includes(".spec.")) continue
      const content = fs.readFileSync(file, "utf8")
      for (const re of PATTERNS) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(content))) {
          const pathname = m[2] ?? m[1]
          if (!pathname.startsWith("/")) continue
          if (isAllowedPublicPath(pathname)) continue
          if (pathname.includes("${")) continue
          if (!publicFileExists(appDir, pathname)) continue
          const { line, col } = lineAndCol(content, m.index)
          hits.push({ slug, file: relFile, line, col, pathname, snippet: m[0].slice(0, 80) })
        }
      }
    }
  }
  return hits
}

export function checkAppBasePaths() {
  const all = []
  for (const slug of fs.readdirSync(APPS)) {
    const appDir = path.join(APPS, slug)
    if (!fs.statSync(appDir).isDirectory()) continue
    all.push(...scanApp(appDir, slug))
  }
  return all
}

function main() {
  const violations = checkAppBasePaths()
  if (!violations.length) {
    console.log("check-app-base-paths: ok")
    return
  }
  console.error("Root-absolute public asset paths (use import.meta.env.BASE_URL):\n")
  for (const v of violations) {
    console.error(`  ${v.slug} ${v.file}:${v.line}:${v.col} ${v.pathname}`)
  }
  process.exit(1)
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isMain) main()