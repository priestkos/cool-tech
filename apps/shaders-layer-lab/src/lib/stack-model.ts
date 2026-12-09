import { getShaderByName } from "shaders/registry"
import type { BlendMode } from "shaders/core"

export type StackLayer = {
  id: string
  shaderName: string
  enabled: boolean
  blendMode: BlendMode
  opacity: number
  /** Shader-specific props excluding blendMode/opacity/visible */
  props: Record<string, unknown>
}

export type StackState = {
  layers: StackLayer[]
  selectedLayerId: string | null
}

export function createLayerId(): string {
  return `layer_${Math.random().toString(36).slice(2, 10)}`
}

export function defaultPropsForShader(shaderName: string): Record<string, unknown> {
  const meta = getShaderByName(shaderName)
  if (!meta?.propsMetadata) return {}
  const props: Record<string, unknown> = {}
  for (const [key, spec] of Object.entries(meta.propsMetadata)) {
    if (key === "visible") continue
    const def = (spec as { default?: unknown }).default
    if (def !== undefined && def !== null) {
      props[key] = structuredClone(def)
    }
  }
  return props
}

export function addLayer(
  state: StackState,
  shaderName: string,
  atIndex?: number
): StackState {
  const layer: StackLayer = {
    id: createLayerId(),
    shaderName,
    enabled: true,
    blendMode: "normal",
    opacity: 1,
    props: defaultPropsForShader(shaderName),
  }
  const layers = [...state.layers]
  const index = atIndex === undefined ? layers.length : Math.max(0, Math.min(atIndex, layers.length))
  layers.splice(index, 0, layer)
  return { layers, selectedLayerId: layer.id }
}

export function removeLayer(state: StackState, layerId: string): StackState {
  const idx = state.layers.findIndex((l) => l.id === layerId)
  if (idx === -1) return state
  const layers = state.layers.filter((l) => l.id !== layerId)
  let selectedLayerId = state.selectedLayerId
  if (selectedLayerId === layerId) {
    selectedLayerId = layers[Math.min(idx, layers.length - 1)]?.id ?? null
  }
  return { layers, selectedLayerId }
}

export function reorderLayer(state: StackState, layerId: string, toIndex: number): StackState {
  const fromIndex = state.layers.findIndex((l) => l.id === layerId)
  if (fromIndex === -1) return state
  const layers = [...state.layers]
  const [item] = layers.splice(fromIndex, 1)
  const clamped = Math.max(0, Math.min(toIndex, layers.length))
  layers.splice(clamped, 0, item)
  return { ...state, layers }
}

export function moveLayerUp(state: StackState, layerId: string): StackState {
  const idx = state.layers.findIndex((l) => l.id === layerId)
  if (idx <= 0 || idx === -1) return state
  return reorderLayer(state, layerId, idx - 1)
}

export function moveLayerDown(state: StackState, layerId: string): StackState {
  const idx = state.layers.findIndex((l) => l.id === layerId)
  if (idx === -1 || idx >= state.layers.length - 1) return state
  return reorderLayer(state, layerId, idx + 1)
}

export function toggleLayer(state: StackState, layerId: string): StackState {
  return {
    ...state,
    layers: state.layers.map((l) =>
      l.id === layerId ? { ...l, enabled: !l.enabled } : l
    ),
  }
}

export function setLayerBlendMode(
  state: StackState,
  layerId: string,
  blendMode: BlendMode
): StackState {
  return {
    ...state,
    layers: state.layers.map((l) => (l.id === layerId ? { ...l, blendMode } : l)),
  }
}

export function setLayerOpacity(state: StackState, layerId: string, opacity: number): StackState {
  return {
    ...state,
    layers: state.layers.map((l) => (l.id === layerId ? { ...l, opacity } : l)),
  }
}

export function updateLayerProp(
  state: StackState,
  layerId: string,
  propName: string,
  value: unknown
): StackState {
  return {
    ...state,
    layers: state.layers.map((l) =>
      l.id === layerId ? { ...l, props: { ...l.props, [propName]: value } } : l
    ),
  }
}

export function selectLayer(state: StackState, layerId: string | null): StackState {
  return { ...state, selectedLayerId: layerId }
}

export function replaceStack(layers: StackLayer[], selectedLayerId?: string | null): StackState {
  return {
    layers,
    selectedLayerId: selectedLayerId ?? layers[0]?.id ?? null,
  }
}