import { describe, expect, test } from "bun:test"
import { BoxGeometry, Mesh, MeshStandardMaterial } from "three"
import { applyRecreationInput } from "./recreation-scene"

function player(): Mesh {
  return new Mesh(new BoxGeometry(0.55, 0.55, 0.55), new MeshStandardMaterial({ color: "#58d6ff" }))
}

describe("applyRecreationInput", () => {
  test("rests at the origin pose", () => {
    const mesh = player()
    applyRecreationInput(mesh, 0, false, 0)
    expect(mesh.position.x).toBe(0)
    expect(mesh.position.y).toBe(0.35)
    expect(mesh.rotation.y).toBe(0)
  })

  test("maps a left axis into position and yaw", () => {
    const mesh = player()
    applyRecreationInput(mesh, -1, false, 0)
    expect(mesh.position.x).toBe(-2.2)
    expect(mesh.rotation.y).toBe(-0.6)
  })

  test("clamps a negative jump sine to the jump height", () => {
    const mesh = player()
    const t = 1
    expect(Math.sin(t * 5)).toBeLessThan(0)
    applyRecreationInput(mesh, 0, true, t)
    expect(mesh.position.y).toBe(0.8)
  })
})
