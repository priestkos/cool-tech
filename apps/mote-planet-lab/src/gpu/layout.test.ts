import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { Records, structLayout } from "./layout.ts"

const shaders = join(dirname(fileURLToPath(import.meta.url)), "../shaders")
const common = readFileSync(join(shaders, "common.wgsl"), "utf8")
const marbles = readFileSync(join(shaders, "marbles.wgsl"), "utf8")
const upscale = readFileSync(join(shaders, "upscale-record.wgsl"), "utf8")

describe("structLayout", () => {
  test("pads vec3 fields to 16-byte alignment", () => {
    const layout = structLayout(
      "struct Rec { a: f32, b: vec3f, c: u32 }",
      "Rec",
    )
    expect(layout.fields.a).toEqual({ offset: 0, words: 1, whole: false })
    expect(layout.fields.b).toEqual({ offset: 16, words: 3, whole: false })
    expect(layout.fields.c).toEqual({ offset: 28, words: 1, whole: true })
    expect(layout.size).toBe(32)
  })

  test("ignores comments and rejects missing structs or unknown types", () => {
    const layout = structLayout(
      "struct Rec {\n  a: f32, // keep\n  b: u32,\n}",
      "Rec",
    )
    expect(layout.fields.b?.offset).toBe(4)
    expect(() => structLayout("struct Other { a: f32 }", "Rec")).toThrow("no struct Rec")
    expect(() => structLayout("struct Rec { a: mat4x4f }", "Rec")).toThrow("unknown type")
  })

  test("reads Frame, Marble, and Upscale from the shader text the host uploads", () => {
    const frame = structLayout(common, "Frame")
    expect(frame.fields.eye_at).toEqual({ offset: 0, words: 3, whole: true })
    expect(frame.fields.focal?.offset).toBe(12)
    expect(frame.fields.eye_rest?.offset).toBe(16)
    expect(frame.fields.shift?.offset).toBe(264)
    expect(frame.fields.chunks?.offset).toBe(272)
    expect(frame.size).toBe(288)

    const marble = structLayout(marbles, "Marble")
    expect(marble.fields.centre?.offset).toBe(0)
    expect(marble.fields.radius?.offset).toBe(12)
    expect(marble.fields.base?.offset).toBe(16)
    expect(marble.fields.seed?.offset).toBe(44)
    expect(marble.size).toBe(48)

    const record = structLayout(upscale, "Upscale")
    expect(record.fields.was_right?.offset).toBe(0)
    expect(record.fields.flags?.whole).toBe(true)
    expect(record.size % 16).toBe(0)
  })
})

describe("Records", () => {
  test("writes scalars and vectors into the matching lanes", () => {
    const layout = structLayout("struct Rec { n: u32, rgb: vec3f }", "Rec")
    const records = new Records(layout, 2)
    records.set("n", 7, 1)
    records.set("rgb", [0.25, 0.5, 0.75], 1)
    const words = new Uint32Array(records.bytes)
    const floats = new Float32Array(records.bytes)
    const base = layout.size / 4
    expect(words[base + layout.fields.n!.offset / 4]).toBe(7)
    expect(floats[base + layout.fields.rgb!.offset / 4]).toBeCloseTo(0.25)
    expect(floats[base + layout.fields.rgb!.offset / 4 + 2]).toBeCloseTo(0.75)
  })

  test("rejects unknown fields and the wrong number of values", () => {
    const records = new Records(structLayout("struct Rec { n: u32, rgb: vec3f }", "Rec"))
    expect(() => records.set("missing", 1)).toThrow("no field missing")
    expect(() => records.set("rgb", [1, 2])).toThrow("takes 3 numbers")
  })
})
