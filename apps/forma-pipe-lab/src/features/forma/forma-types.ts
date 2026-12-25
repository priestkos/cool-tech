import type { ScultaInvariants } from "sculta-3d"

/** Runtime WASM fields beyond the published .d.ts surface. */
export type FormaMeshInvariants = ScultaInvariants & {
  bbox_min?: [number, number, number]
  bbox_max?: [number, number, number]
  size?: [number, number, number]
  tags?: Record<string, number>
}