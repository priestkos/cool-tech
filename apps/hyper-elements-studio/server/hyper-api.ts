import { randomBytes, timingSafeEqual } from "node:crypto"
import {
  ElementsError,
  formatDiagnostics,
  outline,
  render,
  validate,
} from "@hyper-elements/react"
import { renderImage } from "@hyper-elements/react/image"
import { renderPdf } from "@hyper-elements/react/pdf"
import type { IncomingMessage, ServerResponse } from "node:http"
import type { Connect } from "vite"
import { loadStudioAssets } from "./assets.ts"
import { buildTree } from "./card-tree.tsx"
import {
  DEFAULT_DRAFT,
  type CardDraft,
  type StudioRoot,
} from "../shared/card-draft.ts"

type StudioRequest =
  | { action: "validate"; draft: CardDraft; root?: StudioRoot }
  | { action: "outline"; draft: CardDraft; root?: StudioRoot }
  | { action: "render"; draft: CardDraft; root: "email" | "page" }
  | { action: "pdf"; draft: CardDraft }
  | { action: "image"; draft: CardDraft; format?: "png" | "svg" }

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status
  res.setHeader("Content-Type", "application/json")
  res.end(JSON.stringify(data))
}

const MAX_BODY_BYTES = 1024 * 1024
const MAX_BODY_MS = 30_000
const MAX_ACTIVE_REQUESTS = 4
class BodyTooLarge extends Error {}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const bytes = chunk as Buffer
    length += bytes.length
    if (length > MAX_BODY_BYTES) {
      req.pause()
      throw new BodyTooLarge("Request body too large")
    }
    chunks.push(bytes)
  }
  const raw = Buffer.concat(chunks).toString("utf8")
  return raw ? (JSON.parse(raw) as unknown) : {}
}

function parseDraft(raw: unknown): CardDraft {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_DRAFT
  }
  const d = raw as Record<string, unknown>
  return {
    heading: typeof d.heading === "string" ? d.heading : DEFAULT_DRAFT.heading,
    body: typeof d.body === "string" ? d.body : DEFAULT_DRAFT.body,
    buttonLabel:
      typeof d.buttonLabel === "string"
        ? d.buttonLabel
        : DEFAULT_DRAFT.buttonLabel,
    buttonHref:
      typeof d.buttonHref === "string" ? d.buttonHref : DEFAULT_DRAFT.buttonHref,
    plantLayoutError: Boolean(d.plantLayoutError),
    plantEmailFix: Boolean(d.plantEmailFix),
  }
}

function errorPayload(error: unknown) {
  if (error instanceof ElementsError) {
    return {
      ok: false as const,
      message: formatDiagnostics(error.diagnostics),
      diagnostics: error.diagnostics,
    }
  }
  if (error instanceof Error) {
    return { ok: false as const, message: error.message, diagnostics: [] }
  }
  return { ok: false as const, message: "Unknown error", diagnostics: [] }
}

function resolveRoot(body: StudioRequest): StudioRoot {
  switch (body.action) {
    case "pdf":
      return "document"
    case "image":
      return "canvas"
    case "render":
      return body.root
    case "validate":
    case "outline":
      return body.root ?? "email"
    default: {
      const _never: never = body
      return _never
    }
  }
}

async function handleStudio(body: StudioRequest) {
  const root = resolveRoot(body)

  const draft = "draft" in body ? parseDraft(body.draft) : DEFAULT_DRAFT
  const tree = buildTree(root, draft)
  const assets = await loadStudioAssets()

  switch (body.action) {
    case "validate": {
      const result = validate(tree)
      const diagnostics = [...result.diagnostics]
      if (root === "email" && result.valid) {
        try {
          const rendered = await render(tree)
          diagnostics.push(...rendered.diagnostics)
        } catch {
          /* render errors are already in validate when invalid */
        }
      }
      const seen = new Set<string>()
      const merged = diagnostics.filter((d) => {
        const key = `${d.code}:${d.path}`
        if (seen.has(key)) {
          return false
        }
        seen.add(key)
        return true
      })
      return { ok: true, valid: result.valid, diagnostics: merged }
    }
    case "outline": {
      const text = outline(tree)
      return { ok: true, outline: text }
    }
    case "render": {
      try {
        const result = await render(tree)
        return {
          ok: true,
          html: result.html,
          text: result.text,
          diagnostics: result.diagnostics,
        }
      } catch (error) {
        return errorPayload(error)
      }
    }
    case "pdf": {
      const doc = buildTree("document", draft)
      const result = await renderPdf(doc, {
        fonts: assets.fonts,
        images: assets.images,
      })
      return {
        ok: true,
        pdfBase64: Buffer.from(result.pdf).toString("base64"),
        diagnostics: result.diagnostics,
      }
    }
    case "image": {
      const canvas = buildTree("canvas", draft)
      const format = body.format ?? "png"
      const result = await renderImage(canvas, {
        fonts: assets.fonts,
        images: assets.images,
        format,
        scale: 2,
      })
      return {
        ok: true,
        format,
        imageBase64: Buffer.from(result.image).toString("base64"),
        width: result.width,
        height: result.height,
        diagnostics: result.diagnostics,
      }
    }
    default: {
      const _never: never = body
      throw new Error(`Unknown action: ${(_never as StudioRequest).action}`)
    }
  }
}

export function createHyperApiMiddleware(token = randomBytes(32).toString("hex")): Connect.NextHandleFunction {
  let activeRequests = 0
  const requests: number[] = []
  const MAX_REQUESTS_PER_MINUTE = 120
  return async (req, res, next) => {
    const url = req.url ?? ""
    if (!url.startsWith("/api/studio")) {
      next()
      return
    }
    const host = req.headers.host ?? ""
    const origin = req.headers.origin
    let validHost = false
    try {
      const parsed = new URL(`http://${host}`)
      validHost = parsed.host === host && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)
    } catch { /* reject */ }
    if (!validHost || (origin && origin !== `http://${host}`)) {
      sendJson(res, 403, { ok: false, message: "Forbidden" })
      return
    }
    if (req.method === "GET" && url === "/api/studio/token") {
      res.setHeader("cache-control", "no-store")
      sendJson(res, 200, { token })
      return
    }
    if (req.method !== "POST") {
      sendJson(res, 405, { ok: false, message: "POST required" })
      return
    }
    if (req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
      sendJson(res, 415, { ok: false, message: "Expected application/json" })
      return
    }
    const supplied = req.headers["x-studio-token"]
    if (typeof supplied !== "string" || !/^[0-9a-f]{64}$/.test(supplied) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(token))) {
      sendJson(res, 403, { ok: false, message: "Invalid session token" })
      return
    }
    const now = Date.now()
    while (requests.length && requests[0]! <= now - 60_000) requests.shift()
    if (activeRequests >= MAX_ACTIVE_REQUESTS || requests.length >= MAX_REQUESTS_PER_MINUTE) {
      sendJson(res, 429, { ok: false, message: "Studio is busy" })
      return
    }
    requests.push(now)
    activeRequests++
    const bodyTimer = setTimeout(() => req.destroy(), MAX_BODY_MS)
    try {
      const parsed = (await readJsonBody(req)) as StudioRequest
      clearTimeout(bodyTimer)
      const payload = await handleStudio(parsed)
      sendJson(res, 200, payload)
    } catch (error) {
      if (error instanceof BodyTooLarge) res.setHeader("connection", "close")
      sendJson(res, error instanceof BodyTooLarge ? 413 : 422, errorPayload(error))
    } finally {
      clearTimeout(bodyTimer)
      activeRequests--
    }
  }
}
