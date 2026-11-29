const FORBIDDEN_NORMALIZED = new Set(["cloudflareinsights.com", "static.cloudflareinsights.com"])

export function normalizedHostname(hostname) {
  const lower = String(hostname).toLowerCase()
  return lower.startsWith("www.") ? lower.slice(4) : lower
}

export function isForbiddenInsightsHostname(hostname) {
  return FORBIDDEN_NORMALIZED.has(normalizedHostname(hostname))
}

/** @param {string} html */
export function assertNoForbiddenInsightsScriptSrc(html) {
  const tagPattern = /<script\b([^>]*)>/gi
  let match
  while ((match = tagPattern.exec(html)) !== null) {
    const attrs = match[1]
    const srcMatch = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)
    if (!srcMatch) continue
    const src = srcMatch[1] ?? srcMatch[2] ?? srcMatch[3]
    let hostname
    try {
      hostname = new URL(src, "https://invalid.example/").hostname
    } catch {
      throw new Error(`Invalid script src URL in editor index.html: ${src}`)
    }
    if (isForbiddenInsightsHostname(hostname)) {
      throw new Error(
        `Cloudflare Insights beacon still present in editor index.html (host ${hostname})`,
      )
    }
  }
}