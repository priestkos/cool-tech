import { readFile } from "node:fs/promises"
import path from "node:path"
import { MAX_UPLOAD_BYTES, type SlicerOptions } from "../src/constants"
import { GALLERY_DIR, GALLERY_JSON } from "./paths"
import { readJobFile, runSlicer } from "./slicer"

const port = Number(process.env.SPRITE_STACK_STUDIO_API_PORT ?? "3924")

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  })
}

const IMAGE_TYPES = new Set(["image/png", "image/webp"])
// JSON base64 adds one third to the upload; reserve 64 KiB for metadata.
const MAX_REQUEST_BYTES = Math.ceil(MAX_UPLOAD_BYTES / 3) * 4 + 64 * 1024
const MAX_ACTIVE_JOBS = 2
const MAX_IMAGE_PIXELS = 4_000_000
const MAX_IMAGE_SIDE = 4096
const MAX_REQUEST_MS = 30_000
const MAX_REQUESTS_PER_MINUTE = 60
let activeJobs = 0
const requestTimes: number[] = []

function imageSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && bytes.toString("ascii", 12, 16) === "IHDR") {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
  }
  if (bytes.length >= 30 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    const kind = bytes.toString("ascii", 12, 16)
    if (kind === "VP8X") return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) }
    if (kind === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff }
    if (kind === "VP8L" && bytes[20] === 0x2f) {
      const n = bytes.readUInt32LE(21)
      return { width: (n & 0x3fff) + 1, height: ((n >>> 14) & 0x3fff) + 1 }
    }
  }
  return null
}

async function readBody(request: Request): Promise<Uint8Array | null> {
  const reader = request.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let length = 0
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; void reader.cancel() }, MAX_REQUEST_MS)
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > MAX_REQUEST_BYTES) {
        await reader.cancel().catch(() => {})
        return null
      }
      chunks.push(value)
    }
  } finally { clearTimeout(timer); reader.releaseLock() }
  if (timedOut) return null
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return bytes
}

function isLoopbackHost(value: string): boolean {
  try {
    const url = new URL(`http://${value}`)
    return !url.username && !url.password && url.host.toLowerCase() === value.toLowerCase() && (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
  } catch { return false }
}

function isLoopbackOrigin(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === "http:" || url.protocol === "https:") && url.origin === value && isLoopbackHost(url.host)
  } catch { return false }
}

function parseOptions(form: FormData): SlicerOptions {
  const slicesRaw = form.get("slices")
  const coloursRaw = form.get("colours")
  let slices: number | null | undefined
  if (slicesRaw === null || slicesRaw === "") {
    slices = undefined
  } else {
    const n = Number(slicesRaw)
    slices = Number.isFinite(n) ? n : undefined
  }
  const colours = coloursRaw === null || coloursRaw === "" ? undefined : Number(coloursRaw)
  return {
    slices,
    round: form.get("round") === "true",
    colours: Number.isFinite(colours) ? colours : undefined,
    order: (form.get("order") as "auto" | "reading") || undefined,
    sideNose: (form.get("sideNose") as "left" | "right") || undefined,
    shade: form.get("shade") ? Number(form.get("shade")) : undefined,
    preview: form.get("preview") === "true",
    normals: form.get("normals") === "true",
    emissive: form.get("emissive") === "true",
  }
}

export async function handleRequest(request: Request) {
    const { pathname } = new URL(request.url)

    if (request.method === "GET" && pathname === "/api/health") {
      return json({ ok: true })
    }

    if (request.method === "GET" && pathname === "/gallery-data/manifest.json") {
      try {
        const body = await readFile(GALLERY_JSON, "utf-8")
        return new Response(body, { headers: { "content-type": "application/json" } })
      } catch {
        return json({ items: [] })
      }
    }

    if (request.method === "GET" && pathname.startsWith("/gallery-data/assets/")) {
      const rel = pathname.slice("/gallery-data/assets/".length)
      const filePath = path.join(GALLERY_DIR, rel)
      if (!filePath.startsWith(GALLERY_DIR)) return new Response("Forbidden", { status: 403 })
      const file = Bun.file(filePath)
      if (!(await file.exists())) return new Response("Not found", { status: 404 })
      return new Response(file)
    }

    if (request.method === "GET" && pathname.startsWith("/viewer-embed/gallery/")) {
      const rel = pathname.slice("/viewer-embed/gallery/".length)
      if (!rel || rel.includes("..")) return new Response("Not found", { status: 404 })
      const htmlPath = path.join(GALLERY_DIR, rel)
      const file = Bun.file(htmlPath)
      if (!(await file.exists())) return new Response("Not found", { status: 404 })
      return new Response(file, { headers: { "content-type": "text/html; charset=utf-8" } })
    }

    if (request.method === "GET" && pathname.startsWith("/viewer-embed/job/")) {
      const parts = pathname.split("/")
      const jobId = parts[3]
      const kind = parts[4]
      if (!jobId || kind !== "viewer.html") return new Response("Not found", { status: 404 })
      const result = await readJobFile(jobId, "html")
      if (!result) return new Response("Not found", { status: 404 })
      return new Response(Uint8Array.from(result.bytes), { headers: { "content-type": "text/html; charset=utf-8" } })
    }

    if (request.method === "GET" && pathname.startsWith("/api/job/")) {
      const parts = pathname.split("/")
      const jobId = parts[3]
      const asset = parts[4]
      if (!jobId) return new Response("Not found", { status: 404 })
      const kind = asset === "strip.png" ? "strip" : asset === "sheet.png" ? "sheet" : null
      if (!kind) return new Response("Not found", { status: 404 })
      const result = await readJobFile(jobId, kind)
      if (!result) return new Response("Not found", { status: 404 })
      return new Response(Uint8Array.from(result.bytes), {
        headers: { "content-type": "image/png", "cache-control": "no-store" },
      })
    }

    if (request.method === "POST" && pathname === "/api/slice") {
      const host = request.headers.get("host") ?? ""
      const origin = request.headers.get("origin")
      if (!isLoopbackHost(host) || (origin && !isLoopbackOrigin(origin))) {
        return json({ error: "Forbidden" }, 403)
      }
      if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
        return json({ error: "Expected application/json" }, 415)
      }
      const now = Date.now()
      while (requestTimes.length && requestTimes[0]! <= now - 60_000) requestTimes.shift()
      if (requestTimes.length >= MAX_REQUESTS_PER_MINUTE || activeJobs >= MAX_ACTIVE_JOBS) return json({ error: "Slicer is busy" }, 429)
      requestTimes.push(now)
      activeJobs++
      try {
        const body = await readBody(request)
        if (!body) return json({ error: "Request too large" }, 413)
        let payload: { name?: unknown; type?: unknown; data?: unknown; options?: unknown }
        try { payload = JSON.parse(new TextDecoder().decode(body)) }
        catch { return json({ error: "Invalid JSON" }, 400) }
        if (!payload || typeof payload.name !== "string" || typeof payload.type !== "string" || typeof payload.data !== "string" || !payload.options || typeof payload.options !== "object" || Array.isArray(payload.options)) {
          return json({ error: "Invalid upload" }, 400)
        }
        if (!IMAGE_TYPES.has(payload.type) || !/\.(png|webp)$/i.test(payload.name)) {
          return json({ error: "Only PNG or WebP images are accepted" }, 415)
        }
        if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(payload.data)) return json({ error: "Invalid base64" }, 400)
        const bytes = Buffer.from(payload.data, "base64")
        if (bytes.length > MAX_UPLOAD_BYTES) return json({ error: "File too large" }, 413)
        const size = imageSize(bytes)
        if (!size) return json({ error: "Invalid image header" }, 400)
        if (!size.width || !size.height || size.width > MAX_IMAGE_SIDE || size.height > MAX_IMAGE_SIDE || size.width * size.height > MAX_IMAGE_PIXELS) return json({ error: "Image dimensions too large" }, 413)
        const form = new FormData()
        for (const [key, value] of Object.entries(payload.options)) {
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") form.set(key, String(value))
        }
        const options = parseOptions(form)
        if ((options.slices !== undefined && (!Number.isInteger(options.slices) || options.slices! < 0 || options.slices! > 128)) ||
            (options.colours !== undefined && (!Number.isInteger(options.colours) || options.colours < 0 || options.colours > 256)) ||
            (options.shade !== undefined && (!Number.isFinite(options.shade) || options.shade < 0 || options.shade > 1)) ||
            (options.order !== undefined && !["auto", "reading"].includes(options.order)) ||
            (options.sideNose !== undefined && !["left", "right"].includes(options.sideNose))) {
          return json({ error: "Invalid slicer options" }, 400)
        }
        const { jobId } = await runSlicer(bytes, payload.name, options)
        return json({
          jobId,
          title: payload.name.replace(/\.[^.]+$/, ""),
          viewerUrl: `/viewer-embed/job/${jobId}/viewer.html`,
          stripUrl: `/api/job/${jobId}/strip.png`,
          sheetUrl: `/api/job/${jobId}/sheet.png`,
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : "Slicer error"
        return json({ error: message }, 500)
      } finally { activeJobs-- }
    }

    return new Response("Not found", { status: 404 })
}

if (import.meta.main) {
  Bun.serve({ hostname: "127.0.0.1", port, fetch: handleRequest })
  console.log(`Sprite Stack Studio API on http://localhost:${port}`)
}