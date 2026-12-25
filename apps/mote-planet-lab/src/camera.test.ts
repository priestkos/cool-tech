import { describe, expect, test } from "bun:test"
import { Camera } from "./camera.ts"

describe("Camera", () => {
  test("look aims the gaze and clears leftover motion", () => {
    const camera = new Camera()
    camera.motion[0] = 4
    camera.look([0, 0, 0], [0, 0, 10])
    expect(camera.eye).toEqual([0, 0, 0])
    expect(camera.pitch).toBeCloseTo(0, 10)
    expect(camera.heading[2]).toBeCloseTo(1, 10)
    expect(camera.motion).toEqual([0, 0, 0])
    const view = camera.view()
    expect(view.ahead[2]).toBeCloseTo(1, 10)
  })

  test("look can pitch up without rolling the heading", () => {
    const camera = new Camera()
    camera.look([0, 0, 0], [0, 10, 0])
    expect(camera.pitch).toBeCloseTo(Math.PI / 2, 10)
    expect(camera.view().ahead[1]).toBeCloseTo(1, 5)
  })

  test("held keys ease the eye forward, and walking ignores vertical keys", () => {
    const flying = new Camera()
    flying.look([0, 0, 0], [0, 0, 1])
    flying.held.add("KeyW")
    flying.step(0.2)
    expect(flying.eye[2]).toBeGreaterThan(0)

    const walking = new Camera()
    walking.walking = true
    walking.look([0, 0, 0], [0, 0, 1])
    walking.held.add("Space")
    walking.step(0.2)
    expect(walking.eye[1]).toBeCloseTo(0, 8)
  })

  test("a round world keeps up pointing away from the origin", () => {
    const camera = new Camera()
    camera.round = true
    camera.look([10, 0, 0], [10, 0, 4])
    camera.step(0.05)
    expect(camera.up[0]).toBeCloseTo(1, 5)
    expect(camera.up[1]).toBeCloseTo(0, 5)
    expect(camera.up[2]).toBeCloseTo(0, 5)
  })
})
