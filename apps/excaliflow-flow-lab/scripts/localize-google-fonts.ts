import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs"
import path from "node:path"

const root = path.join(import.meta.dirname, "../public/excaliflow/fonts/google")
const cssPath = path.join(root, "fonts.css")
let css = readFileSync(cssPath, "utf8")
const woffDir = path.join(root, "woff2")
mkdirSync(woffDir, { recursive: true })

const urlRe = /url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g
const urls = new Set<string>()
for (const m of css.matchAll(urlRe)) urls.add(m[1])

for (const url of urls) {
  const name = path.basename(new URL(url).pathname)
  const dest = path.join(woffDir, name)
  if (!existsSync(dest)) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  }
  css = css.split(url).join(`./woff2/${name}`)
}

writeFileSync(cssPath, css)
console.log(`Localized ${urls.size} woff2 files into fonts/google/woff2/`)