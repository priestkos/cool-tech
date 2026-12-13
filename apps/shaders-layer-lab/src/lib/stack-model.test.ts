import { describe, expect, test } from "bun:test"
import {
  addLayer,
  moveLayerDown,
  moveLayerUp,
  removeLayer,
  replaceStack,
  reorderLayer,
  toggleLayer,
  updateLayerProp,
} from "./stack-model"

describe("stack model", () => {
  test("add, reorder, remove, prop updates", () => {
    let state = replaceStack([])
    state = addLayer(state, "LinearGradient")
    const firstId = state.layers[0]!.id
    state = addLayer(state, "CursorTrail")
    expect(state.layers).toHaveLength(2)
    expect(state.selectedLayerId).toBe(state.layers[1]!.id)

    state = moveLayerUp(state, state.layers[1]!.id)
    expect(state.layers[0]!.shaderName).toBe("CursorTrail")

    state = moveLayerDown(state, state.layers[0]!.id)
    expect(state.layers[1]!.shaderName).toBe("CursorTrail")

    state = reorderLayer(state, firstId, 0)
    expect(state.layers[0]!.id).toBe(firstId)

    state = updateLayerProp(state, firstId, "colorA", "#abcdef")
    expect(state.layers.find((l) => l.id === firstId)?.props.colorA).toBe("#abcdef")

    state = toggleLayer(state, firstId)
    expect(state.layers.find((l) => l.id === firstId)?.enabled).toBe(false)

    state = removeLayer(state, firstId)
    expect(state.layers).toHaveLength(1)
    expect(state.layers[0]!.shaderName).toBe("CursorTrail")
  })
})