import { describe, expect, test } from "bun:test"
import { getOpenVectorHost, loadFilesIntoEditor, type OpenVectorHost } from "./editor-bridge"

function iframeWith(contentWindow: object | null): HTMLIFrameElement {
  return { contentWindow } as HTMLIFrameElement
}

describe("getOpenVectorHost", () => {
  test("contentWindow null returns null", () => {
    expect(getOpenVectorHost(iframeWith(null))).toBeNull()
  })

  test("contentWindow without openVectorHost returns null", () => {
    expect(getOpenVectorHost(iframeWith({}))).toBeNull()
  })

  test("returns the host object as-is", () => {
    const host: OpenVectorHost = {
      pickImages: async () => [],
      download: () => {},
    }
    expect(getOpenVectorHost(iframeWith({ openVectorHost: host }))).toBe(host)
  })
})

describe("loadFilesIntoEditor", () => {
  test("contentWindow null returns false and does not throw", async () => {
    const file = new File(["x"], "x.png", { type: "image/png" })
    const loaded = await loadFilesIntoEditor(iframeWith(null), [file])
    expect(loaded).toBe(false)
  })

  test("empty files returns false and does not post", async () => {
    const calls: unknown[][] = []
    const iframe = iframeWith({
      postMessage(...args: unknown[]) {
        calls.push(args)
      },
    })
    expect(await loadFilesIntoEditor(iframe, [])).toBe(false)
    expect(calls).toHaveLength(0)
  })

  test("one file posts the load message once", async () => {
    const calls: unknown[][] = []
    const iframe = iframeWith({
      postMessage(...args: unknown[]) {
        calls.push(args)
      },
    })
    const file = new File(["pixels"], "mark.png", { type: "image/png" })
    const files = [file]
    expect(await loadFilesIntoEditor(iframe, files)).toBe(true)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.[0]).toEqual({ type: "openvector-lab-load", files })
    expect(calls[0]?.[1]).toBe("*")
  })
})
