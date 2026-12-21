import { defineMaterial } from '@gelatin/engine'
import type { MaterialPresetId, MaterialPresetMeta, UniformControlSpec } from './lab-types'

export type MaterialDesc = ReturnType<typeof defineMaterial>

const UNIFORM_WATER: UniformControlSpec[] = [
  { name: 'waveAmp', label: 'Wave amplitude', min: 0, max: 0.6, step: 0.01, defaultValue: 0.18 },
  { name: 'waveFreq', label: 'Wave frequency', min: 0.5, max: 6, step: 0.1, defaultValue: 2.8 },
  { name: 'chop', label: 'Chop', min: 0, max: 1, step: 0.02, defaultValue: 0.35 },
]

const UNIFORM_STUDIO: UniformControlSpec[] = [
  { name: 'scale', label: 'Pattern scale', min: 0.2, max: 8, step: 0.1, defaultValue: 2.4 },
  { name: 'roughness', label: 'Roughness', min: 0.02, max: 1, step: 0.02, defaultValue: 0.25 },
  { name: 'metallic', label: 'Metallic', min: 0, max: 1, step: 0.02, defaultValue: 0.85 },
]

const UNIFORM_TERRAIN: UniformControlSpec[] = [
  { name: 'height', label: 'Height', min: 0.05, max: 2.5, step: 0.05, defaultValue: 0.9 },
  { name: 'freq', label: 'Frequency', min: 0.3, max: 5, step: 0.1, defaultValue: 1.6 },
  { name: 'ridge', label: 'Ridge mix', min: 0, max: 1, step: 0.02, defaultValue: 0.45 },
]

export const MATERIAL_PRESET_META: Record<MaterialPresetId, MaterialPresetMeta> = {
  'water-waves': {
    id: 'water-waves',
    label: 'Water (displaced)',
    description: 'Animated sine waves with clearcoat water shading.',
    uniforms: UNIFORM_WATER,
    maxDisplacement: 0.9,
    supportsVertexDisplacement: true,
  },
  'studio-proc': {
    id: 'studio-proc',
    label: 'Studio procedural',
    description: 'FBM-tinted metal with cavity-aware roughness.',
    uniforms: UNIFORM_STUDIO,
    maxDisplacement: 0,
    supportsVertexDisplacement: false,
  },
  'terrain-fbm': {
    id: 'terrain-fbm',
    label: 'Terrain FBM',
    description: 'Ridged FBM height displacement on a subdivided plane.',
    uniforms: UNIFORM_TERRAIN,
    maxDisplacement: 2.8,
    supportsVertexDisplacement: true,
  },
  'flat-plane': {
    id: 'flat-plane',
    label: 'Flat shading',
    description: 'No displacement — baseline for backend comparisons.',
    uniforms: [],
    maxDisplacement: 0,
    supportsVertexDisplacement: false,
  },
}

function buildWaterWaves(displacement: boolean): MaterialDesc {
  return defineMaterial('water-waves', (ctx) => {
    const { pos, time } = ctx
    const amp = ctx.uniform('waveAmp', 0.18)
    const freq = ctx.uniform('waveFreq', 2.8)
    const chop = ctx.uniform('chop', 0.35)
    const waveA = pos.x.mul(freq).add(time.mul(1.4)).sin()
    const waveB = pos.z.mul(freq.mul(0.85)).add(time.mul(1.1)).cos()
    const wave = waveA.add(waveB).mul(amp).mul(chop.add(ctx.float(0.65)))
    const base = {
      color: ctx.color(0.03, 0.38, 0.58),
      roughness: ctx.float(0.06),
      metallic: ctx.float(0),
      clearcoat: ctx.float(1),
      clearcoatIor: ctx.float(1.33),
      ao: ctx.float(0.85),
    }
    if (!displacement) return base
    return {
      ...base,
      positionOffset: ctx.vec3(ctx.float(0), wave, ctx.float(0)),
      maxDisplacement: 0.9,
      displacementSpace: 'local' as const,
    }
  })
}

function buildStudioProc(): MaterialDesc {
  return defineMaterial('studio-proc', (ctx) => {
    const scale = ctx.uniform('scale', 2.4)
    const rough = ctx.uniform('roughness', 0.25)
    const metal = ctx.uniform('metallic', 0.85)
    const n = ctx.fbm(ctx.pos.mul(scale), 4, 2, 0.5)
    const tint = ctx.vec3(0.15, 0.55, 0.95).mul(n.mul(0.35).add(0.65))
    return {
      color: tint,
      roughness: rough.mul(n.mul(0.4).add(0.6)),
      metallic: metal,
      emissive: tint.mul(0.04),
    }
  })
}

function buildTerrainFbm(displacement: boolean): MaterialDesc {
  return defineMaterial('terrain-fbm', (ctx) => {
    const height = ctx.uniform('height', 0.9)
    const freq = ctx.uniform('freq', 1.6)
    const ridgeMix = ctx.uniform('ridge', 0.45)
    const p = ctx.pos.mul(freq)
    const f = ctx.fbm(p, 5, 2, 0.52)
    const r = ctx.ridged(p, 4)
    const h = f.mul(ctx.float(1).sub(ridgeMix)).add(r.mul(ridgeMix)).mul(height)
    const grass = ctx.color(0.12, 0.42, 0.18)
    const rock = ctx.color(0.35, 0.32, 0.28)
    const color = ctx.select(h.gt(ctx.float(0.55)), rock, grass)
    const out = {
      color,
      roughness: ctx.float(0.92),
      metallic: ctx.float(0),
      ao: h.mul(0.2).add(0.75),
    }
    if (!displacement) return out
    return {
      ...out,
      positionOffset: ctx.vec3(ctx.float(0), h, ctx.float(0)),
      maxDisplacement: 2.8,
      displacementSpace: 'local' as const,
    }
  })
}

function buildFlatPlane(): MaterialDesc {
  return defineMaterial('flat-plane', (ctx) => ({
    color: ctx.color(0.55, 0.58, 0.62),
    roughness: ctx.float(0.55),
    metallic: ctx.float(0),
  }))
}

export function compileMaterialPreset(
  id: MaterialPresetId,
  displacement: boolean,
): MaterialDesc {
  switch (id) {
    case 'water-waves':
      return buildWaterWaves(displacement)
    case 'studio-proc':
      return buildStudioProc()
    case 'terrain-fbm':
      return buildTerrainFbm(displacement)
    case 'flat-plane':
      return buildFlatPlane()
    default: {
      const _exhaustive: never = id
      return _exhaustive
    }
  }
}

export function defaultUniformValues(id: MaterialPresetId): Record<string, number> {
  const specs = MATERIAL_PRESET_META[id].uniforms
  const out: Record<string, number> = {}
  for (const u of specs) out[u.name] = u.defaultValue
  return out
}