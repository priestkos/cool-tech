import { describe, expect, test } from "bun:test"
import { chunkAssistantMarkdown, settlePartialMarkdown, streamTokenIndex } from "./stream-chunks.ts"

describe("chunkAssistantMarkdown", () => {
  test("sticks leading whitespace to the next token and trailing whitespace to the last", () => {
    expect(chunkAssistantMarkdown("  hello")).toEqual(["  h", "el", "l", "o"])
    expect(chunkAssistantMarkdown("\n\nab")).toEqual(["\n\na", "b"])
    expect(chunkAssistantMarkdown("hi  ")).toEqual(["h", "i  "])
    expect(chunkAssistantMarkdown("hi \n")).toEqual(["h", "i \n"])
    expect(chunkAssistantMarkdown("   ")).toEqual([])
  })

  test("keeps a fence, bold mark, hash run, and any other character as their own tokens", () => {
    expect(chunkAssistantMarkdown("```ts rest")).toEqual(["```ts", " re", "s", "t"])
    expect(chunkAssistantMarkdown("```!")).toEqual(["```", "!"])
    expect(chunkAssistantMarkdown("a**b")).toEqual(["a", "**", "b"])
    expect(chunkAssistantMarkdown(" **")).toEqual([" **"])
    expect(chunkAssistantMarkdown("### Title")).toEqual(["### ", "Ti", "t", "le"])
    expect(chunkAssistantMarkdown("\thi")).toEqual(["\t", "hi"])
  })

  test("splits word characters by 1 + (token count % 2) and stops at a non-word", () => {
    expect(chunkAssistantMarkdown("xyz")).toEqual(["x", "yz"])
    expect(chunkAssistantMarkdown("ab,cd")).toEqual(["a", "b", ",", "cd"])
  })
})

describe("settlePartialMarkdown", () => {
  test("leaves an odd fence count or a fence-starting last line unchanged", () => {
    expect(settlePartialMarkdown("hello ``` world")).toBe("hello ``` world")
    expect(settlePartialMarkdown("```\n```code")).toBe("```\n```code")
    expect(settlePartialMarkdown("```\nplain **x")).toBe("```\nplain **x")
  })

  test("balances an odd backtick count and an odd bold count on the last line", () => {
    expect(settlePartialMarkdown("hello `")).toBe("hello ")
    expect(settlePartialMarkdown("hello `x")).toBe("hello `x`")
    expect(settlePartialMarkdown("hello **")).toBe("hello ")
    expect(settlePartialMarkdown("hello **wo")).toBe("hello **wo**")
    expect(settlePartialMarkdown("text **`")).toBe("text ")
    expect(settlePartialMarkdown("a `b` **c**")).toBe("a `b` **c**")
    expect(settlePartialMarkdown("line with `\nplain")).toBe("line with `\nplain")
  })
})

describe("streamTokenIndex", () => {
  test("returns 0 for a non-positive count or duration, and for negative elapsed time", () => {
    expect(streamTokenIndex(50, 0, 1000)).toBe(0)
    expect(streamTokenIndex(50, -3, 1000)).toBe(0)
    expect(streamTokenIndex(50, 10, 0)).toBe(0)
    expect(streamTokenIndex(50, 10, -8)).toBe(0)
    expect(streamTokenIndex(-5, 10, 1000)).toBe(0)
  })

  test("returns the token count at the end and uses Math.ceil before that", () => {
    expect(streamTokenIndex(0, 10, 1000)).toBe(0)
    expect(streamTokenIndex(1, 10, 1000)).toBe(1)
    expect(streamTokenIndex(101, 10, 1000)).toBe(2)
    expect(streamTokenIndex(999, 10, 1000)).toBe(10)
    expect(streamTokenIndex(1000, 10, 1000)).toBe(10)
    expect(streamTokenIndex(5000, 4, 1000)).toBe(4)
  })
})
