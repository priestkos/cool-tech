import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"

import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { parseDocument } from "@openbone/core"
import {
  OpenBonePlayerElement,
  Player,
  definePlayerElement,
} from "@openbone/player"

const EXAMPLES = path.join(import.meta.dirname, "../../../public/examples")

function loadObone(name: string) {
  return parseDocument(readFileSync(path.join(EXAMPLES, `${name}.obone`)))
}

function imageDataUrl(src: string): string {
  const buf = readFileSync(path.join(EXAMPLES, src))
  const ext = path.extname(src).toLowerCase()
  const mime =
    ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "application/octet-stream"
  return `data:${mime};base64,${buf.toString("base64")}`
}

beforeAll(() => {
  definePlayerElement()
})

describe("OpenBone sample documents", () => {
  test("knight.obone SHA-256 and structure", () => {
    const bytes = readFileSync(path.join(EXAMPLES, "knight.obone"))
    const hash = createHash("sha256").update(bytes).digest("hex")
    expect(hash).toBe("cc1b6aab79c6f22d389ca08bc87f541996cd2567d5ca7c00899ec7c9660967a6")
    const doc = parseDocument(bytes)
    expect(doc.format).toBe("openbone")
    expect(doc.animations?.map((a) => a.name).sort()).toEqual(["attack", "idle", "salute", "walk"])
    const sm = doc.stateMachines?.find((s) => s.name === "knight")
    expect(sm?.inputs?.map((i) => i.name).sort()).toEqual(["attack", "salute", "walk"])
  })

  test("walker.obone state machine character", () => {
    const doc = loadObone("walker")
    const sm = doc.stateMachines?.find((s) => s.name === "character")
    expect(sm?.inputs?.map((i) => i.name).sort()).toEqual(["jump", "speed", "walk"])
    expect(doc.animations?.map((a) => a.name).sort()).toEqual(["idle", "jump", "walk"])
  })

  test("button.obone state machine ui", () => {
    const doc = loadObone("button")
    expect(doc.stateMachines?.some((s) => s.name === "ui")).toBe(true)
  })
})

describe("Real @openbone/player exports", () => {
  test("definePlayerElement registers custom element", () => {
    expect(typeof definePlayerElement).toBe("function")
    expect(customElements.get("openbone-player")).toBeDefined()
    expect(OpenBonePlayerElement).toBeDefined()
    expect(Player).toBeDefined()
  })

  test(
    "Player fixture calls real playback APIs",
    async () => {
    const canvas = document.createElement("canvas")
    canvas.width = 320
    canvas.height = 240
    document.body.appendChild(canvas)
    const ctxStub = new Proxy(
      { canvas },
      {
        get(target, prop) {
          if (prop === "canvas") return canvas
          return (..._args: unknown[]) => target
        },
      },
    )
    canvas.getContext = ((type: string) =>
      type === "2d" ? (ctxStub as unknown as CanvasRenderingContext2D) : null) as typeof canvas.getContext
    const doc = loadObone("knight")
    const player = new Player({
      canvas,
      src: doc,
      baseUrl: `${EXAMPLES}/`,
      resolveImageUrl: (src) => imageDataUrl(src),
      stateMachine: "knight",
      scripts: "none",
      audio: false,
      renderer: "canvas",
    })
    await player.ready
    expect(player.skins).toEqual(["default"])
    player.setInput("walk", true)
    player.fire("attack")
    player.playAnimation("idle", true)
    player.setSkin(null)
    player.play()
    expect(player.playing).toBe(true)
    player.pause()
    expect(player.playing).toBe(false)
    player.dispose()
    },
    15_000,
  )
})

afterAll(() => {
  document.querySelectorAll("openbone-player").forEach((n) => n.remove())
})