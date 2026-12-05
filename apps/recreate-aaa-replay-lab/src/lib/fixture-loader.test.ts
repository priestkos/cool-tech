import { describe, expect, test } from "bun:test"
import { loadLabFixture, parseLabFixture } from "./fixture-loader"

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

  test("rejects null and strings", () => {
    expect(() => parseLabFixture(null)).toThrow(/fixture must be an object/)
    expect(() => parseLabFixture("x")).toThrow(/fixture must be an object/)
  })

  test("treats an array as an object and rejects its inputs", () => {
    expect(() => parseLabFixture([])).toThrow("fixture.inputs must be a non-empty array")
  })

  test("rejects a single input with the non-empty message", () => {
    expect(() => parseLabFixture({ ...minimal, inputs: [minimal.inputs[0]] })).toThrow(
      "fixture.inputs must be a non-empty array",
    )
  })

  test("coerces jump with Boolean", () => {
    const textFalse = parseLabFixture({
      ...minimal,
      inputs: [
        { t: 0, axisX: 0, jump: "false" },
        { t: 1, axisX: 1, jump: false },
      ],
    })
    expect(textFalse.inputs[0]?.jump).toBe(true)

    const omitted = parseLabFixture({
      ...minimal,
      inputs: [
        { t: 0, axisX: 0 },
        { t: 1, axisX: 1, jump: true },
      ],
    })
    expect(omitted.inputs[0]?.jump).toBe(false)

    const numeric = parseLabFixture({
      ...minimal,
      inputs: [
        { t: 0, axisX: 0, jump: 0 },
        { t: 1, axisX: 1, jump: 1 },
      ],
    })
    expect(numeric.inputs[0]?.jump).toBe(false)
    expect(numeric.inputs[1]?.jump).toBe(true)
  })

  test("rejects non-finite fps", () => {
    expect(() => parseLabFixture({ ...minimal, fps: NaN })).toThrow(/finite number/)
    expect(() => parseLabFixture({ ...minimal, fps: Infinity })).toThrow(/finite number/)
  })

  test("rejects an empty title", () => {
    expect(() => parseLabFixture({ ...minimal, title: "" })).toThrow(/non-empty string/)
  })

  test("rejects empty samples", () => {
    expect(() => parseLabFixture({ ...minimal, samples: [] })).toThrow(/samples/)
  })

  test("throws when a sample has no fidelity components", () => {
    expect(() =>
      parseLabFixture({
        ...minimal,
        samples: [{ t: 0, fidelity_metric: 1 }],
      }),
    ).toThrow("undefined is not an object (evaluating 'components.structure')")
  })

  test("rejects a pipeline that is not five stages", () => {
    expect(() => parseLabFixture({ ...minimal, pipeline: minimal.pipeline.slice(0, 4) })).toThrow(
      /five stages/,
    )
  })

  test("loadLabFixture throws on HTTP 500", async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = async () => new Response("nope", { status: 500 })
    try {
      await expect(loadLabFixture()).rejects.toThrow(/HTTP 500/)
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})