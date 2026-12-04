import fs from "node:fs"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import type { Plugin } from "vite"
import { defineConfig } from "vite"
import { resolveVendorStatic } from "./src/lib/vendor-static.ts"

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const vendorRoot = path.join(rootDir, "vendor", "directed-ocean")

function vendorDirectedOcean(): Plugin {
  const serve = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const resolved = resolveVendorStatic(vendorRoot, req.url)
    switch (resolved.action) {
      case "next":
        next()
        return
      case "not-found":
        res.statusCode = 404
        res.end("Not found")
        return
      case "file":
        res.setHeader("Content-Type", resolved.contentType)
        res.end(fs.readFileSync(resolved.file))
        return
      default: {
        const unreachable: never = resolved
        throw new Error(`Unhandled vendor static action: ${String(unreachable)}`)
      }
    }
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
