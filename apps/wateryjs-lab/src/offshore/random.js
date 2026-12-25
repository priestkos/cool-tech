// Deterministic helpers shared by the offshore modules. No global state.

export function mulberry32(seed) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  // Exact 32-bit state accessor for deterministic checkpoint/restore.
  Object.defineProperty(next, 'state', {
    get() { return a },
    set(v) { a = v >>> 0 }
  })
  return next
}

// Integer hash to [0,1). Used for frame independent noise in fixed ticks.
export function hash01(a, b = 0, c = 0) {
  let h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B)
  h = Math.imul(h ^ (b | 0) ^ (h >>> 13), 0xC2B2AE35)
  // The last lane selects radius or phase for the same Fourier bin.
  // One multiply leaves neighbouring lanes correlated, focusing otherwise
  // random waves at the world origin. Avalanche before taking a fraction.
  h = Math.imul(h ^ (c | 0) ^ (h >>> 16), 0x7FEB352D)
  h = Math.imul(h ^ (h >>> 15), 0x846CA68B)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

export const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
