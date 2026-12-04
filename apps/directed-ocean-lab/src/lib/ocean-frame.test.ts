import { describe, expect, test } from "bun:test"
import { badgeForHost, badgeFromOceanFrame } from "./ocean-frame"

function frameDocument(options: {
  canvas: { backend: string } | null
  status: { hidden: boolean; textContent: string } | null
}): Document {
  return {
    querySelector(selector: string) {
      if (selector === "canvas") {
        if (!options.canvas) return null
        return { dataset: { backend: options.canvas.backend } }
      }
      if (selector === "#status") return options.status
      return null
    },
  } as unknown as Document
}

describe("badgeFromOceanFrame", () => {
  test("a null document returns null", () => {
    expect(badgeFromOceanFrame(null)).toBeNull()
  })

  test("no canvas and no status returns null", () => {
    expect(badgeFromOceanFrame(frameDocument({ canvas: null, status: null }))).toBeNull()
  })

  test("a webgpu canvas wins over a visible status error", () => {
    expect(
      badgeFromOceanFrame(
        frameDocument({
          canvas: { backend: "webgpu" },
          status: { hidden: false, textContent: "adapter failed" },
        }),
      ),
    ).toEqual({ state: "webgpu", label: "WebGPU" })
  })

  test("a webgl2 canvas reports WebGL2", () => {
    expect(
      badgeFromOceanFrame(frameDocument({ canvas: { backend: "webgl2" }, status: null })),
    ).toEqual({ state: "webgl2", label: "WebGL2" })
  })

  test("backend dataset values are case-sensitive", () => {
    expect(
      badgeFromOceanFrame(frameDocument({ canvas: { backend: "WebGPU" }, status: null })),
    ).toBeNull()
    expect(
      badgeFromOceanFrame(frameDocument({ canvas: { backend: "webgl" }, status: null })),
    ).toBeNull()
  })

  test("a visible status error becomes a renderer error", () => {
    expect(
      badgeFromOceanFrame(
        frameDocument({
          canvas: null,
          status: { hidden: false, textContent: "  WebGPU adapter request failed  " },
        }),
      ),
    ).toEqual({
      state: "unsupported",
      label: "Renderer error",
      detail: "WebGPU adapter request failed",
    })
  })

  test("a hidden status error is ignored", () => {
    expect(
      badgeFromOceanFrame(
        frameDocument({
          canvas: null,
          status: { hidden: true, textContent: "  WebGPU adapter request failed  " },
        }),
      ),
    ).toBeNull()
  })

  test("a visible empty status is ignored", () => {
    expect(
      badgeFromOceanFrame(
        frameDocument({
          canvas: null,
          status: { hidden: false, textContent: "" },
        }),
      ),
    ).toBeNull()
  })

  test("a preparing wave field prefix is not an error", () => {
    expect(
      badgeFromOceanFrame(
        frameDocument({
          canvas: null,
          status: { hidden: false, textContent: "Preparing wave field…" },
        }),
      ),
    ).toBeNull()
  })

  test("the preparing prefix matches without an end anchor", () => {
    expect(
      badgeFromOceanFrame(
        frameDocument({
          canvas: null,
          status: { hidden: false, textContent: "preparing wave field failed" },
        }),
      ),
    ).toBeNull()
  })

  test("a visible device-loss status is a renderer error", () => {
    expect(
      badgeFromOceanFrame(
        frameDocument({
          canvas: null,
          status: { hidden: false, textContent: "Lost the device" },
        }),
      ),
    ).toEqual({
      state: "unsupported",
      label: "Renderer error",
      detail: "Lost the device",
    })
  })
})

describe("badgeForHost", () => {
  test("forcing webgl2 ignores a missing WebGPU cap when WebGL2 exists", () => {
    expect(badgeForHost("webgl2", { webgpu: false, webgl2: true })).toEqual({ state: "checking" })
  })

  test("forcing webgl2 fails closed when the host has no WebGL2 context", () => {
    expect(badgeForHost("webgl2", { webgpu: true, webgl2: false })).toEqual({
      state: "unsupported",
      label: "WebGL2 unavailable",
      detail: "This browser cannot create a WebGL2 context. The iframe may fail to render.",
    })
  })

  test("no host backend is unsupported", () => {
    expect(badgeForHost(undefined, { webgpu: false, webgl2: false })).toEqual({
      state: "unsupported",
      label: "No GPU backend",
      detail: "Neither WebGPU nor WebGL2 is available in this browser.",
    })
  })

  test("either host backend is enough to keep checking", () => {
    expect(badgeForHost(undefined, { webgpu: true, webgl2: false })).toEqual({ state: "checking" })
    expect(badgeForHost(undefined, { webgpu: false, webgl2: true })).toEqual({ state: "checking" })
    expect(badgeForHost(undefined, { webgpu: true, webgl2: true })).toEqual({ state: "checking" })
  })
})
