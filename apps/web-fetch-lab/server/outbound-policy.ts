import type { FetchFunction } from "@ai-sdk/provider-utils"
import { FIXTURE_HOST } from "./constants"

export const MAX_DOWNLOAD_BYTES = 1024 * 1024
export const DOWNLOAD_TIMEOUT_MS = 10_000

// Configuration belongs to the server operator, never to an API request. Exact
// hostnames avoid silently trusting every subdomain of a configured site.
const defaults = ["ai-sdk.dev", "example.com", FIXTURE_HOST, "attacker.example"]
const configured = process.env.WEB_FETCH_LAB_ALLOWED_DOMAINS
export const allowedHosts = new Set((configured === undefined ? defaults : configured.split(","))
  .map((host) => host.trim().toLowerCase().replace(/\.$/, ""))
  .filter(Boolean))

// A narrowly scoped operator opt-in for trusted local development services.
// This is not controlled by an HTTP client and never enables other local ports.
const localOrigin = process.env.WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN
export function trustedLocalOrigin(): string | undefined {
  if (!localOrigin) return undefined
  try {
    const url = new URL(localOrigin)
    if (url.protocol === "http:" && url.hostname === "127.0.0.1" && url.port && url.origin === localOrigin) return localOrigin
  } catch { /* invalid operator configuration */ }
  throw new Error("WEB_FETCH_LAB_TRUSTED_LOCAL_ORIGIN must be an http://127.0.0.1:PORT origin")
}

export function isAllowedUrl(input: string): boolean {
  try {
    const url = new URL(input)
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return false
    const host = url.hostname.toLowerCase().replace(/\.$/, "")
    if (!allowedHosts.has(host)) return false
    if (host === "127.0.0.1") return url.origin === trustedLocalOrigin()
    return !url.port
  } catch { return false }
}

// Bound and cancel every transport response before handing it to either the
// raw fetch or the SDK. The deadline covers headers and body, even if a custom
// transport does not propagate aborts while reading.
export function boundedFetch(transport: FetchFunction, useFixtureTransport = false): FetchFunction {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : input.toString()
    if (!isAllowedUrl(url)) throw new Error("URL is not allowed by server policy")
    const host = new URL(url).hostname.toLowerCase().replace(/\.$/, "")
    if ((host === FIXTURE_HOST || host === "attacker.example") && !useFixtureTransport) {
      throw new Error("Fixture transport is required for simulated hosts")
    }
    const controller = new AbortController()
    const external = input instanceof Request ? input.signal : init?.signal
    const signal = external ? AbortSignal.any([controller.signal, external]) : controller.signal
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let abortListener: (() => void) | undefined
    const stopped = new Promise<never>((_, reject) => {
      abortListener = () => reject(signal.reason ?? new Error("Download aborted"))
      if (signal.aborted) abortListener()
      else signal.addEventListener("abort", abortListener, { once: true })
      timer = setTimeout(() => controller.abort(new Error("Download timed out")), DOWNLOAD_TIMEOUT_MS)
    })
    try {
      return await Promise.race([stopped, (async () => {
        const response = await transport(input, { ...init, signal, redirect: "error" })
        if (signal.aborted) { void response.body?.cancel(); throw signal.reason }
        if (response.status >= 300 && response.status < 400) {
          void response.body?.cancel()
          throw new Error("Redirects are disabled")
        }
        const length = Number(response.headers.get("content-length"))
        if (Number.isFinite(length) && length > MAX_DOWNLOAD_BYTES) {
          void response.body?.cancel()
          throw new Error("Response too large")
        }
        if (!response.body) return response
        reader = response.body.getReader()
        const chunks: Uint8Array[] = []
        let size = 0
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          size += value.byteLength
          if (size > MAX_DOWNLOAD_BYTES) throw new Error("Response too large")
          chunks.push(new Uint8Array(value))
        }
        const bytes = new Uint8Array(size)
        let offset = 0
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
        const headers = new Headers(response.headers)
        headers.delete("content-encoding")
        headers.delete("content-length")
        return new Response([204, 205, 304].includes(response.status) ? null : bytes, { status: response.status, statusText: response.statusText, headers })
      })()])
    } finally {
      if (timer) clearTimeout(timer)
      if (abortListener) signal.removeEventListener("abort", abortListener)
      controller.abort()
      if (reader) void reader.cancel().catch(() => {})
    }
  }
}
