import { describe, expect, test } from "bun:test"
import { buildPipeStages, codeForStage } from "./pipe-stages"
import { presetBySlug } from "./presets"

describe("pipe scrubber stages", () => {
  test("mug preset exposes one stage per pipe op on final assignment", () => {
    const stages = buildPipeStages(presetBySlug("mug").code)
    expect(stages.length).toBeGreaterThanOrEqual(3)
    expect(stages.length).toBe(3)
    expect(stages.at(-1)?.code).toContain("mat(")
  })

  test("codeForStage returns cumulative prefix", () => {
    const source = presetBySlug("enclosure").code
    const stages = buildPipeStages(source)
    const mid = codeForStage(source, 1)
    expect(mid).toContain("bevel")
    expect(stages.length).toBe(4)
  })

  test("does not split on a pipe inside parentheses", () => {
    const stages = buildPipeStages("part = fn(a | b) | c")
    expect(stages.map((stage) => stage.op)).toEqual(["fn(a | b)", "c"])
  })

  test("drops an empty piece between pipes", () => {
    const stages = buildPipeStages("part = a || b")
    expect(stages.map((stage) => stage.op)).toEqual(["a", "b"])
    expect(stages[1]?.code).toBe("part = a | b")
  })

  test("a closing paren at depth zero does not swallow the next pipe", () => {
    const stages = buildPipeStages("part = a) | b")
    expect(stages.map((stage) => stage.op)).toEqual(["a)", "b"])
  })

  test("removes section and clearance lines before joining a continuation", () => {
    const source = ["part = a", 'section("x")', "clearance(1)", "# comment", "", "  | b"].join("\n")
    const stages = buildPipeStages(source)
    expect(stages.map((stage) => stage.op)).toEqual(["a", "b"])
    expect(stages[1]?.code).toBe("part = a | b")
    expect(stages[1]?.code.includes("section")).toBe(false)
    expect(stages[1]?.code.includes("clearance")).toBe(false)
  })

  test("uses part and the trimmed source when there is no assignment", () => {
    const stages = buildPipeStages("  box(1) | sphere(2)  ")
    expect(stages.map((stage) => stage.code)).toEqual([
      "part = box(1)",
      "part = box(1) | sphere(2)",
    ])
  })

  test("codeForStage returns the original source when the index is missing", () => {
    const source = "part = a | b\n"
    expect(codeForStage(source, 99)).toBe(source)
  })

  test("truncates an op longer than 48 characters", () => {
    const exact = "y".repeat(48)
    expect(buildPipeStages(`part = ${exact}`)[0]?.op).toBe(exact)

    const longer = "x".repeat(49)
    expect(buildPipeStages(`part = ${longer}`)[0]?.op).toBe(`${"x".repeat(45)}…`)

    const spaced = `${"a".repeat(40)}     ${"b".repeat(20)}`
    const stage = buildPipeStages(`part = ${spaced}`)[0]
    expect(stage?.op).toBe(`${"a".repeat(40)}…`)
    expect(stage?.code).toBe(`part = ${spaced}`)
  })

  test("keeps earlier assignments in the prefix and accumulates every op", () => {
    const stages = buildPipeStages("width = 2\nheight = 3\nbody = a | b | c")
    expect(stages[0]?.code).toBe("width = 2\nheight = 3\nbody = a")
    expect(stages[2]?.code).toBe("width = 2\nheight = 3\nbody = a | b | c")
  })
})