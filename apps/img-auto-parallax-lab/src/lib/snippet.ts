export type SnippetOptions = {
  src: string
  alt?: string
  srcDepth?: string | null
  trigger: string
  strength: number
  focusBlur: number
  renderer?: string
  layer?: string
  model?: string
}

export function formatParallaxSnippet(options: SnippetOptions): string {
  const attrs: string[] = [
    `src="${options.src}"`,
    `alt="${options.alt ?? ""}"`,
  ]
  if (options.srcDepth) attrs.push(`src-depth="${options.srcDepth}"`)
  if (options.renderer) attrs.push(`renderer="${options.renderer}"`)
  if (options.layer) attrs.push(`layer="${options.layer}"`)
  if (options.model) attrs.push(`model="${options.model}"`)
  if (options.trigger) attrs.push(`trigger="${options.trigger}"`)
  attrs.push(`strength="${options.strength.toFixed(3)}"`)
  if (options.focusBlur > 0) attrs.push(`focus-blur="${options.focusBlur.toFixed(2)}"`)
  return `<img-auto-parallax ${attrs.join(" ")}></img-auto-parallax>`
}