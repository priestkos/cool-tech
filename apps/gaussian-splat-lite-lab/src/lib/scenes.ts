import type { SplatExtension } from "@/lib/file-types"

function publicUrl(path: string): string {
  const rel = path.startsWith("/") ? path.slice(1) : path
  return `${import.meta.env.BASE_URL ?? "/"}${rel}`
}

export type BundledSceneId = "orbital-ply" | "orbital-rad-stream"

export type BundledScene = {
  id: BundledSceneId
  title: string
  description: string
  mode: "mesh" | "streaming"
  url: string
  format: SplatExtension
  credit: string
}

export const BUNDLED_SCENES: BundledScene[] = [
  {
    id: "orbital-ply",
    title: "Orbital shell (PLY)",
    description: "Procedural 1.2k-splat demo generated at build time.",
    mode: "mesh",
    url: publicUrl("assets/orbital-lab.ply"),
    format: "ply",
    credit: "Lab-authored procedural asset (Apache-2.0 demo).",
  },
  {
    id: "orbital-rad-stream",
    title: "Orbital shell (RAD stream)",
    description: "Same scene as streamable RAD with camera-driven LOD.",
    mode: "streaming",
    url: publicUrl("assets/orbital-lab.rad"),
    format: "rad",
    credit: "Converted with gsl-build-rad from the bundled PLY.",
  },
]

export function getBundledScene(id: BundledSceneId): BundledScene | undefined {
  return BUNDLED_SCENES.find((s) => s.id === id)
}