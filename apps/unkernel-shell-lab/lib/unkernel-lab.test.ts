import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import {
  ALPINE_SHA256,
  bootBaseShellOnce,
  execFixture,
  probeAlpineHead,
  readAlpineHeadFromBytes,
  UNKERNEL_VERSION,
} from "./unkernel-lab.ts"
import { checkSupport, createKernel } from "unkernel/web"
import { createHash } from "node:crypto"

const alpinePath = join(import.meta.dir, "..", "public", "distros", "alpine.erofs")

describe("unkernel shell lab", () => {
  test("alpine.erofs SHA-256 matches release", async () => {
    const file = Bun.file(alpinePath)
    expect(await file.exists()).toBe(true)
    const buf = new Uint8Array(await file.arrayBuffer())
    const hash = createHash("sha256").update(buf).digest("hex")
    expect(hash).toBe(ALPINE_SHA256)
    expect(buf.length).toBe(4_046_848)
  })

  test("probeDistro accepts hosted alpine.erofs", async () => {
    const file = Bun.file(alpinePath)
    const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer())
    const probed = probeAlpineHead(head)
    expect(probed.ok).toBe(true)
    expect(probed.label?.length).toBeGreaterThan(0)
    const header = readAlpineHeadFromBytes(head)
    expect(header).toBeTruthy()
  })

  test("checkSupport returns an honest report", async () => {
    const support = await checkSupport()
    expect(typeof support.wasm).toBe("boolean")
    expect(typeof support.jspi).toBe("boolean")
    expect(Array.isArray(support.problems)).toBe(true)
    if (support.ok) {
      expect(support.problems.length).toBe(0)
    }
  })

  test("base shell boot and uname when engine allows", async () => {
    const result = await bootBaseShellOnce()
    if (result.skipped) {
      expect(result.support.ok).toBe(false)
      console.log("[test] boot skipped:", result.why)
      return
    }
    expect(result.uname.toLowerCase()).toContain("linux")
  }, 180_000)

  test("execFixture uses real vm.exec", async () => {
    const support = await checkSupport()
    if (!support.ok) return
    const vm = await createKernel({ vsock: true })
    try {
      const out = await execFixture(vm, "uname")
      expect(out.toLowerCase()).toContain("linux")
    } finally {
      try {
        await vm.exec("poweroff", [])
      } catch {
        await vm.stop()
      }
      await vm.exited.catch(() => undefined)
    }
  }, 180_000)

  test("pinned unkernel version", () => {
    expect(UNKERNEL_VERSION).toBe("0.2.0-261126-fd204d3")
  })
})