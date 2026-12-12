export function createSvgPreviewUrl(svg: string): string | null {
  const root = /^\s*<svg(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>/.exec(svg)
  if (!root) return null

  const attributes = root[1].matchAll(/\s+([^\s=/"']+)\s*=\s*(?:"[^"]*"|'[^']*')/g)
  const hasNamespace = Array.from(attributes).some(([, name]) => name === "xmlns")
  const image = hasNamespace ? svg : svg.replace(/^(\s*<svg)/, '$1 xmlns="http://www.w3.org/2000/svg"')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(image)}`
}
