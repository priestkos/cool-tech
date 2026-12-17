/// <reference types="vite/client" />

declare module "../../vendor/glsl-studies/tools/renderer.js" {
  export class StudyRenderer {
    gl: WebGL2RenderingContext
    uniforms: Map<string, { type: number; location: WebGLUniformLocation | null }>
    constructor(canvas: HTMLCanvasElement, floating?: boolean)
    load(source: string): void
    draw(
      width: number,
      height: number,
      values: Record<string, unknown>,
      read?: boolean,
    ): Uint8Array | Float32Array | undefined
  }
}