import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const vendorDir = path.join(rootDir, "vendor", "stained-glass-game-vfx")
const vendorPublic = path.join(vendorDir, "public")

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "stained-glass-vendor-public",
      configureServer(server) {
        server.middlewares.use("/vendor/stained-glass-game-vfx", (req, res, next) => {
          const url = (req.url ?? "/").split("?")[0] ?? "/"
          if (url.endsWith(".html") || url === "/" || url.endsWith(".js") || url.includes("/src/")) {
            next()
            return
          }
          const rel = url.replace(/^\//, "")
          const file = path.join(vendorPublic, rel)
          if (fs.existsSync(file) && fs.statSync(file).isFile()) {
            res.end(fs.readFileSync(file))
            return
          }
          next()
        })
      },
      closeBundle() {
        const out = path.join(rootDir, "dist", "vendor", "stained-glass-game-vfx")
        fs.mkdirSync(out, { recursive: true })
        fs.cpSync(vendorPublic, path.join(out), { recursive: true })
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        lab: path.resolve(rootDir, "index.html"),
        demo: path.resolve(vendorDir, "index.html"),
      },
    },
  },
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