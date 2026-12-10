import { describe, expect, test } from "bun:test"
import { mutedFromUpstreamSoundButton, toggleMuted } from "./audio-mute"

describe("audio mute", () => {
  test("toggleMuted", () => {
    expect(toggleMuted(false)).toBe(true)
    expect(toggleMuted(true)).toBe(false)
  })

  test("mutedFromUpstreamSoundButton", () => {
    expect(mutedFromUpstreamSoundButton(true)).toBe(false)
    expect(mutedFromUpstreamSoundButton(false)).toBe(true)
  })
})