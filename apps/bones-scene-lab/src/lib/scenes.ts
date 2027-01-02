export type SceneId = 'meadow' | 'town' | 'terrain' | 'foliage' | 'sky'

export type RecipeEnv = 'LAND' | 'RECIPE' | 'none'

export type LabScene = {
  id: SceneId
  label: string
  bundle: 'meadow' | 'town_demo' | 'terrain_demo' | 'start_flight'
  recipeEnv: RecipeEnv
  defaultRecipe: string
  recipeHelp: string
  extraEnv?: Record<string, string>
}

export const LAB_SCENES: LabScene[] = [
  {
    id: 'meadow',
    label: 'Meadow',
    bundle: 'meadow',
    recipeEnv: 'none',
    defaultRecipe: 'model bones\n  bones',
    recipeHelp: 'Meadow letters are built from site/scene/meadow/bones.txt; env tags like WOOD= dark tweak foliage.',
  },
  {
    id: 'town',
    label: 'Town',
    bundle: 'town_demo',
    recipeEnv: 'RECIPE',
    defaultRecipe: 'timber river village with a chapel, an inn, a smithy and a market',
    recipeHelp: 'Town words passed as RECIPE= (same as tools/bones town look).',
  },
  {
    id: 'terrain',
    label: 'Terrain',
    bundle: 'terrain_demo',
    recipeEnv: 'LAND',
    defaultRecipe: 'red desert canyon',
    recipeHelp: 'Multi-line terrain recipes are passed as a single LAND= value (URL + bones-set meta).',
  },
  {
    id: 'foliage',
    label: 'Foliage',
    bundle: 'terrain_demo',
    recipeEnv: 'LAND',
    defaultRecipe: 'autumn birch forest beside a clear stream',
    recipeHelp: 'Same terrain_demo build with plants on; LAND= drives foliage.Wild planting.',
    extraEnv: { PLANTS: '1' },
  },
  {
    id: 'sky',
    label: 'Sky',
    bundle: 'start_flight',
    recipeEnv: 'none',
    defaultRecipe: 'flight rings over islands — fly with WASD, mouse steer',
    recipeHelp: 'start_flight starter: atmosphere, clouds and rings (sky package).',
  },
]

export function sceneById(id: SceneId): LabScene {
  const s = LAB_SCENES.find((x) => x.id === id)
  if (!s) throw new Error(`unknown scene ${id}`)
  return s
}