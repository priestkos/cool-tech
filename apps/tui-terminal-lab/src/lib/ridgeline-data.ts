/** Mock API endpoint shown in the ridgeline lab. */
export interface MockEndpoint {
  id: string
  label: string
  /** Shifts the latency histogram peak, 0–1 along the axis. */
  center: number
  /** Width multiplier for the body distribution. */
  spread: number
  /** How often a slow spike appears (seconds between peaks). */
  spikeEvery: number
}

export const MOCK_ENDPOINTS: readonly MockEndpoint[] = [
  { id: "auth", label: "POST /api/auth/session", center: 0.32, spread: 1, spikeEvery: 11 },
  { id: "search", label: "GET /api/search", center: 0.38, spread: 1.05, spikeEvery: 9 },
  { id: "checkout", label: "POST /api/checkout", center: 0.41, spread: 0.95, spikeEvery: 7 },
  { id: "projects", label: "GET /api/projects", center: 0.35, spread: 1.1, spikeEvery: 13 },
] as const

export const RIDGELINE_RATE = 8
export const SPIKE_AT = 1.9
export const SPIKE_FOR = 0.5
export const SPIKE_U = 0.8

export function hash(x: number, y: number): number {
  let value = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

/** Fraction of traffic that is slow for slice `id`, 0–1. */
export function slowFraction(id: number, spikeEvery: number): number {
  const since = id / RIDGELINE_RATE + spikeEvery / 2 - SPIKE_AT
  const offset =
    (since - Math.floor(since / spikeEvery) * spikeEvery - spikeEvery / 2) / SPIKE_FOR
  return Math.exp(-offset * offset)
}

/**
 * Histogram height at normalized latency position `u` (0–1) for slice `id` and an endpoint profile.
 */
export function endpointHistogram(
  id: number,
  u: number,
  endpoint: MockEndpoint,
): number {
  const center = endpoint.center + 0.05 * Math.sin(id * 0.23) + 0.05 * (hash(id, 1) - 0.5)
  const spread = 0.085 * endpoint.spread + 0.03 * hash(id, 2)
  const offset = (u - center) / spread
  const body = (0.62 + 0.3 * hash(id, 3)) * Math.exp(-offset * offset)
  const tail = u > center ? 0.2 * Math.exp(-(u - center) * 7) : 0
  const cover = Math.exp(-(((u - 0.47) / 0.3) ** 2))
  const noise =
    0.085 * Math.sin(u * 37 + hash(id, 4) * 6.3) +
    0.06 * Math.sin(u * 71 + hash(id, 5) * 6.3) +
    0.04 * Math.sin(u * 113 + hash(id, 6) * 6.3)
  const slow = slowFraction(id, endpoint.spikeEvery)
  const late = (u - SPIKE_U) / 0.045
  const spike = slow * (0.9 + 0.2 * hash(id, 7)) * Math.exp(-late * late)
  return Math.max(0, body + tail + noise * cover * (0.5 + body)) + spike
}

/** Bins `samples` into `binCount` equal-width buckets over [0,1]. */
export function binHistogram(samples: readonly number[], binCount: number): number[] {
  const bins = new Array<number>(binCount).fill(0)
  for (const u of samples) {
    const index = Math.min(binCount - 1, Math.max(0, Math.floor(u * binCount)))
    bins[index] = (bins[index] ?? 0) + 1
  }
  return bins
}

/** Picks which endpoint is highlighted from elapsed seconds (cycles every 6s). */
export function activeEndpointIndex(elapsedSec: number): number {
  const period = 6
  return Math.floor((elapsedSec % (period * MOCK_ENDPOINTS.length)) / period)
}