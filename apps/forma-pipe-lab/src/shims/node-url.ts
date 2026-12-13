export function fileURLToPath(url: string | URL): string {
  const href = typeof url === "string" ? url : url.href
  if (href.startsWith("file://")) {
    return decodeURIComponent(href.slice("file://".length))
  }
  return href
}