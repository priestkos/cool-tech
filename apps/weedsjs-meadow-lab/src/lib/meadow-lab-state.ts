export const BIOME_KEYS = [
  'meadow',
  'dry',
  'reeds',
  'floodplain',
  'thicket',
  'garden',
  'tracks',
] as const

export type BiomeKey = (typeof BIOME_KEYS)[number]

export const BIOME_LABELS: Record<BiomeKey, string> = {
  meadow: 'Summer meadow',
  dry: 'Dry grassland',
  reeds: 'Reed bed',
  floodplain: 'Floodplain',
  thicket: 'Bramble edge',
  garden: 'Cottage garden',
  tracks: 'Field tracks',
}

export const CROP_KEYS = [
  'maize',
  'wheat',
  'barley',
  'rapeseed',
  'sunflower',
  'vineyard',
  'potato',
  'beet',
  'oats',
  'rye',
  'flax',
  'buckwheat',
] as const

export type CropKey = (typeof CROP_KEYS)[number]

export const CROP_LABELS: Record<CropKey, string> = {
  maize: 'Maize',
  wheat: 'Wheat',
  barley: 'Barley',
  rapeseed: 'Rapeseed',
  sunflower: 'Sunflowers',
  vineyard: 'Vineyard',
  potato: 'Potatoes',
  beet: 'Sugar beet',
  oats: 'Oats',
  rye: 'Rye',
  flax: 'Flax',
  buckwheat: 'Buckwheat',
}

export const GRASS_STYLE_KEYS = ['meadow', 'painterly', 'lawn'] as const
export type GrassStyleKey = (typeof GRASS_STYLE_KEYS)[number]

export type CollectionMode = 'biome' | 'crop' | 'grass'

export type LodView = 'near' | 'design' | 'far'

export type RenderBackend = 'webgpu' | 'webgl2'

export type MeadowLabState = {
  collection: CollectionMode
  biome: BiomeKey
  crop: CropKey
  grassStyle: GrassStyleKey
  seed: number
  density: number
  windStrength: number
  windBearingDeg: number
  lod: LodView
  backend: RenderBackend
  ballX: number
  ballZ: number
  ballStrength: number
}

export const DEFAULT_SEED = 713

export const defaultMeadowLabState = (): MeadowLabState => ({
  collection: 'biome',
  biome: 'meadow',
  crop: 'maize',
  grassStyle: 'meadow',
  seed: DEFAULT_SEED,
  density: 100,
  windStrength: 48,
  windBearingDeg: 292,
  lod: 'design',
  backend: 'webgpu',
  ballX: 0,
  ballZ: 2.4,
  ballStrength: 0,
})

export function sliderValue(v: number | readonly number[]): number {
  if (typeof v === 'number') return v
  const first = v[0]
  return typeof first === 'number' ? first : 0
}

export function parseSeedInput(raw: string | number): number {
  const n = typeof raw === 'number' ? raw : Number.parseInt(raw, 10)
  if (!Number.isFinite(n)) return DEFAULT_SEED
  return Math.max(0, Math.min(999_999, Math.trunc(n)))
}

export function clampPercent(n: number): number {
  return Math.max(0, Math.min(100, n))
}

export function windVector(strengthPercent: number, bearingDeg: number): { x: number; z: number } {
  const s = clampPercent(strengthPercent) / 100
  const a = (bearingDeg * Math.PI) / 180
  return { x: Math.cos(a) * s, z: Math.sin(a) * s }
}

export function contactFromBall(
  ballX: number,
  ballZ: number,
  strength: number,
): { x: number; z: number; strength: number } {
  return {
    x: ballX,
    z: ballZ,
    strength: Math.max(0, Math.min(1, strength)),
  }
}

export function lodLabel(lod: LodView): string {
  switch (lod) {
    case 'near':
      return 'Detail'
    case 'design':
      return 'Field'
    case 'far':
      return 'Overview'
    default: {
      const _exhaustive: never = lod
      return _exhaustive
    }
  }
}

export function backendLabel(backend: RenderBackend): string {
  return backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'
}

export function patchMeadowLabState(
  state: MeadowLabState,
  patch: Partial<MeadowLabState>,
): MeadowLabState {
  const next = { ...state, ...patch }
  next.seed = parseSeedInput(next.seed)
  next.density = clampPercent(next.density)
  next.windStrength = clampPercent(next.windStrength)
  next.windBearingDeg = ((next.windBearingDeg % 360) + 360) % 360
  next.ballStrength = Math.max(0, Math.min(1, next.ballStrength))
  return next
}

export function requiresFieldRebuild(
  prev: MeadowLabState,
  next: MeadowLabState,
): boolean {
  return (
    prev.collection !== next.collection ||
    prev.biome !== next.biome ||
    prev.crop !== next.crop ||
    prev.grassStyle !== next.grassStyle ||
    prev.seed !== next.seed ||
    prev.density !== next.density
  )
}