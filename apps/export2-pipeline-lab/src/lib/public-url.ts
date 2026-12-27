/** Resolve a public/ asset URL for Cloudflare Pages subpath deploys. */
export function publicUrl(rel: string): string {
  const trimmed = rel.replace(/^\//, "")
  const base = import.meta.env.BASE_URL ?? "/"
  const root = base.endsWith("/") ? base : `${base}/`
  const origin =
    typeof globalThis.location !== "undefined" && globalThis.location.origin
      ? globalThis.location.origin
      : ""
  if (root.startsWith("http")) {
    return new URL(trimmed, root.endsWith("/") ? root : `${root}/`).href
  }
  return new URL(`${root}${trimmed}`, origin || undefined).href
}