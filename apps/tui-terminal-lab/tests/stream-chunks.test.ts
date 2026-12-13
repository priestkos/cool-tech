import { describe, expect, test } from "bun:test"
import {
  chunkAssistantMarkdown,
  MOCK_ASSISTANT_ANSWER,
  settlePartialMarkdown,
  streamTokenIndex,
} from "../src/lib/stream-chunks.ts"

describe("stream chunks", () => {
  test("chunks reunite to full markdown", () => {
    const chunks = chunkAssistantMarkdown(MOCK_ASSISTANT_ANSWER)
    expect(chunks.join("")).toBe(MOCK_ASSISTANT_ANSWER)
    expect(chunks.length).toBeGreaterThan(10)
  })

  test("settlePartialMarkdown closes bold", () => {
    expect(settlePartialMarkdown("Hello **wo")).toContain("**")
  })

  test("streamTokenIndex progresses", () => {
    expect(streamTokenIndex(0, 10, 1000)).toBe(0)
    expect(streamTokenIndex(500, 10, 1000)).toBe(5)
    expect(streamTokenIndex(1000, 10, 1000)).toBe(10)
  })
})