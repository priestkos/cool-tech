import type { LabPreset } from './presets.ts'

const DATA_BLOCK = 'data-text-block'

/** Build / update capture DOM without innerHTML (CodeQL-safe). */
export function syncSourceFromPreset(
  root: HTMLElement,
  preset: LabPreset,
  paragraphText: string,
  fontSizePx: number,
  color: string,
): void {
  root.replaceChildren()
  root.style.background = '#0c1218'
  root.style.width = `${preset.width}px`
  root.style.fontFamily = 'ui-sans-serif, system-ui, sans-serif'
  root.style.fontSize = `${fontSizePx}px`
  root.style.color = color
  root.style.lineHeight = '1.35'
  root.style.padding = '16px'
  root.style.boxSizing = 'border-box'

  for (const block of preset.blocks) {
    if (block.isRect && block.tag === 'div') {
      const panel = document.createElement('div')
      panel.dataset.textRect = ''
      if (block.className) panel.className = block.className
      if (block.depth != null) panel.dataset.textDepth = String(block.depth)
      panel.style.background = 'rgba(30, 40, 60, 0.92)'
      panel.style.borderRadius = '12px'
      panel.style.padding = '12px 14px'
      root.append(panel)
      continue
    }
    const el = document.createElement(block.tag)
    el.dataset.textBlock = ''
    if (block.className) el.className = block.className
    if (block.depth != null) el.dataset.textDepth = String(block.depth)
    const text = block.tag === 'p' && preset.id === 'paragraph' ? paragraphText : block.text
    el.textContent = text
    el.style.color = color
    el.style.opacity = '1'
    root.append(el)
  }

  if (preset.inlineSvg) {
    const svgHost = document.createElement('div')
    svgHost.dataset.textBlock = ''
    svgHost.dataset.textDepth = '14'
    svgHost.style.marginTop = '8px'
    const doc = new DOMParser().parseFromString(preset.inlineSvg, 'image/svg+xml')
    const svg = doc.documentElement
    if (svg && svg.tagName.toLowerCase() === 'svg') svgHost.append(svg)
    root.append(svgHost)
  }
}

export function applyStressToParagraphRoot(root: HTMLElement, stressedText: string): void {
  const blocks = root.querySelectorAll(`[${DATA_BLOCK}]`)
  for (const node of blocks) {
    if (node.tagName === 'P') {
      node.textContent = stressedText
      return
    }
  }
}