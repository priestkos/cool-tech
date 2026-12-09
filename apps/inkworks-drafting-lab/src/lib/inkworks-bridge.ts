import type { PhaseMechanismLike } from "./phase-info"

export type InkworksSheetBridge = {
  state: {
    theta: number
    playing: boolean
    input: number
    rate: number
    slow: number
    focus: number
    layers: Record<string, boolean>
    phi: number[]
    mech: Record<string, unknown>
  }
  mech: PhaseMechanismLike & {
    id: string
    meta: {
      title: string
      lede?: string
      fig?: string
      caption?: string
      titleBlock: { title: string; dwg: string; scale?: string }
    }
    speeds: number[]
    driver: {
      inputLabel: string
      inputHint?: string
      target: (x: number) => number
      inputFormat?: (x: number) => string
    }
  }
  api: {
    phaseOf: (phi: number, b?: number[]) => number
    phiOf: (i: number) => number
    bounds: () => number[]
    cycle: number
  }
  setFocus: (i: number) => void
  jumpTo: (phiTarget: number, dir?: number) => void
  setPlaying: (p: boolean) => void
}

export function getSheetBridge(win: Window | null): InkworksSheetBridge | null {
  const sheet = (win as Window & { __sheet?: InkworksSheetBridge }).__sheet
  return sheet ?? null
}

export function speedLabel(slow: number) {
  return slow === 1 ? "1x" : `1/${slow}`
}

export function stepPhase(sheet: InkworksSheetBridge, direction: 1 | -1) {
  const b = sheet.api.bounds()
  const phi = sheet.state.phi[sheet.state.focus]
  const k = sheet.api.phaseOf(phi, b)
  const eps = sheet.api.cycle / 180
  if (direction > 0) {
    sheet.jumpTo(b[(k + 1) % b.length] + eps, 1)
  } else {
    const back = (k - 1 + b.length) % b.length
    sheet.jumpTo(b[back] + eps, -1)
  }
}

export function kitFrameUrl(mechanism: string, layout: "sheet" | "figure") {
  const q = new URLSearchParams({ m: mechanism, layout })
  return `${import.meta.env.BASE_URL}inkworks-kit/index.html?${q}`
}