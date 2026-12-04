const ALLOWED_TAGS = new Set([
  "svg",
  "g",
  "path",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "rect",
  "defs",
  "use",
  "title",
  "desc",
  "lineargradient",
  "radialgradient",
  "stop",
  "clippath",
  "mask",
  "symbol",
  "marker",
  "text",
  "tspan",
  "switch",
  "metadata",
])

const REMOVED_TAGS = new Set([
  "script",
  "foreignobject",
  "iframe",
  "image",
  "style",
  "animate",
  "animatetransform",
  "animatemotion",
  "set",
])

function isSafeFragmentHref(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed.startsWith("#")) return false
  const lower = trimmed.toLowerCase()
  return !lower.includes("javascript") && !lower.includes("data:")
}

function scrubAttributes(element: Element): void {
  for (const attr of [...element.attributes]) {
    const name = attr.name.toLowerCase()
    if (name.startsWith("on")) {
      element.removeAttribute(attr.name)
      continue
    }
  }
  for (const attr of [...element.attributes]) {
    const name = attr.name.toLowerCase()
    const isRef = name === "href" || name === "src" || name.endsWith(":href")
    if (!isRef) continue
    if (!isSafeFragmentHref(attr.value)) {
      element.removeAttribute(attr.name)
    }
  }
}

function sanitizeTree(root: Element): void {
  for (const child of [...root.children]) {
    const tag = child.localName.toLowerCase()
    const isHtml =
      child.namespaceURI === "http://www.w3.org/1999/xhtml" ||
      child.namespaceURI === "http://www.w3.org/2000/html"
    if (isHtml || REMOVED_TAGS.has(tag) || !ALLOWED_TAGS.has(tag)) {
      child.remove()
      continue
    }
    scrubAttributes(child)
    sanitizeTree(child)
  }
}

/** Parse and allowlist SVG for safe inline preview (no regex tag filters). */
export function sanitizeSvgMarkup(svg: string): string {
  if (!svg.trimStart().startsWith("<")) return ""

  const doc = new DOMParser().parseFromString(svg, "image/svg+xml")
  if (doc.querySelector("parsererror")) return ""

  const root = doc.documentElement
  if (!root || root.localName.toLowerCase() !== "svg") return ""

  scrubAttributes(root)
  sanitizeTree(root)

  return new XMLSerializer().serializeToString(root)
}

/** Test helper: count script elements after XML parse (no regex on markup). */
export function countSvgScriptElements(svg: string): number {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml")
  if (doc.querySelector("parsererror")) return 0
  let count = 0
  for (const el of doc.getElementsByTagName("*")) {
    if (el.localName.toLowerCase() === "script") count += 1
  }
  return count
}