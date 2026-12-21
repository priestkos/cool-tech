import { SFX_WORDS } from './data/sfx-words'
import { el } from './lib/dom'

export function mountSpecimenBar(container: HTMLElement): void {
  const fx = window.SakugaFX
  if (!fx) return
  const grid = el('div', { className: 'sfx-grid' })
  for (const [id, jp, style] of SFX_WORDS) {
    const btn = el('button', { className: 'sfx-chip', attrs: { type: 'button' } })
    const opts =
      style === 'hollow' ? fx.hollow() : style === 'dotted' ? fx.dotted() : {}
    const c = fx.paint(id, opts)
    if (c) btn.append(c)
    btn.append(el('span', { text: `${id} · ${jp}` }))
    btn.addEventListener('click', () => {
      const pt = fx.at(btn, 0.5, 0.2)
      fx.sfx(id, pt.x, pt.y - 26, { size: 118, ...opts })
      fx.ticks(pt.x + 42, pt.y - 24, { dir: -0.6, n: 3, r: 4, len: 12 })
    })
    grid.append(btn)
  }
  container.append(grid)
}