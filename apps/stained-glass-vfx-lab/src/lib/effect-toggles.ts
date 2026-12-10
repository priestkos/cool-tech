export type EffectKey = "glass" | "shards" | "spikes" | "dustShafts" | "bloom"

export type EffectToggleState = Record<EffectKey, boolean>

export const DEFAULT_EFFECTS: EffectToggleState = {
  glass: true,
  shards: true,
  spikes: true,
  dustShafts: true,
  bloom: true,
}

export function toggleEffect(state: EffectToggleState, key: EffectKey): EffectToggleState {
  return { ...state, [key]: !state[key] }
}

export function applyEffectsToLab(lab: Partial<EffectToggleState> & { muted?: boolean }, state: EffectToggleState, muted: boolean) {
  lab.glass = state.glass
  lab.shards = state.shards
  lab.spikes = state.spikes
  lab.dustShafts = state.dustShafts
  lab.bloom = state.bloom
  lab.muted = muted
}