import { describe, expect, test } from "bun:test"
import { readFileSync, existsSync } from "node:fs"
import path from "node:path"

const root = path.join(import.meta.dir, "..")

function decodeBlueChannel(p: number) {
  return (p & 0x1f) * 255 / 31
}

describe("esp32sim-board-lab bundle layout", () => {
  test("vendored wasm runtime is present", () => {
    expect(existsSync(path.join(root, "public/wasm/esp32sim.wasm"))).toBe(true)
    expect(existsSync(path.join(root, "public/wasm/worker.js"))).toBe(true)
  })

  test("curated presets manifest lists three firmware demos", () => {
    const presets = JSON.parse(readFileSync(path.join(root, "public/wasm/fw/presets.json"), "utf8")) as unknown[]
    expect(presets.length).toBe(3)
  })

  test("RGB565 blue decode uses five-bit mask", () => {
    const pureBlue = 0x001f
    expect(decodeBlueChannel(pureBlue)).toBeCloseTo(255, 0)
    expect(decodeBlueChannel(0x0020)).toBeLessThan(255)
  })
})