import { existsSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { normalize, join, extname } from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import type { Connect, Plugin } from "vite"
import { defineConfig } from "vite"

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const editorRoot = path.join(rootDir, "public/app")

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".gz": "application/gzip",
}

const ISOLATION_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
} as const

function serveOpenVectorEditor(): Plugin {
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const url = req.url ?? ""
    if (url === "/app") {
      res.statusCode = 302
      res.setHeader("Location", "/app/")
      res.end()
      return
    }
    if (!url.startsWith("/app/")) return next()

    let subpath = url.slice("/app".length) || "/"
    if (subpath.endsWith("/")) subpath += "index.html"
    const safe = normalize(subpath).replace(/^(\.\.(\/|\\|$))+/, "")
    const filePath = join(editorRoot, safe)
    if (!filePath.startsWith(editorRoot) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
      return next()
    }

    for (const [key, value] of Object.entries(ISOLATION_HEADERS)) {
      res.setHeader(key, value)
    }
    const ext = extname(filePath)
    res.setHeader("Content-Type", MIME[ext] ?? "application/octet-stream")
    res.end(readFileSync(filePath))
  }

  return {
    name: "serve-openvector-editor",
    enforce: "pre",
    configureServer(server) {
      server.middlewares.use(serve)
    },
    configurePreviewServer(server) {
      server.middlewares.use(serve)
    },
  }
}

export default defineConfig({
  plugins: [serveOpenVectorEditor(), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  appType: "spa",
  server: {
    headers: { ...ISOLATION_HEADERS },
  },
  preview: {
    headers: { ...ISOLATION_HEADERS },
  },
})