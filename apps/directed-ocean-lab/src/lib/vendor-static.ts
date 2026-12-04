import fs from "node:fs"
import path from "node:path"

export const VENDOR_URL_PREFIX = "/vendor/directed-ocean"

const VENDOR_MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json",
  ".md": "text/markdown; charset=utf-8",
}

export type VendorStaticResolution =
  | { action: "next" }
  | { action: "not-found" }
  | { action: "file"; file: string; contentType: string }

export function resolveVendorStatic(
  vendorRoot: string,
  requestUrl: string | undefined,
): VendorStaticResolution {
  if (!requestUrl?.startsWith(VENDOR_URL_PREFIX)) return { action: "next" }
  const pathname = new URL(requestUrl, "http://127.0.0.1").pathname
  let rel = decodeURIComponent(pathname.slice(VENDOR_URL_PREFIX.length) || "/")
  if (rel === "/" || rel === "") rel = "/index.html"
  const file = path.normalize(path.join(vendorRoot, rel))
  if (!file.startsWith(vendorRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    return { action: "not-found" }
  }
  const contentType = VENDOR_MIME[path.extname(file)] ?? "application/octet-stream"
  return { action: "file", file, contentType }
}
