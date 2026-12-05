import { describe, expect, test } from "bun:test"
import { parseLabFixture } from "./fixture-loader"
import {
  clampTime,
  fidelityAtTime,
  frameIndexAtTime,
  inputAtTime,
  recreationStateAtTime,
  timelineMarks,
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

  test("frame index clamps negatives and preserves NaN", () => {
    expect(frameIndexAtTime(-0.2, 30)).toBe(0)
    expect(frameIndexAtTime(0.5, 30)).toBe(15)
    expect(Number.isNaN(frameIndexAtTime(NaN, 30))).toBe(true)
  })

  test("clampTime clamps the ends and preserves NaN", () => {
    expect(clampTime(-1, 2)).toBe(0)
    expect(clampTime(2, 2)).toBe(2)
    expect(Number.isNaN(clampTime(NaN, 2))).toBe(true)
  })

  test("inputAtTime returns a zero sample only for an empty list", () => {
    expect(inputAtTime([], 1)).toEqual({ t: 0, axisX: 0, jump: false })
    const first = { t: 2, axisX: 0.3, jump: true }
    expect(inputAtTime([first], 0.5)).toBe(first)
  })

  test("out-of-order samples stop at the first later timestamp", () => {
    const samples = [
      { t: 1.5, axisX: 4, jump: false },
      { t: 0.1, axisX: -3, jump: true },
    ]
    expect(inputAtTime(samples, 0.5)).toBe(samples[0])
  })

  test("fidelityAtTime requires samples and keeps an equal timestamp", () => {
    expect(() => fidelityAtTime([], 0)).toThrow(/no fidelity samples/)
    expect(fidelityAtTime(fixture.samples, 1)).toBe(fixture.samples[1])
  })

  test("timeline marks use the larger of the frame step and duration over 8", () => {
    expect(timelineMarks(fixture)).toEqual([0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2])
  })

  test("recreation state reports the sample time", () => {
    expect(recreationStateAtTime(fixture.inputs, 0.5)).toEqual({
      x: -1,
      jump: false,
      t: 0,
    })
  })
})