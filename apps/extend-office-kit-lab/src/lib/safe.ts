const OFFICE_EXTENSIONS = new Set([
  ".docx",
  ".doc",
  ".odt",
  ".xlsx",
  ".pptx",
  ".ppt",
  ".odp",
])

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".")
  if (dot < 0) return ""
  return name.slice(dot).toLowerCase()
}

export function isSupportedOfficeFile(name: string): boolean {
  return OFFICE_EXTENSIONS.has(extensionOf(name))
}

export function formatKindFromName(name: string): "word" | "excel" | "powerpoint" | null {
  const ext = extensionOf(name)
  if (ext === ".docx" || ext === ".doc" || ext === ".odt") return "word"
  if (ext === ".xlsx") return "excel"
  if (ext === ".pptx" || ext === ".ppt" || ext === ".odp") return "powerpoint"
  return null
}

export function isSafeHttpUrl(href: string): boolean {
  try {
    const url = new URL(href)
    return url.protocol === "https:" || url.protocol === "http:"
  } catch {
    return false
  }
}

/** Append parsed SVG markup without using innerHTML on the host. */
export function mountSvgString(container: HTMLElement, svgMarkup: string): void {
  while (container.firstChild) container.removeChild(container.firstChild)
  const doc = new DOMParser().parseFromString(svgMarkup, "image/svg+xml")
  const parseError = doc.querySelector("parsererror")
  if (parseError) return
  const svg = doc.documentElement
  if (svg.localName !== "svg") return
  container.appendChild(document.importNode(svg, true))
}