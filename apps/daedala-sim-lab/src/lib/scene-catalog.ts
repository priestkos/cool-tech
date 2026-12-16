export type GpuBackend = 'webgpu' | 'webgl2' | 'none'

export type SceneParam = {
  id: string
  label: string
  min: number
  max: number
  step?: number
  default: number
  /** Maps to daedala-sim-lab-cmd param id in the embedded viewer */
  labId: string
}

export type SceneEntry = {
  id: string
  pack: 'hello' | 'growth' | 'destruction' | 'erosion'
  sceneQuery?: string
  title: string
  description: string
  upstreamReadme: string
  playback: 'live-gpu' | 'baked-playback' | 'mixed'
  params: SceneParam[]
}

export const SCENE_CATALOG: SceneEntry[] = [
  {
    id: 'hello-hills',
    pack: 'hello',
    sceneQuery: 'hello',
    title: 'Hello — hills & pond',
    description:
      'Hills with rocks, a vine and a GPU ripple pond — the Daedala starter scene (live kernel + baked glTF).',
    upstreamReadme: 'examples/hello',
    playback: 'mixed',
    params: [
      { id: 'ripple', label: 'Ripple height', min: 0.02, max: 0.35, step: 0.01, default: 0.12, labId: 'rippleHeight' },
      { id: 'sun', label: 'Sun elevation', min: 5, max: 75, step: 1, default: 35, labId: 'sunHeight' },
    ],
  },
  {
    id: 'hello-city',
    pack: 'hello',
    sceneQuery: 'city',
    title: 'Hello — city block',
    description: 'Footprint-driven façades with impostor skyline — baked glTF + live materials.',
    upstreamReadme: 'examples/hello',
    playback: 'mixed',
    params: [{ id: 'sun', label: 'Sun elevation', min: 5, max: 75, step: 1, default: 25, labId: 'sunHeight' }],
  },
  {
    id: 'hello-vat',
    pack: 'hello',
    sceneQuery: 'vat',
    title: 'Hello — baked animation',
    description: 'Cloth and rigid fracture played back from vertex animation textures (VAT).',
    upstreamReadme: 'examples/hello',
    playback: 'baked-playback',
    params: [{ id: 'wind', label: 'Banner wind', min: 0.25, max: 3, step: 0.05, default: 1.4, labId: 'bannerWind' }],
  },
  {
    id: 'growth-veins',
    pack: 'growth',
    title: 'Growth',
    description:
      'Gold veins routed by shortest paths over a ceramic figure; time scrubs growth (baked simulation, live shader playback).',
    upstreamReadme: 'examples/growth',
    playback: 'baked-playback',
    params: [
      { id: 'speed', label: 'Growth speed', min: 0.1, max: 3, step: 0.05, default: 1, labId: 'growthSpeed' },
      { id: 'bloom', label: 'Bloom', min: 0, max: 1.2, step: 0.02, default: 0.55, labId: 'bloomStrength' },
    ],
  },
  {
    id: 'destruction-porch',
    pack: 'destruction',
    title: 'Scrubbable destruction',
    description: 'Doric porch fractured and collapsed by a boulder; scrub time either way in the vertex shader.',
    upstreamReadme: 'examples/destruction',
    playback: 'baked-playback',
    params: [
      { id: 'time', label: 'Collapse time (s)', min: 0, max: 8, step: 0.05, default: 3.5, labId: 'collapseTime' },
      { id: 'speed', label: 'Playback speed', min: -1, max: 2, step: 0.05, default: 1, labId: 'playbackSpeed' },
    ],
  },
  {
    id: 'erosion-world',
    pack: 'erosion',
    title: 'Eroded world',
    description: '8 km island with half a million GPU raindrops running down the baked flow field.',
    upstreamReadme: 'examples/erosion',
    playback: 'live-gpu',
    params: [
      { id: 'rain', label: 'Rainfall', min: 0, max: 1, step: 0.02, default: 0.45, labId: 'rainfall' },
      { id: 'haze', label: 'Haze', min: 0, max: 1, step: 0.02, default: 0.6, labId: 'haze' },
    ],
  },
]

export function sceneById(id: string): SceneEntry | undefined {
  return SCENE_CATALOG.find((s) => s.id === id)
}

export function defaultSceneId(): string {
  return SCENE_CATALOG[0]?.id ?? 'hello-hills'
}

export function viewerPath(entry: SceneEntry, baseUrl: string): string {
  const root = `${baseUrl}packs/${entry.pack}/web/index.html`
  const q = new URLSearchParams({ embed: '1' })
  if (entry.sceneQuery) q.set('scene', entry.sceneQuery)
  return `${root}?${q}`
}