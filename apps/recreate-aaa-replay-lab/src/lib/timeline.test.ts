import { describe, expect, test } from "bun:test"
import { parseLabFixture } from "./fixture-loader"
import {
  clampTime,
  fidelityAtTime,
  frameIndexAtTime,
  inputAtTime,
  recreationStateAtTime,
} from "./timeline"

const fixture = parseLabFixture({
  id: "t",
  title: "T",
  fps: 30,
  durationSeconds: 2,
  referenceVideo: "/a.webm",
  candidateVideo: "/b.webm",
  candidateOffset: 0,
  inputs: [
    { t: 0, axisX: -1, jump: false },
    { t: 1, axisX: 0.4, jump: true },
  ],
  samples: [
    {
      t: 0,
      fidelity_metric: 0.95,
      fidelity_components: { structure: 0.9, edges: 0.9, colour: 0.9 },
    },
    {
      t: 1,
      fidelity_metric: 0.7,
      fidelity_components: { structure: 0.7, edges: 0.7, colour: 0.7 },
    },
  ],
  pipeline: [
    { id: "capture", label: "C", status: "mock", detail: "d" },
    { id: "analysis", label: "A", status: "mock", detail: "d" },
    { id: "build", label: "B", status: "mock", detail: "d" },
    { id: "compare", label: "Co", status: "done", detail: "d" },
    { id: "fix", label: "F", status: "mock", detail: "d" },
  ],
})

describe("timeline", () => {
  test("frame index rounds at fps", () => {
    expect(frameIndexAtTime(0, 30)).toBe(0)
    expect(frameIndexAtTime(1 / 30, 30)).toBe(1)
  })

  test("input and fidelity hold last sample before t", () => {
    expect(inputAtTime(fixture.inputs, 0.5).axisX).toBe(-1)
    expect(inputAtTime(fixture.inputs, 1.2).jump).toBe(true)
    expect(fidelityAtTime(fixture.samples, 0.8).fidelity_metric).toBe(0.95)
    expect(fidelityAtTime(fixture.samples, 1.5).fidelity_metric).toBe(0.7)
  })

  test("recreation state follows input", () => {
    expect(recreationStateAtTime(fixture.inputs, 1.1).x).toBe(0.4)
    expect(clampTime(9, 2)).toBe(2)
  })
})