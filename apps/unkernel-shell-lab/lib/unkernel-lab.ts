import {
  checkSupport,
  createKernel,
  probeDistro,
  readDistroHeader,
  resetDataDisk,
  webCpuBlocker,
  type BootProgress,
  type CreateKernelOptions,
  type KernelHandle,
  type SupportReport,
} from "unkernel/web"

export const UNKERNEL_VERSION = "0.2.0-261126-fd204d3" as const

const publicUrl = (path: string) => {
  const rel = path.startsWith("/") ? path.slice(1) : path
  return `${import.meta.env.BASE_URL ?? "/"}${rel}`
}

export const ALPINE_DISTRO_URL = publicUrl("distros/alpine.erofs")
export const DEBIAN_DISTRO_URL = publicUrl("distros/debian.erofs")

export const ALPINE_SHA256 =
  "4253fdcaf3fe289f6a48eb565b5ca1eb43e147e6b9d9985ffbca865b3984a9a8"

export type DistroId = "alpine" | "debian" | "base"

export type BootProgressLine = {
  atMs: number
  label: string
  detail?: string
}

export function formatBootProgress(p: BootProgress): string {
  if (p.stage === "worker") return `worker (jspi=${p.jspi})`
  if (p.stage === "download") {
    return `download ${p.url ?? ""} ${p.done ?? 0}/${p.total ?? "?"}`
  }
  if (p.stage === "compile") return "compile wasm module"
  if (p.stage === "compiled")
    return `compiled in ${p.ms}ms (memory64=${p.memory64})`
  if (p.stage === "memory") {
    const fb = p.failures.length ? " (fallback)" : ""
    return `memory ${p.mib} MiB requested ${p.requestedMiB}${fb}`
  }
  if (p.stage === "instantiate") return "instantiate"
  if (p.stage === "start") return `start: ${p.cmdline}`
  return String((p as { stage: string }).stage)
}

export function probeAlpineHead(
  head: Uint8Array,
): { ok: boolean; label?: string; uuid?: string } {
  const probed = probeDistro(head)
  if (!probed) return { ok: false }
  return { ok: true, label: probed.label, uuid: probed.uuid }
}

export function readAlpineHeadFromBytes(head: Uint8Array) {
  return readDistroHeader(head)
}

export type LabBootOptions = {
  distro: DistroId
  worker: boolean
  safeMode: boolean
  persistentDisk: boolean
  display: boolean
  debianAvailable: boolean
}

export function buildCreateKernelOptions(
  opts: LabBootOptions,
  hooks: {
    onProgress?: (p: BootProgress) => void
    onDisplay?: CreateKernelOptions["onDisplay"]
    dataDiskNotice?: (msg: string) => void
  } = {},
): CreateKernelOptions & { worker?: boolean } {
  const base: CreateKernelOptions & { worker?: boolean } = {
    onProgress: hooks.onProgress,
    worker: opts.worker,
    display: opts.display ? { width: 800, height: 600 } : false,
    onDisplay: hooks.onDisplay,
    vsock: true,
  }

  if (opts.persistentDisk) {
    base.disks = [{ kind: "data", template: "bundled" }]
    base.onDiskError = (i, err) => {
      hooks.dataDiskNotice?.(`Disk ${i} flush error: ${String(err)}`)
    }
  }

  if (opts.distro === "alpine") {
    base.distro = ALPINE_DISTRO_URL
  } else if (opts.distro === "debian" && opts.debianAvailable) {
    base.distro = DEBIAN_DISTRO_URL
  }

  if (opts.safeMode) {
    base.cmdline = "console=hvc0 rdinit=/init kw.root=initramfs"
  }

  return base
}

export async function bootLabKernel(
  opts: LabBootOptions,
  hooks: Parameters<typeof buildCreateKernelOptions>[1] = {},
): Promise<{ vm: KernelHandle; support: SupportReport; bootMs: number }> {
  const support = await checkSupport()
  const t0 = performance.now()
  const vm = await createKernel(buildCreateKernelOptions(opts, hooks))
  const bootMs = performance.now() - t0
  return { vm, support, bootMs }
}

export async function execFixture(
  vm: KernelHandle,
  kind: "uname" | "release" | "glimmer" | "glimmer-test",
): Promise<string> {
  if (kind === "uname") {
    const r = await vm.exec("uname", ["-a"])
    return r.stdout.trim()
  }
  if (kind === "release") {
    const r = await vm.exec("cat", ["/etc/alpine-release"])
    if (r.exitCode !== 0) {
      const alt = await vm.exec("cat", ["/etc/os-release"])
      return alt.stdout.trim()
    }
    return r.stdout.trim()
  }
  if (kind === "glimmer") {
    const r = await vm.exec("/usr/bin/glimmer", [], { timeout: 30_000 })
    return `exit ${r.exitCode}\n${r.stdout}${r.stderr}`
  }
  const r = await vm.exec("/usr/bin/glimmer", ["--test"], { timeout: 60_000 })
  return `exit ${r.exitCode}\n${r.stdout}${r.stderr}`
}

export async function shutdownGuest(vm: KernelHandle) {
  try {
    await vm.exec("poweroff", [])
  } catch {
    /* guest may already be stopping */
  }
  await vm.exited.catch(() => undefined)
}

export async function resetPersistentDisk() {
  await resetDataDisk()
}

export function workerBlockerReason(worker: boolean): string | undefined {
  return webCpuBlocker({ worker })
}

export function paintFrame(
  ctx: CanvasRenderingContext2D,
  data: Uint8ClampedArray,
  width: number,
  height: number,
) {
  const copy = new Uint8ClampedArray(data.length)
  copy.set(data)
  const imageData = new ImageData(copy, width, height)
  ctx.putImageData(imageData, 0, 0)
}

export function frameFromVm(vm: KernelHandle) {
  return vm.frame()
}

/** Node/Bun boot smoke without distro (base shell). */
export async function bootBaseShellOnce(): Promise<{
  support: SupportReport
  uname: string
  skipped: boolean
  why?: string
}> {
  const support = await checkSupport()
  if (!support.ok) {
    return {
      support,
      uname: "",
      skipped: true,
      why: support.problems.join("; "),
    }
  }
  const vm = await createKernel({ vsock: true })
  try {
    const r = await vm.exec("uname", ["-a"], { timeout: 120_000 })
    return { support, uname: r.stdout.trim(), skipped: false }
  } finally {
    await shutdownGuest(vm)
  }
}