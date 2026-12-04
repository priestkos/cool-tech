import { describe, expect, test } from "bun:test"
import { parseLabFixture } from "./fixture-loader"

const minimal = {
  id: "test",
  title: "Test",
  fps: 30,
  durationSeconds: 2,
  referenceVideo: "/fixtures/reference.webm",
  candidateVideo: "/fixtures/candidate.webm",
  candidateOffset: 0,
  inputs: [
    { t: 0, axisX: 0, jump: false },
    { t: 1, axisX: 0.5, jump: true },
  ],
  samples: [
    {
      t: 0,
      fidelity_metric: 0.9,
      fidelity_components: { structure: 0.9, edges: 0.8, colour: 0.85 },
    },
  ],
  pipeline: [
    { id: "capture", label: "Capture", status: "mock", detail: "mock" },
    { id: "analysis", label: "Analysis", status: "mock", detail: "mock" },
    { id: "build", label: "Build", status: "mock", detail: "mock" },
    { id: "compare", label: "Compare", status: "done", detail: "ok" },
    { id: "fix", label: "Fix", status: "mock", detail: "mock" },
  ],
}

describe("parseLabFixture", () => {
  test("parses a valid fixture", () => {
    const fixture = parseLabFixture(minimal)
    expect(fixture.id).toBe("test")
    expect(fixture.inputs).toHaveLength(2)
    expect(fixture.pipeline).toHaveLength(5)
  })

  test("rejects missing inputs", () => {
    expect(() => parseLabFixture({ ...minimal, inputs: [] })).toThrow(/inputs/)
  })
})