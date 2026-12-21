import { ALL_GALLERY_ITEMS, V1_ITEMS, V2_ITEMS, type GalleryItem } from '../data/gallery-items'
import { el, parseTrustedHtml } from '../lib/dom'
import { installIntensityCapture, setCardIntensity } from '../lib/intensity'
import { wireGalleryEvents } from './wire-events'

export type SourceOpenHandler = (relativePath: string, title: string) => void

function buildCard(item: GalleryItem, onSource: SourceOpenHandler): HTMLElement {
  const card = el('section', {
    className:
      'card' +
      (item.wide ? ' wide' : '') +
      (item.tall ? ' tall' : '') +
      (item.top ? ' top' : ''),
    attrs: { 'data-card-id': item.cardId, 'data-control-id': item.controlId },
  })

  const h3 = el('h3')
  h3.append(document.createTextNode(item.name))
  if (item.isNew) {
    h3.append(el('span', { className: 'new', text: 'New' }))
  }
  const tagSpan = el('span', { className: 'tag', text: `<${item.tag}>` })
  h3.append(tagSpan)
  card.append(h3)

  card.append(el('p', { className: 'how', text: item.how }))

  const stage = el('div', { className: 'stage' })
  stage.append(parseTrustedHtml(item.stageHtml))
  card.append(stage)

  const said = el('p', { className: 'said', aria: { live: 'polite' } })
  card.append(said)

  const intensityRow = el('label', { className: 'intensity-row' })
  intensityRow.append(document.createTextNode('Card intensity '))
  const intensity = document.createElement('input')
  intensity.type = 'range'
  intensity.min = '0.35'
  intensity.max = '1.6'
  intensity.step = '0.05'
  intensity.value = '1'
  intensity.setAttribute('aria-label', `Intensity for ${item.name}`)
  setCardIntensity(item.cardId, 1)
  const intensityOut = el('output', { className: 'intensity-val', text: '1.00' })
  intensity.addEventListener('input', () => {
    const v = Number(intensity.value)
    setCardIntensity(item.cardId, v)
    intensityOut.textContent = v.toFixed(2)
  })
  intensityRow.append(intensity, intensityOut)
  card.append(intensityRow)

  const acts = el('div', { className: 'acts' })
  const viewSrc = el('button', {
    className: 'pill',
    text: 'View source',
    attrs: { type: 'button', 'data-action': 'source' },
  })
  viewSrc.addEventListener('click', () => onSource(item.sourcePath, item.name))
  acts.append(viewSrc)

  if (item.controlId === 'notify-stack') {
    const incoming = el('button', {
      className: 'pill',
      text: '+ Incoming demo',
      attrs: { type: 'button' },
    })
    incoming.addEventListener('click', () => {
      const stack = stage.querySelector('sakuga-notify-stack') as HTMLElement & {
        incoming?: (label: string) => void
      }
      stack?.incoming?.('Build passed')
      said.textContent = 'incoming("Build passed")'
    })
    acts.append(incoming)
  }

  card.append(acts)

  installIntensityCapture(card, item.cardId)
  wireGalleryEvents(item, card, (t) => {
    said.textContent = t
  })

  return card
}

export function mountGallery(
  gridV2: HTMLElement,
  gridV1: HTMLElement,
  onSource: SourceOpenHandler,
): void {
  for (const item of V2_ITEMS) gridV2.append(buildCard(item, onSource))
  for (const item of V1_ITEMS) gridV1.append(buildCard(item, onSource))
}

export function galleryItemCount(): number {
  return ALL_GALLERY_ITEMS.length
}

export const INTENSITY_NOTE =
  'Intensity applies to effects started by the control you last used (sets global SakugaFX.tune.fxScale before that control reacts).'