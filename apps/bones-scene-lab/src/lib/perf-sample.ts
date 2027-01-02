export type PerfSample = {
  fps: number
  frameMs: number
  gpuMs: number | null
  rendererLabel: string
}

type BonesPerfInfo = {
  adapter?: string
  width?: number
  height?: number
}

type BonesPerfPayload = {
  info?: BonesPerfInfo
  frames?: { gap?: number; gpu?: number | null }[]
}

function mean(nums: number[]): number {
  if (!nums.length) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

/** Read perf snapshot from an iframe running Bones host.js (same-origin). */
export function sampleBonesPerf(win: Window | null): PerfSample | null {
  if (!win) return null
  const bones = (win as unknown as { bones?: { perf?: () => BonesPerfPayload } }).bones
  if (!bones?.perf) return null
  let payload: BonesPerfPayload
  try {
    payload = bones.perf()
  } catch {
    return null
  }
  const gaps = (payload.frames ?? []).map((f) => f.gap ?? 0).filter((g) => g > 0)
  const gpuSamples = (payload.frames ?? []).map((f) => f.gpu).filter((g): g is number => g != null)
  const frameMs = gaps.length ? mean(gaps) : 0
  const fps = frameMs > 0 ? 1000 / frameMs : 0
  const adapter = payload.info?.adapter ?? 'WebGPU'
  const rendererLabel = /swiftshader|llvmpipe|softpipe|angle/i.test(adapter)
    ? `WebGL2 / software (${adapter})`
    : `WebGPU (${adapter})`
  return {
    fps,
    frameMs,
    gpuMs: gpuSamples.length ? mean(gpuSamples) : null,
    rendererLabel,
  }
}