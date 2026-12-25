export function random(seed) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let x = Math.imul(a ^ (a >>> 15), 1 | a)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
export const turn = 2 * Math.PI
export const sat = v => Math.max(0, Math.min(1, v))
export const mix = (a, b, t) => a + t * (b - a)
export function smooth(a, b, t) {
  const x = sat((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const table = Float32Array.from({ length: 65536 }, random(288))
export function noise(x, y, mask = 255) {
  const u = Math.floor(x), v = Math.floor(y)
  const l = u & mask, r = (u + 1) & mask
  const i = (v & mask) * 256, j = ((v + 1) & mask) * 256
  const a = x - u, b = y - v
  const f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b)
  return mix(mix(table[i + l], table[i + r], f), mix(table[j + l], table[j + r], f), g)
}
export function ridge(x, y) {
  return 0.53 * noise(x, y) + 0.26 * noise(2 * x, 2 * y) +
    0.139 * noise(x * 4, y * 4) + 0.071 * noise(x * 8, y * 8)
}
