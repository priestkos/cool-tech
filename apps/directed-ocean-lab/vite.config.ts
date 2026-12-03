import fs from "node:fs"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import type { Plugin } from "vite"
import { defineConfig } from "vite"

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const vendorRoot = path.join(rootDir, "vendor", "directed-ocean")
const vendorUrlPrefix = "/vendor/directed-ocean"

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json",
  ".md": "text/markdown; charset=utf-8",
}

function vendorDirectedOcean(): Plugin {
  const serve = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith(vendorUrlPrefix)) return next()
    const pathname = new URL(req.url, "http://127.0.0.1").pathname
    let rel = decodeURIComponent(pathname.slice(vendorUrlPrefix.length) || "/")
    if (rel === "/" || rel === "") rel = "/index.html"
    const file = path.normalize(path.join(vendorRoot, rel))
    if (!file.startsWith(vendorRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404
      res.end("Not found")
      return
    }
    res.setHeader("Content-Type", MIME[path.extname(file)] ?? "application/octet-stream")
    res.end(fs.readFileSync(file))
  }

  return {
    name: "directed-ocean-vendor-static",
    configureServer(server) {
      server.middlewares.use(serve)
    },
    configurePreviewServer(server) {
      server.middlewares.use(serve)
    },
    closeBundle() {
      const out = path.join(rootDir, "dist", "vendor", "directed-ocean")
      fs.mkdirSync(path.dirname(out), { recursive: true })
      fs.cpSync(vendorRoot, out, { recursive: true })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), vendorDirectedOcean()],
  server: {
    host: "127.0.0.1",
  },
  preview: {
    host: "127.0.0.1",
  },
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
})