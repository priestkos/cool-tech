import { copyFile, cp, mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const appRoot = join(__dirname, "..")
const source = process.env.OPENVECTOR_DIST_APP ?? join("/tmp/openvector-src/openvector-0.1.6-source/web/dist/app")
const dest = join(appRoot, "public/app")

await mkdir(dest, { recursive: true })
await cp(source, dest, { recursive: true, force: true })

const indexPath = join(dest, "index.html")
let html = await readFile(indexPath, "utf8")
html = html.replace(/\s*<script defer src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js"[^>]*><\/script>\s*/i, "\n")
if (html.includes("cloudflareinsights.com")) {
  throw new Error("Cloudflare Insights beacon still present in editor index.html")
}
if (!html.includes("lab-host.js")) {
  html = html.replace(
    /<script type="module" src="openvector\.js"><\/script>/,
    '<script type="module" src="openvector.js"></script>\n  <script type="module" src="lab-host.js"></script>',
  )
}
await writeFile(indexPath, html)

const headers = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/app/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp

/app/engine/*
  Cache-Control: public, max-age=31536000, immutable
`
await writeFile(join(appRoot, "public/_headers"), headers)
console.log("Synced official editor dist to public/app (beacon stripped)")