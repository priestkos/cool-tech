declare module "directed-lighting" {
  import type * as THREE from "three/webgpu"

  export type CheckItem = {
    id: string
    status: string
    message: string
    fix?: string
  }

  export type CheckReport = {
    ok: boolean
    items: CheckItem[]
  }

  export type DirectedLightingRig = {
    check(): CheckReport
    setEnabled(on: boolean): void
    update(dt: number): void
    render(): void
    dispose(): void
    addLevel(root: THREE.Object3D): void
    addActor(root: THREE.Object3D): void
    daylight: { setHour(h: number): void; hour: number }
    applyLook(idOrPreset: string | unknown): void
    exportLook(name: string): unknown
    post: {
      gradeAmount?: { value: number }
      sharpness?: { value: number }
      volumetricFog?: { intensity?: { value: number } }
      godrays?: { strength?: { value: number } }
    } | null
    ctx?: { hourly?: { bloomGain?: { value: number } } }
  }

  export class UnsupportedRendererError extends Error {
    name: "UnsupportedRendererError"
  }

  export function createRenderer(options?: {
    canvas?: HTMLCanvasElement
    allowWebGL?: boolean
    backend?: "auto" | "webgl"
  }): Promise<{
    renderer: THREE.WebGPURenderer
    backend: string
  }>

  export function createDirectedLighting(
    renderer: THREE.WebGPURenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    options?: { debug?: boolean },
  ): DirectedLightingRig

  export const LOOK_THEMES: Record<string, unknown>
  export const LOOK_THEME_IDS: string[]
  export function validateLookPreset(preset: unknown): { ok: boolean; errors?: string[] }
  export function encodeLookToParam(preset: unknown): string
  export function decodeLookFromParam(param: string): unknown
}