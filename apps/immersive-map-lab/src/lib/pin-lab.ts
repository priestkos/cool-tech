import { ImmersiveMapPin, PinImageSource, geoCoordinate } from '@artembobkin/immersive-map'
import type { GeoCoordinate } from '@artembobkin/immersive-map'

export interface LabPinDraft {
  readonly id: number
  readonly label: string
  readonly coordinate: GeoCoordinate
  readonly color: string
  readonly visible: boolean
}

let nextPinId = 1

export function allocatePinId(): number {
  const id = nextPinId
  nextPinId += 1
  return id
}

/** Deterministic counter reset for tests. */
export function resetPinIdCounter(start = 1): void {
  nextPinId = start
}

export function createPinAvatarImage(label: string, color: string): HTMLCanvasElement {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f8fafc'
  ctx.font = 'bold 22px system-ui,sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label.slice(0, 1).toUpperCase(), size / 2, size / 2 + 1)
  return canvas
}

export const DECLUTTER_DEMO_PINS: readonly LabPinDraft[] = [
  {
    id: 1,
    label: 'Forum',
    coordinate: geoCoordinate(41.8922, 12.4853),
    color: '#f97316',
    visible: true,
  },
  {
    id: 2,
    label: 'Colosseum',
    coordinate: geoCoordinate(41.8902, 12.4922),
    color: '#38bdf8',
    visible: true,
  },
  {
    id: 3,
    label: 'Vatican',
    coordinate: geoCoordinate(41.8919, 12.4885),
    color: '#a78bfa',
    visible: true,
  },
]

export function labPinDraftToEnginePin(draft: LabPinDraft): ImmersiveMapPin {
  const image = createPinAvatarImage(draft.label, draft.color)
  return ImmersiveMapPin.make({
    id: draft.id,
    coordinate: draft.coordinate,
    image: PinImageSource.image(image),
    drawPriority: draft.id,
  })
}

export function visibleEnginePins(drafts: readonly LabPinDraft[]): ImmersiveMapPin[] {
  return drafts.filter((d) => d.visible).map(labPinDraftToEnginePin)
}

export function togglePinVisibility(
  drafts: readonly LabPinDraft[],
  id: number,
): LabPinDraft[] {
  return drafts.map((d) => (d.id === id ? { ...d, visible: !d.visible } : d))
}