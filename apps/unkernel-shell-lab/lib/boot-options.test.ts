import { describe, expect, test } from "bun:test"
import type { BootProgress, KernelHandle } from "unkernel/web"
import {
  ALPINE_DISTRO_URL,
  buildCreateKernelOptions,
  DEBIAN_DISTRO_URL,
  execFixture,
  formatBootProgress,
  probeAlpineHead,
  type LabBootOptions,
} from "./unkernel-lab.ts"

const alpine: LabBootOptions = {
  distro: "alpine",
  worker: false,
  safeMode: false,
  persistentDisk: false,
  display: false,
  debianAvailable: false,
}

describe("distro urls", () => {
  test("stay under the vite base", () => {
    const base = import.meta.env.BASE_URL ?? "/"
    expect(ALPINE_DISTRO_URL).toBe(`${base}distros/alpine.erofs`)
    expect(DEBIAN_DISTRO_URL).toBe(`${base}distros/debian.erofs`)
  })
})

describe("formatBootProgress", () => {
  test("worker", () => {
    expect(formatBootProgress({ stage: "worker", jspi: true })).toBe("worker (jspi=true)")
  })

  test("download with counts", () => {
    const progress: BootProgress = {
      stage: "download",
      what: "initrd",
      url: ALPINE_DISTRO_URL,
      loaded: 1,
      total: 4,
      done: 1 as unknown as boolean,
    }
    expect(formatBootProgress(progress)).toBe(`download ${ALPINE_DISTRO_URL} 1/4`)
  })

  test("download with stage only", () => {
    expect(formatBootProgress({ stage: "download" } as BootProgress)).toBe("download  0/?")
  })

  test("compile", () => {
    expect(formatBootProgress({ stage: "compile" })).toBe("compile wasm module")
  })

  test("compiled", () => {
    expect(formatBootProgress({ stage: "compiled", ms: 12, memory64: false })).toBe(
      "compiled in 12ms (memory64=false)",
    )
  })

  test("memory", () => {
    expect(
      formatBootProgress({
        stage: "memory",
        mib: 32,
        requestedMiB: 64,
        failures: [],
        memory64: false,
      }),
    ).toBe("memory 32 MiB requested 64")
    expect(
      formatBootProgress({
        stage: "memory",
        mib: 32,
        requestedMiB: 64,
        failures: ["oom"],
        memory64: false,
      }),
    ).toBe("memory 32 MiB requested 64 (fallback)")
  })

  test("instantiate and start", () => {
    expect(formatBootProgress({ stage: "instantiate" })).toBe("instantiate")
    expect(formatBootProgress({ stage: "start", cmdline: "console=hvc0" })).toBe(
      "start: console=hvc0",
    )
  })

  test("unknown stage", () => {
    expect(formatBootProgress({ stage: "mystery" } as BootProgress)).toBe("mystery")
  })
})

describe("buildCreateKernelOptions", () => {
  test("alpine defaults", () => {
    const options = buildCreateKernelOptions(alpine)
    expect(options.distro).toBe(ALPINE_DISTRO_URL)
    expect(options.worker).toBe(false)
    expect(options.display).toBe(false)
    expect(options.vsock).toBe(true)
    expect(options.cmdline).toBeUndefined()
    expect(options.disks).toBeUndefined()
  })

  test("debian when the image is available", () => {
    expect(
      buildCreateKernelOptions({ ...alpine, distro: "debian", debianAvailable: true }).distro,
    ).toBe(DEBIAN_DISTRO_URL)
  })

  test("debian without an image leaves distro unset", () => {
    expect(
      buildCreateKernelOptions({ ...alpine, distro: "debian", debianAvailable: false }).distro,
    ).toBeUndefined()
  })

  test("base shell leaves distro unset", () => {
    expect(buildCreateKernelOptions({ ...alpine, distro: "base" }).distro).toBeUndefined()
  })

  test("safe mode sets the initramfs cmdline", () => {
    expect(buildCreateKernelOptions({ ...alpine, safeMode: true }).cmdline).toBe(
      "console=hvc0 rdinit=/init kw.root=initramfs",
    )
  })

  test("persistent disk wires a bundled data disk and reports flush errors", () => {
    const notices: string[] = []
    const options = buildCreateKernelOptions(
      { ...alpine, persistentDisk: true },
      { dataDiskNotice: (msg) => notices.push(msg) },
    )
    expect(options.disks).toEqual([{ kind: "data", template: "bundled" }])
    options.onDiskError?.(1, new Error("flush"))
    expect(notices).toHaveLength(1)
    expect(notices[0]).toContain("Disk 1")
    expect(notices[0]).toContain("flush")
  })

  test("display requests 800 by 600", () => {
    expect(buildCreateKernelOptions({ ...alpine, display: true }).display).toEqual({
      width: 800,
      height: 600,
    })
  })

  test("progress and display hooks are passed through", () => {
    const onProgress = () => {}
    const onDisplay = () => {}
    const options = buildCreateKernelOptions(alpine, { onProgress, onDisplay })
    expect(options.onProgress).toBe(onProgress)
    expect(options.onDisplay).toBe(onDisplay)
  })
})

describe("probeAlpineHead", () => {
  test("empty and zero heads are not alpine images", () => {
    expect(probeAlpineHead(new Uint8Array(0))).toEqual({ ok: false })
    expect(probeAlpineHead(new Uint8Array(16))).toEqual({ ok: false })
  })
})

describe("execFixture", () => {
  function fakeKernel(
    handler: (
      file: string,
      args: readonly string[] | undefined,
    ) => { exitCode: number; stdout: string; stderr: string },
  ) {
    const calls: Array<{ file: string; args: readonly string[] | undefined }> = []
    const vm = {
      async exec(file: string, args?: readonly string[]) {
        calls.push({ file, args })
        return { ...handler(file, args), signal: null }
      },
    } as KernelHandle
    return { vm, calls }
  }

  test("uname returns trimmed stdout", async () => {
    const { vm, calls } = fakeKernel(() => ({ exitCode: 0, stdout: " linux x\n", stderr: "" }))
    expect(await execFixture(vm, "uname")).toBe("linux x")
    expect(calls).toEqual([{ file: "uname", args: ["-a"] }])
  })

  test("release falls back to os-release when alpine-release fails", async () => {
    const { vm, calls } = fakeKernel((_file, args) => {
      if (args?.[0] === "/etc/alpine-release") return { exitCode: 1, stdout: "nope\n", stderr: "" }
      return { exitCode: 0, stdout: " Alpine Linux\n", stderr: "" }
    })
    expect(await execFixture(vm, "release")).toBe("Alpine Linux")
    expect(calls).toEqual([
      { file: "cat", args: ["/etc/alpine-release"] },
      { file: "cat", args: ["/etc/os-release"] },
    ])
  })

  test("release keeps alpine-release when it exits 0", async () => {
    const { vm, calls } = fakeKernel(() => ({ exitCode: 0, stdout: "3.20\n", stderr: "" }))
    expect(await execFixture(vm, "release")).toBe("3.20")
    expect(calls.some((call) => call.args?.[0] === "/etc/os-release")).toBe(false)
  })

  test("glimmer includes exit code, stdout, and stderr", async () => {
    const { vm } = fakeKernel(() => ({ exitCode: 3, stdout: "glimmer-out", stderr: "glimmer-err" }))
    expect(await execFixture(vm, "glimmer")).toBe("exit 3\nglimmer-outglimmer-err")
  })
})
