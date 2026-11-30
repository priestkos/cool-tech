import { describe, expect, test } from "bun:test"
import { analyzeSvg, byteSizeUtf8 } from "./svg-stats"

describe("analyzeSvg", () => {
  test("no paths", () => {
    expect(analyzeSvg("<svg></svg>")).toEqual({
      pathCount: 0,
      pointCount: 0,
      commands: {},
    })
  })

  test("counts a path with commands and a path without d", () => {
    const svg = '<svg><path d="M0 0 L1 1 Z"/><path></path></svg>'
    expect(analyzeSvg(svg)).toEqual({
      pathCount: 2,
      pointCount: 2,
      commands: { M: 1, L: 1, Z: 1 },
    })
  })

  test("relative and absolute move commands are separate keys", () => {
    expect(analyzeSvg('<svg><path d="m0 0 M1 1"/></svg>').commands).toEqual({
      m: 1,
      M: 1,
    })
  })

  test("self-closing path counts", () => {
    expect(analyzeSvg('<svg><path d="M0 0"/></svg>')).toEqual({
      pathCount: 1,
      pointCount: 1,
      commands: { M: 1 },
    })
  })
})

describe("byteSizeUtf8", () => {
  test("counts UTF-8 bytes", () => {
    expect(byteSizeUtf8("A\u00e9")).toBe(3)
  })
})
