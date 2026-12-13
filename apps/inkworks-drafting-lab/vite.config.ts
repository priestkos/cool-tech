import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import type { ServerResponse } from "node:http"
import type { Connect } from "vite"
import { defineConfig, type Plugin, type ResolvedConfig, type ViteDevServer } from "vite"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const kitRoot = path.resolve(__dirname, "upstream/inkworks-kit")
const threeRoot = path.resolve(__dirname, "node_modules/three")

const FONT_LINKS = [
  "_fontsource/geist/400.css",
  "_fontsource/geist/500.css",
  "_fontsource/geist/600.css",
  "_fontsource/geist-mono/400.css",
  "_fontsource/geist-mono/500.css",
  "_fontsource/instrument-serif/400.css",
  "_fontsource/instrument-serif/400-italic.css",
] as const

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".woff2": "font/woff2",
}

function kitIndexHtml(raw: string): string {
  let html = raw
  html = html.replace(/<link rel="preconnect"[^>]*>\s*/g, "")
  html = html.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, "")
  const fontTags = FONT_LINKS.map((href) => `<link rel="stylesheet" href="${href}">`).join("\n")
  html = html.replace("</title>", `</title>\n${fontTags}`)
  html = html.replace(
    /\{ "imports": \{ "three": "\.\/vendor\/three\/three\.module\.js", "three\/addons\/": "\.\/vendor\/three\/addons\/" \} \}/,
    `{ "imports": { "three": "./_three/build/three.module.js", "three/addons/": "./_three/examples/jsm/" } }`,
  )
  return html
}

async function readFileChecked(filePath: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(filePath)
  } catch {
    return null
  }
}

function send(res: ServerResponse, status: number, body: Buffer | string, type?: string) {
  res.statusCode = status
  if (type) res.setHeader("Content-Type", type)
  res.end(body)
}

function inkworksMiddleware(): Connect.NextHandleFunction {
  return async (req, res, next) => {
    const url = req.url?.split("?")[0] ?? ""
    if (!url.startsWith("/inkworks-kit")) return next()

    const pathname = url.replace(/^\/inkworks-kit\/?/, "") || "index.html"

    if (pathname === "index.html" || pathname === "") {
      const raw = await fs.readFile(path.join(kitRoot, "index.html"), "utf8")
      return send(res, 200, kitIndexHtml(raw), MIME[".html"])
    }

    if (pathname.startsWith("_three/")) {
      const rel = pathname.slice("_three/".length)
      const file = path.join(threeRoot, rel)
      if (!file.startsWith(threeRoot)) return send(res, 403, "forbidden")
      const data = await readFileChecked(file)
      if (!data) return send(res, 404, "not found")
      const ext = path.extname(file)
      return send(res, 200, data, MIME[ext] ?? "application/octet-stream")
    }

    if (pathname.startsWith("_fontsource/")) {
      const rel = pathname.slice("_fontsource/".length)
      const parts = rel.split("/")
      if (parts.length < 2) return send(res, 404, "not found")
      const pkg = parts[0] === "geist-mono" || parts[0] === "instrument-serif" ? parts[0] : parts[0]
      const rest = parts.slice(1).join("/")
      const file = path.join(__dirname, "node_modules", "@fontsource", pkg, rest)
      const fontRoot = path.join(__dirname, "node_modules", "@fontsource", pkg)
      if (!file.startsWith(fontRoot)) return send(res, 403, "forbidden")
      const data = await readFileChecked(file)
      if (!data) return send(res, 404, "not found")
      const ext = path.extname(file)
      return send(res, 200, data, MIME[ext] ?? "application/octet-stream")
    }

    const file = path.join(kitRoot, pathname)
    if (!file.startsWith(kitRoot)) return send(res, 403, "forbidden")
    const data = await readFileChecked(file)
    if (!data) return send(res, 404, "not found")
    const ext = path.extname(file)
    return send(res, 200, data, MIME[ext] ?? "application/octet-stream")
  }
}

function attachInkworks(server: ViteDevServer) {
  server.middlewares.use(inkworksMiddleware())
}

function inkworksKitPlugin(): Plugin {
  let config: ResolvedConfig
  return {
    name: "inkworks-kit",
    configResolved(resolved) {
      config = resolved
    },
    configureServer(server) {
      attachInkworks(server)
    },
    async writeBundle() {
      const target = path.resolve(config.root, config.build.outDir, "inkworks-kit")
      await fs.cp(kitRoot, target, { recursive: true })
      await fs.mkdir(path.join(target, "_three"), { recursive: true })
      await fs.cp(path.join(threeRoot, "build"), path.join(target, "_three/build"), { recursive: true })
      await fs.cp(path.join(threeRoot, "examples/jsm"), path.join(target, "_three/examples/jsm"), { recursive: true })
      for (const font of ["geist", "geist-mono", "instrument-serif"]) {
        await fs.cp(path.join(__dirname, "node_modules/@fontsource", font), path.join(target, "_fontsource", font), { recursive: true })
      }
      const html = await fs.readFile(path.join(kitRoot, "index.html"), "utf8")
      await fs.writeFile(path.join(target, "index.html"), kitIndexHtml(html))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), inkworksKitPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    target: "es2022",
  },
})