import { parseTrustedHtml, el } from './lib/dom'

export type PlaygroundControl = {
  id: string
  label: string
  tag: string
  html: string
  formAssociated: boolean
  readValue?: (node: HTMLElement) => string
}

const PICKER: PlaygroundControl[] = [
  {
    id: 'input',
    label: 'Text input',
    tag: 'sakuga-input',
    html: '<sakuga-input name="username" label="Name" placeholder="Ada"></sakuga-input>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLInputElement).value ?? ''),
  },
  {
    id: 'select',
    label: 'Select',
    tag: 'sakuga-select',
    html: '<sakuga-select name="model" placeholder="Model"><option value="flash">Flash</option><option value="pro">Pro</option></sakuga-select>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLSelectElement).value ?? ''),
  },
  {
    id: 'radio',
    label: 'Radio',
    tag: 'sakuga-radio',
    html: '<sakuga-radio name="plan" label="Plan"><option value="a" selected>Starter</option><option value="b">Pro</option></sakuga-radio>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLElement & { value: string }).value ?? ''),
  },
  {
    id: 'checkbox',
    label: 'Checkbox',
    tag: 'sakuga-checkbox',
    html: '<sakuga-checkbox name="remember">Remember device</sakuga-checkbox>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLElement & { checked: boolean }).checked),
  },
  {
    id: 'toggle',
    label: 'Toggle',
    tag: 'sakuga-toggle',
    html: '<sakuga-toggle name="alerts" label="Alerts"></sakuga-toggle>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLElement & { checked: boolean }).checked),
  },
  {
    id: 'slider',
    label: 'Slider',
    tag: 'sakuga-slider',
    html: '<sakuga-slider name="volume" value="40" label="Volume"></sakuga-slider>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLElement & { value: number }).value ?? ''),
  },
  {
    id: 'rating',
    label: 'Rating',
    tag: 'sakuga-rating',
    html: '<sakuga-rating name="score" label="Score"></sakuga-rating>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLElement & { value: number }).value ?? ''),
  },
  {
    id: 'stepper',
    label: 'Stepper',
    tag: 'sakuga-stepper',
    html: '<sakuga-stepper name="qty" value="2"></sakuga-stepper>',
    formAssociated: true,
    readValue: (n) => String((n as HTMLElement & { value: number }).value ?? ''),
  },
  {
    id: 'otp',
    label: 'OTP',
    tag: 'sakuga-otp',
    html: '<sakuga-otp></sakuga-otp>',
    formAssociated: false,
  },
  {
    id: 'segmented',
    label: 'Segmented',
    tag: 'sakuga-segmented',
    html: '<sakuga-segmented options="Draft,Review,Ship"></sakuga-segmented>',
    formAssociated: false,
  },
  {
    id: 'tabs',
    label: 'Tabs',
    tag: 'sakuga-tabs',
    html: '<sakuga-tabs label="Panel"><option>One</option><option>Two</option></sakuga-tabs>',
    formAssociated: false,
  },
  {
    id: 'hold-button',
    label: 'Hold button',
    tag: 'sakuga-hold-button',
    html: '<sakuga-hold-button label="Hold to arm"></sakuga-hold-button>',
    formAssociated: false,
  },
  {
    id: 'button',
    label: 'Submit button',
    tag: 'sakuga-button',
    html: '<sakuga-button type="submit">Launch</sakuga-button>',
    formAssociated: false,
  },
]

type Row = { uid: string; control: PlaygroundControl }

function uid(): string {
  return crypto.randomUUID()
}

export function initPlayground(root: HTMLElement): void {
  const form = root.querySelector<HTMLFormElement>('#panel-form')
  const list = root.querySelector<HTMLElement>('#panel-list')
  const picker = root.querySelector<HTMLSelectElement>('#panel-picker')
  const readout = root.querySelector<HTMLElement>('#panel-readout')
  const submitNote = root.querySelector<HTMLElement>('#panel-submit-note')
  if (!form || !list || !picker || !readout || !submitNote) return
  const panelList = list
  const panelReadout = readout

  const rows: Row[] = [
    { uid: uid(), control: PICKER[0]! },
    { uid: uid(), control: PICKER[4]! },
    { uid: uid(), control: PICKER[12]! },
  ]

  for (const c of PICKER) {
    const opt = document.createElement('option')
    opt.value = c.id
    opt.textContent = c.label
    picker.append(opt)
  }

  function render(): void {
    panelList.replaceChildren()
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!
      const wrap = el('div', { className: 'panel-row', attrs: { 'data-uid': row.uid } })
      const toolbar = el('div', { className: 'panel-row-tools' })
      const up = el('button', { className: 'pill', text: '↑', attrs: { type: 'button', title: 'Move up' } })
      const down = el('button', {
        className: 'pill',
        text: '↓',
        attrs: { type: 'button', title: 'Move down' },
      })
      const remove = el('button', {
        className: 'pill',
        text: 'Remove',
        attrs: { type: 'button' },
      })
      up.disabled = i === 0
      down.disabled = i === rows.length - 1
      up.addEventListener('click', () => {
        if (i === 0) return
        ;[rows[i - 1], rows[i]] = [rows[i]!, rows[i - 1]!]
        render()
        refreshReadout()
      })
      down.addEventListener('click', () => {
        if (i >= rows.length - 1) return
        ;[rows[i], rows[i + 1]] = [rows[i + 1]!, rows[i]!]
        render()
        refreshReadout()
      })
      remove.addEventListener('click', () => {
        rows.splice(i, 1)
        render()
        refreshReadout()
      })
      toolbar.append(up, down, remove)
      const slot = el('div', { className: 'panel-slot' })
      slot.append(parseTrustedHtml(row.control.html))
      wrap.append(toolbar, slot)
      panelList.append(wrap)
    }
    bindValueListeners()
    refreshReadout()
  }

  function bindValueListeners(): void {
    for (const row of rows) {
      const node = panelList.querySelector(`[data-uid="${row.uid}"] ${row.control.tag}`)
      if (!node) continue
      node.addEventListener('change', refreshReadout)
      node.addEventListener('input', refreshReadout)
    }
  }

  function refreshReadout(): void {
    const lines: string[] = []
    for (const row of rows) {
      const node = panelList.querySelector(`[data-uid="${row.uid}"] ${row.control.tag}`) as HTMLElement | null
      if (!node) continue
      if (row.control.formAssociated && row.control.readValue) {
        lines.push(`${row.control.label}: ${row.control.readValue(node)}`)
      } else if (row.control.id === 'otp') {
        lines.push(`${row.control.label}: (fires complete event)`)
      } else {
        lines.push(`${row.control.label}: (not form-associated)`)
      }
    }
    panelReadout.textContent = lines.join('\n') || 'Add controls to build a panel.'
  }

  root.querySelector('[data-panel-add]')?.addEventListener('click', () => {
    const pick = PICKER.find((p) => p.id === picker.value) ?? PICKER[0]!
    rows.push({ uid: uid(), control: pick })
    render()
  })

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const data = new FormData(form)
    const pairs = [...data.entries()].map(([k, v]) => `${k}=${String(v)}`)
    submitNote.textContent = pairs.length ? `Submit captured: ${pairs.join(', ')}` : 'Submit captured (no named fields).'
    const btn = form.querySelector('sakuga-button[type="submit"]') as HTMLElement & { done?: () => void }
    btn?.done?.()
    refreshReadout()
  })

  render()
}