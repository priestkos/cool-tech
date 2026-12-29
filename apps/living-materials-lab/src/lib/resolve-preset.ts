import type { MaterialTypeId } from "@/lib/lab-catalog"
import { presets } from "living-materials"

/** Match upstream qualified keys (`type/name`) when names collide across materials. */
export async function resolveMaterialPreset(
  type: MaterialTypeId,
  presetOrKey: string,
): Promise<{ type: string; preset: string }> {
  if (presetOrKey.includes("/")) {
    const keyed = await presets.find(presetOrKey)
    if (keyed?.type === type) return { type: keyed.type, preset: keyed.preset }
  }

  const preset = presetOrKey.includes("/") ? presetOrKey.split("/").pop()! : presetOrKey
  const qualified = `${type}/${preset}`
  const q = await presets.find(qualified)
  if (q?.type === type) return { type: q.type, preset: q.preset }

  const bare = await presets.find(preset)
  if (bare?.type === type) return { type: bare.type, preset: bare.preset }

  return { type, preset }
}