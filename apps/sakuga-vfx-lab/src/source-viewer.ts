import { scriptUrlByRelativePath } from './sakuga/load-scripts'
import { formatSourceForDisplay } from './lib/format-source'
import { el } from './lib/dom'

let panel: HTMLElement | null = null
let titleEl: HTMLElement | null = null
let codeEl: HTMLElement | null = null
let statusEl: HTMLElement | null = null

const sourceCache = new Map<string, string>()

export function initSourceViewer(root: HTMLElement): void {
  panel = root
  titleEl = root.querySelector('[data-source-title]')
  codeEl = root.querySelector('[data-source-code]')
  statusEl = root.querySelector('[data-source-status]')
  const close = root.querySelector('[data-source-close]')
  close?.addEventListener('click', () => {
    root.hidden = true
  })
}

export async function openSourceViewer(relativePath: string, title: string): Promise<void> {
  if (!panel || !titleEl || !codeEl || !statusEl) return
  panel.hidden = false
  titleEl.textContent = `${title} — ${relativePath}`
  statusEl.textContent = 'Loading…'
  codeEl.textContent = ''

  try {
    let text = sourceCache.get(relativePath)
    if (!text) {
      const url = scriptUrlByRelativePath.get(relativePath)
      if (!url) throw new Error(`No asset URL for ${relativePath}`)
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      text = await res.text()
      sourceCache.set(relativePath, text)
    }
    const { text: display, truncatedLineCount } = formatSourceForDisplay(text)
    codeEl.textContent = display
    const truncatedNote =
      truncatedLineCount > 0
        ? ` · ${truncatedLineCount} long line(s) truncated for display (max 1,000 chars/line)`
        : ''
    statusEl.textContent = `${text.length.toLocaleString()} characters${truncatedNote}`
  } catch (err) {
    statusEl.textContent = 'Could not load source.'
    codeEl.textContent = String(err)
  }
}

export function mountSourceShortcuts(container: HTMLElement): void {
  const shortcuts = [
    { path: 'core.js', title: 'Sakuga core' },
    { path: 'registry.json', title: 'registry.json' },
  ]
  for (const s of shortcuts) {
    const btn = el('button', {
      className: 'pill',
      text: s.title,
      attrs: { type: 'button' },
    })
    btn.addEventListener('click', () => void openSourceViewer(s.path, s.title))
    container.append(btn)
  }
}