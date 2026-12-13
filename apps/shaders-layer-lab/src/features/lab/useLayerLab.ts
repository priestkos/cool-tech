import { useCallback, useMemo, useState } from "react"
import type { BlendMode } from "shaders/core"
import { LAYER_PRESETS } from "@/lib/presets"
import { serializeStackToJsx } from "@/lib/jsx-serializer"
import {
  addLayer,
  moveLayerDown,
  moveLayerUp,
  removeLayer,
  replaceStack,
  selectLayer,
  setLayerBlendMode,
  setLayerOpacity,
  toggleLayer,
  updateLayerProp,
  type StackState,
} from "@/lib/stack-model"

const INITIAL: StackState = replaceStack(LAYER_PRESETS[0]!.layers.map((l) => ({ ...l, id: l.id })))

export function useLayerLab() {
  const [stack, setStack] = useState<StackState>(INITIAL)
  const [jsxOpen, setJsxOpen] = useState(false)

  const selectedLayer = useMemo(
    () => stack.layers.find((l) => l.id === stack.selectedLayerId) ?? null,
    [stack.layers, stack.selectedLayerId]
  )

  const jsxSnippet = useMemo(() => serializeStackToJsx(stack.layers), [stack.layers])

  const onAddShader = useCallback((shaderName: string) => {
    setStack((s) => addLayer(s, shaderName))
  }, [])

  const onRemove = useCallback((layerId: string) => {
    setStack((s) => removeLayer(s, layerId))
  }, [])

  const onMoveUp = useCallback((layerId: string) => {
    setStack((s) => moveLayerUp(s, layerId))
  }, [])

  const onMoveDown = useCallback((layerId: string) => {
    setStack((s) => moveLayerDown(s, layerId))
  }, [])

  const onToggle = useCallback((layerId: string) => {
    setStack((s) => toggleLayer(s, layerId))
  }, [])

  const onSelect = useCallback((layerId: string) => {
    setStack((s) => selectLayer(s, layerId))
  }, [])

  const onBlend = useCallback((layerId: string, blendMode: BlendMode) => {
    setStack((s) => setLayerBlendMode(s, layerId, blendMode))
  }, [])

  const onOpacity = useCallback((layerId: string, opacity: number) => {
    setStack((s) => setLayerOpacity(s, layerId, opacity))
  }, [])

  const onProp = useCallback((layerId: string, name: string, value: unknown) => {
    setStack((s) => updateLayerProp(s, layerId, name, value))
  }, [])

  const onPreset = useCallback((presetId: string) => {
    const preset = LAYER_PRESETS.find((p) => p.id === presetId)
    if (!preset) return
    const layers = preset.layers.map((l) => ({
      ...l,
      props: structuredClone(l.props),
    }))
    setStack(replaceStack(layers))
  }, [])

  return {
    stack,
    selectedLayer,
    jsxSnippet,
    jsxOpen,
    setJsxOpen,
    onAddShader,
    onRemove,
    onMoveUp,
    onMoveDown,
    onToggle,
    onSelect,
    onBlend,
    onOpacity,
    onProp,
    onPreset,
    presets: LAYER_PRESETS,
  }
}