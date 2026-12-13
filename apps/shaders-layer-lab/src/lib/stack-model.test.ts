import { describe, expect, test } from "bun:test"
import {
  addLayer,
  moveLayerDown,
  moveLayerUp,
  removeLayer,
  replaceStack,
  reorderLayer,
  setLayerOpacity,
  toggleLayer,
  updateLayerProp,
  type StackLayer,
  type StackState,
} from "./stack-model"

function layer(id: string): StackLayer {
  return {
    id,
    shaderName: "LinearGradient",
    enabled: true,
    blendMode: "normal",
    opacity: 1,
    props: { tint: id },
  }
}

function stack(ids: string[], selectedLayerId: string | null): StackState {
  return { layers: ids.map((id) => layer(id)), selectedLayerId }
}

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

  test("removeLayer returns the same state for a missing id", () => {
    const state = stack(["a", "b"], "a")
    expect(removeLayer(state, "missing")).toBe(state)
  })

  test("removing the selected layer selects the layer now at that index", () => {
    const state = stack(["a", "b", "c"], "b")
    const removedMiddle = removeLayer(state, "b")
    expect(removedMiddle.layers.map((item) => item.id)).toEqual(["a", "c"])
    expect(removedMiddle.selectedLayerId).toBe("c")

    expect(removeLayer(stack(["a", "b", "c"], "a"), "a").selectedLayerId).toBe("b")

    const removedLast = removeLayer(stack(["a", "b", "c"], "c"), "c")
    expect(removedLast.layers.map((item) => item.id)).toEqual(["a", "b"])
    expect(removedLast.selectedLayerId).toBe("b")

    expect(removeLayer(stack(["a"], "a"), "a")).toEqual({ layers: [], selectedLayerId: null })
  })

  test("moving the first layer up or the last layer down returns the same state", () => {
    const state = stack(["a", "b"], "a")
    expect(moveLayerUp(state, "a")).toBe(state)
    expect(moveLayerDown(state, "b")).toBe(state)
  })

  test("reorderLayer clamps a negative index to the start and an oversized index to the end", () => {
    const state = stack(["a", "b", "c"], "b")
    expect(reorderLayer(state, "c", -4).layers.map((item) => item.id)).toEqual(["c", "a", "b"])
    expect(reorderLayer(state, "a", 99).layers.map((item) => item.id)).toEqual(["b", "c", "a"])
    expect(reorderLayer(state, "c", -4).selectedLayerId).toBe("b")
  })

  test("toggle, opacity, and prop updates leave the other layers untouched", () => {
    const state = stack(["a", "b", "c"], "a")
    const toggled = toggleLayer(state, "b")
    expect(toggled.layers[1]!.enabled).toBe(false)
    expect(toggled.layers[0]).toBe(state.layers[0])
    expect(toggled.layers[2]).toBe(state.layers[2])

    const faded = setLayerOpacity(state, "a", 0.2)
    expect(faded.layers[0]!.opacity).toBe(0.2)
    expect(faded.layers[1]).toBe(state.layers[1])
    expect(faded.layers[2]).toBe(state.layers[2])
    expect(state.layers[0]!.opacity).toBe(1)

    const painted = updateLayerProp(state, "c", "tint", "changed")
    expect(painted.layers[2]!.props).toEqual({ tint: "changed" })
    expect(painted.layers[0]).toBe(state.layers[0])
    expect(painted.layers[1]).toBe(state.layers[1])
    expect(state.layers[2]!.props.tint).toBe("c")
  })
})