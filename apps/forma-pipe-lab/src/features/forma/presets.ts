export type PresetSlug = "mug" | "bracket" | "enclosure"

export interface PipePreset {
  slug: PresetSlug
  label: string
  code: string
}

export const PIPE_PRESETS: PipePreset[] = [
  {
    slug: "mug",
    label: "Ceramic mug",
    code: `body = cyl(0.5, 1.0, segs=32, z0=0) | shell(0.08, open_top=true)
handle = arc_tube(center=(0.48, 0, 0.5), rx=0.26, rz=0.28, start=-85, end=85, r=0.065)
mug = body | add(handle)
  | mat("terracotta", color=(0.72, 0.36, 0.24), metallic=0.0, roughness=0.72)`,
  },
  {
    slug: "bracket",
    label: "Mounting bracket",
    code: `flange = box(4, 2, 0.4)
  | mat("brushed_steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
  | cut(cyl(0.5, 1.0))
  | cut(cyl(0.25, 1.0), at=[(-1.4,-0.5,0), (-1.4,0.5,0), (1.4,-0.5,0), (1.4,0.5,0)])`,
  },
  {
    slug: "enclosure",
    label: "Beveled enclosure",
    code: `enclosure = box(3.0, 2.0, 1.0, z0=0)
  | bevel(vertical, 0.2, segs=3)
  | shell(0.15, open_top=true)
  | mat("anodized_teal", color=(0.18, 0.56, 0.60), metallic=0.7, roughness=0.35)`,
  },
]

export function presetBySlug(slug: PresetSlug): PipePreset {
  const preset = PIPE_PRESETS.find((p) => p.slug === slug)
  if (!preset) {
    throw new Error(`Unknown preset: ${slug}`)
  }
  return preset
}