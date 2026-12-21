/// <reference types="vite/client" />

interface SakugaTune {
  fxScale: number
  stiffness: number
  onTwos: boolean
  sfxSize: number
  accent: string
  theme: string
}

interface SakugaFXApi {
  version: number
  tune: SakugaTune
  applyTune: () => void
  calm: boolean
  setCalm: (v: boolean) => void
  clearCalm: () => void
  paint: (name: string, opts?: Record<string, unknown>) => HTMLElement | null
  sfx: (id: string, x: number, y: number, opts?: Record<string, unknown>) => void
  ticks: (x: number, y: number, opts?: Record<string, unknown>) => void
  at: (el: Element, nx: number, ny: number) => { x: number; y: number }
  hollow: () => Record<string, unknown>
  dotted: () => Record<string, unknown>
  words: Record<string, unknown>
}

declare global {
  interface Window {
    SakugaFX?: SakugaFXApi
  }
}

export {}