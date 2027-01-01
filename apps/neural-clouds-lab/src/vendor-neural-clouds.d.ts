declare module "@neural-clouds/flight.js" {
  export const shots: { name: string; start: number; end: number; image: string }[]
  export const duration: number
  export function clamp(v: number, l?: number, h?: number): number
  export function shotAt(t: number): number
  export function divider(t: number): number
  export function pathAt(t: number, aspect: number): Record<string, unknown>
}

declare module "@neural-clouds/quality.js" {
  export function adaptiveQuality(
    coarse: boolean,
    software?: boolean,
  ): {
    sample(moving: boolean, fps: number): void
    current(moving: boolean): { limit: number; samples: number; step: number }
  }
  export const high: { limit: number; samples: number; step: number }
  export const eco: { limit: number; samples: number; step: number }
}

declare module "@neural-clouds/renderer.js" {
  export function createRenderer(
    canvas: HTMLCanvasElement,
    offline?: boolean,
  ): Promise<{
    gl: WebGL2RenderingContext
    draw: (pose: Record<string, unknown>, opts?: Record<string, unknown>) => void
    resize: (w: number, h: number) => void
  }>
}