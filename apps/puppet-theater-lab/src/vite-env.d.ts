/// <reference types="vite/client" />

declare module '@puppet-kit/show.js' {
  export const play: (show: unknown, opts?: { mount?: HTMLElement }) => Promise<{
    stage: { dispose: () => void }
    sound: { unlock: () => void; setOn: (on: boolean) => void }
    begin: (from?: number) => void
  }>
  export class Theatre {
    constructor(opts: Record<string, unknown>)
    theme: { music: Record<string, unknown>; pal: Record<string, string> }
    W: number
    H: number
    horizon: number
    flat: (o: unknown) => unknown
    glow: (o: unknown) => unknown
    backcloth: (f: unknown) => unknown
    floor: (f: unknown) => unknown
    ambient: (kind: string, o?: Record<string, unknown>) => unknown
    add: (p: unknown) => unknown
    step: (dt: number) => void
    render: () => void
    dispose: () => void
    curtain: (open?: boolean, instant?: boolean) => number
  }
  export class Sound {
    constructor(opts: Record<string, unknown> | false)
    on: boolean
    setOn: (on: boolean) => void
  }
  export class Puppet {
    constructor(spec: unknown)
    express: (name: string) => void
    act: (name: string, opts?: Record<string, unknown>) => void
    loop: (name: string | null) => void
    place: (x: number, y?: number, z?: number) => void
    pose: (o: Record<string, number>) => void
    parts: Record<string, unknown>
  }
  export const piece: unknown
  export const glowDisc: unknown
  export const S: Record<string, (...args: number[]) => unknown>
  export const Col: Record<string, (c: string, t?: number) => string>
  export const rng: unknown
  export const humanoid: (o: unknown) => unknown
  export const EXPRESSIONS: Record<string, unknown>
  export const mirrorPose: unknown
  export const GESTURES: Record<string, unknown>
  export const LOOPS: Record<string, unknown>
}

declare module '@puppet-kit/places.js' {
  export const PLACES: Record<string, unknown>
  export function place(K: unknown, kind: string, o?: Record<string, unknown>): void
}

declare module '*.woff2' {
  const url: string
  export default url
}