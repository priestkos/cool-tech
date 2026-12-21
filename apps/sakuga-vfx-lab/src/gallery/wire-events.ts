import type { GalleryItem } from '../data/gallery-items'

type SakugaEl = HTMLElement & {
  checked?: boolean
  value?: string | number
  done?: () => void
  show?: (text: string) => void
  incoming?: (label: string) => void
  dataset: DOMStringMap
}

export function wireGalleryEvents(item: GalleryItem, card: HTMLElement, say: (t: string) => void): void {
  const root = card.querySelector('.stage')
  if (!root) return
  const el = root.querySelector(item.tag) as SakugaEl | null
  if (!el) return

  if (item.tag === 'sakuga-button' && el.dataset.demo === 'primary') {
    el.addEventListener('click', () => {
      say('Clicked')
      window.setTimeout(() => el.done?.(), 760)
    })
    return
  }
  if (item.tag === 'sakuga-button') {
    el.addEventListener('click', () => say('Clicked'))
    return
  }
  if (item.tag === 'sakuga-toast') {
    const save = card.querySelector('[data-demo="save"]')
    save?.addEventListener('click', () => el.show?.('Saved successfully!'))
    return
  }
  if (item.tag === 'sakuga-progress') {
    el.addEventListener('sakuga:done', () => say('sakuga:done'))
    return
  }
  if (item.tag === 'sakuga-tabs') {
    el.addEventListener('change', (e) => {
      const ev = e as CustomEvent<{ label?: string }>
      say(`Tab: ${ev.detail?.label ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-dropzone') {
    el.addEventListener('change', (e) => {
      const ev = e as CustomEvent<{ name?: string }>
      say(`Dropped: ${ev.detail?.name || 'file'}`)
    })
    return
  }
  if (item.tag === 'sakuga-command') {
    el.addEventListener('execute', (e) => {
      const ev = e as CustomEvent<{ item?: { label?: string } | string }>
      const itemVal = ev.detail?.item
      const label =
        typeof itemVal === 'object' && itemVal && 'label' in itemVal
          ? itemVal.label
          : String(itemVal ?? 'command')
      say(`Executed: ${label || 'command'}`)
    })
    return
  }
  if (item.tag === 'sakuga-agent-status') {
    el.addEventListener('statechange', (e) => {
      const ev = e as CustomEvent<{ state?: string }>
      say(`State: ${ev.detail?.state ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-select') {
    el.addEventListener('change', (e) => {
      const ev = e as CustomEvent<{ value?: string }>
      say(`Selected: ${ev.detail?.value ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-pull-refresh') {
    el.addEventListener('refresh', (e) => {
      const ev = e as CustomEvent<{ count?: number }>
      say(`Refreshed (#${ev.detail?.count ?? 0})`)
    })
    return
  }
  if (item.tag === 'sakuga-swipe-deck') {
    el.addEventListener('swipe', (e) => {
      const ev = e as CustomEvent<{ dir?: number }>
      say(`Swiped ${(ev.detail?.dir ?? 0) > 0 ? 'right' : 'left'}`)
    })
    return
  }
  if (item.tag === 'sakuga-copy') {
    el.addEventListener('copy', (e) => {
      const ev = e as unknown as CustomEvent<{ value?: string }>
      say(`Copied: ${ev.detail?.value ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-accordion') {
    el.addEventListener('toggle', (e) => {
      const ev = e as unknown as CustomEvent<{ open?: boolean }>
      say(ev.detail?.open ? 'Opened' : 'Closed')
    })
    return
  }
  if (item.tag === 'sakuga-segmented') {
    el.addEventListener('change', (e) => {
      const ev = e as CustomEvent<{ value?: string }>
      say(`Active: ${ev.detail?.value ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-composer') {
    el.addEventListener('send', (e) => {
      const ev = e as CustomEvent<{ text?: string }>
      say(`Sent: ${ev.detail?.text ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-otp') {
    el.addEventListener('complete', (e) => {
      const ev = e as CustomEvent<{ code?: string }>
      say(`Verified: ${ev.detail?.code ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-dialog') {
    el.addEventListener('close', (e) => {
      const ev = e as CustomEvent<{ reason?: string }>
      say(`Closed (${ev.detail?.reason || 'dismiss'})`)
    })
    return
  }
  if (item.tag === 'sakuga-hold-button') {
    el.addEventListener('confirm', () => say('Confirmed!'))
    return
  }
  if (item.tag === 'sakuga-star-rating') {
    el.addEventListener('change', (e) => {
      const ev = e as CustomEvent<{ value?: number }>
      say(`Rated: ${ev.detail?.value ?? 0} / 5`)
    })
    return
  }
  if (item.tag === 'sakuga-notify-stack') {
    el.addEventListener('clear', () => say('Cleared stack'))
    return
  }
  if (item.tag === 'sakuga-popover') {
    el.addEventListener('action', (e) => {
      const ev = e as CustomEvent<{ action?: string }>
      say(`Action: ${ev.detail?.action ?? ''}`)
    })
    return
  }
  if (item.tag === 'sakuga-sortable') {
    el.addEventListener('reorder', (e) => {
      const ev = e as CustomEvent<{ items?: string[] }>
      const items = ev.detail?.items ?? []
      say(`Order: ${items.map((s) => s.slice(0, 2)).join(' → ')}`)
    })
    return
  }
  if (item.tag === 'sakuga-dial') {
    el.addEventListener('change', (e) => {
      const ev = e as CustomEvent<{ value?: number }>
      const dial = el as SakugaEl & { value: number }
      say(`Dial: ${Number(ev.detail?.value ?? dial.value).toFixed(1)}`)
    })
    return
  }

  el.addEventListener('change', () => {
    if (item.tag === 'sakuga-toggle' || item.tag === 'sakuga-checkbox') {
      say(`change: ${el.checked ? 'on' : 'off'}`)
    } else {
      say(`change: ${String(el.value ?? '')}`)
    }
  })
}