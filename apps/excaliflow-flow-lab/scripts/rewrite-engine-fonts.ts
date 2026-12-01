import { copyFileSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

const engineDir = path.join(import.meta.dirname, "../public/excaliflow")
const htmlPath = path.join(engineDir, "index.html")
const pristinePath = path.join(engineDir, "index.pristine.html")

const pristine = readFileSync(htmlPath, "utf8")
copyFileSync(htmlPath, pristinePath)

let html = pristine

html = html.replace(
  /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com"[^>]*>\s*/g,
  "",
)
html = html.replace(
  /<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com"[^>]*>\s*/g,
  "",
)
html = html.replace(
  /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]+" rel="stylesheet"\s*\/>/,
  '<link href="./fonts/google/fonts.css" rel="stylesheet" />',
)

html = html.replaceAll(
  "https://esm.sh/@excalidraw/excalidraw@0.18.0/dist/prod/fonts/Excalifont/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2",
  "./fonts/excalidraw/Excalifont-Regular-a88b72a24fb54c9f94e3b5fdaa7481c9.woff2",
)
html = html.replaceAll(
  "https://unpkg.com/@excalidraw/excalidraw@0.17.6/dist/excalidraw-assets/Virgil.woff2",
  "./fonts/excalidraw/Virgil.woff2",
)
html = html.replaceAll(
  "https://unpkg.com/@excalidraw/excalidraw@0.17.6/dist/excalidraw-assets/Cascadia.woff2",
  "./fonts/excalidraw/Cascadia.woff2",
)

const bad = [
  "esm.sh",
  "unpkg.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "https://",
].filter((token) => {
  if (token === "https://") {
    return /https:\/\/(?!www\.w3\.org)/.test(html)
  }
  return html.includes(token)
})

if (bad.length) {
  throw new Error(`Engine still references external hosts: ${bad.join(", ")}`)
}

writeFileSync(htmlPath, html)
console.log("Rewrote public/excaliflow/index.html for offline fonts.")