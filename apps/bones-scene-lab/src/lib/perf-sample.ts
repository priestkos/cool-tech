export type PerfSample = {
  fps: number
  frameMs: number
  gpuMs: number | null
  rendererLabel: string
  frameCount: number | null
}

type BonesFrame = {
  gap?: number
  page?: number
  gpu?: number | null
  loading?: boolean
}

type BonesPerfInfo = {
  adapter?: string
  hz?: number
  width?: number
  height?: number
}

type BonesPerfPayload = {
  info?: BonesPerfInfo
  frames?: BonesFrame[]
}

type BonesHost = {
  frames?: number
  perf?: () => BonesPerfPayload
  stands?: () => boolean
  cover?: () => number
}

function mean(nums: number[]): number {
  if (!nums.length) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

function rendererFromAdapter(adapter: string): string {
  return /swiftshader|llvmpipe|softpipe|angle/i.test(adapter)
    ? `WebGL2 / software (${adapter})`
    : `WebGPU (${adapter})`
}

export type PerfPollState = { frames: number; at: number }

/** Read perf snapshot from an iframe running Bones host.js (same-origin). */
export function sampleBonesPerf(
  win: Window | null,
  poll?: PerfPollState,
): PerfSample | null {
  if (!win) return null
  const bones = (win as unknown as { bones?: BonesHost }).bones
  if (!bones) return null

  const frameCount = typeof bones.frames === 'number' ? bones.frames : null
  let rendererLabel = 'Bones'
  let fps = 0
  let frameMs = 0
  let gpuMs: number | null = null

  if (!bones.perf) {
    return {
      fps: 0,
      frameMs: 0,
      gpuMs: null,
      rendererLabel: frameCount != null ? `${rendererLabel} · ${frameCount} frames` : rendererLabel,
      frameCount,
    }
  }

  let payload: BonesPerfPayload
  try {
    payload = bones.perf()
  } catch {
    return { fps: 0, frameMs: 0, gpuMs: null, rendererLabel, frameCount }
  }

  const adapter = payload.info?.adapter ?? ''
  if (adapter) rendererLabel = rendererFromAdapter(adapter)

  const frames = payload.frames ?? []
  const gaps = frames.map((f) => f.gap ?? 0).filter((g) => g > 0)
  const pageTimes = frames.map((f) => f.page ?? 0).filter((p) => p > 0)
  const gpuSamples = frames.map((f) => f.gpu).filter((g): g is number => g != null && g > 0)

  if (gaps.length) {
    frameMs = mean(gaps)
    fps = 1000 / frameMs
  } else if (pageTimes.length) {
    frameMs = mean(pageTimes)
    fps = 1000 / frameMs
  } else if (payload.info?.hz && payload.info.hz > 0) {
    fps = payload.info.hz
    frameMs = 1000 / fps
  } else if (frameCount != null && frameCount > 0) {
    rendererLabel = `${rendererLabel} · ${frameCount} frames`
  }

  gpuMs = gpuSamples.length ? mean(gpuSamples) : null

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  if (frameCount != null && poll && frameCount > poll.frames && poll.at > 0) {
    const dt = now - poll.at
    const df = frameCount - poll.frames
    if (dt > 250 && df > 0) {
      const derivedFps = (df / dt) * 1000
      if (derivedFps > 0 && derivedFps < 240) {
        fps = derivedFps
        frameMs = dt / df
      }
    }
  }
  if (poll && frameCount != null) {
    poll.frames = frameCount
    poll.at = now
  }

  return { fps, frameMs, gpuMs, rendererLabel, frameCount }
}