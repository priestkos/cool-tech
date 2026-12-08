import type { FormaInvariants as FormaInvariantsBase } from "forma-3d"

/** Runtime WASM fields beyond the published .d.ts surface. */
export interface FormaMeshInvariants extends FormaInvariantsBase {
  tris?: number
  bbox_min?: [number, number, number]
  bbox_max?: [number, number, number]
  size?: [number, number, number]
  tags?: Record<string, number>
}