// Demo route: down the gently curving channel, out into the lake and then
// around an endless wide left-hand loop (no reset in the visible cycle).
import { channelX } from './terrain.js'

export function createRoute({ start = [0.8, 22], loop = { x: -30, z: -98, r: 37 } } = {}) {
  const lead = []
  for (let z = start[1]; z >= -32; z -= 0.5) lead.push([channelX(z), z])
  const east = [loop.x + loop.r, loop.z]
  const last = lead[lead.length - 1]
  const span = Math.hypot(east[0] - last[0], east[1] - last[1])
  // Blend into the loop tangent (heading −z at the east point).
  for (let d = 0.5; d < span; d += 0.5) {
    const f = d / span, e = f * f * (3 - 2 * f)
    lead.push([last[0] + (east[0] - last[0]) * e, last[1] + (east[1] - last[1]) * f])
  }
  const cum = [0]
  for (let i = 1; i < lead.length; i++) cum.push(cum[i - 1] + Math.hypot(lead[i][0] - lead[i - 1][0], lead[i][1] - lead[i - 1][1]))
  const leadLength = cum[cum.length - 1], loopLength = 2 * Math.PI * loop.r
  function at(d, out = {}) {
    if (d <= leadLength) {
      let lo = 0, hi = cum.length - 1
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m }
      const f = Math.max(0, (d - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]))
      out.x = lead[lo][0] + (lead[hi][0] - lead[lo][0]) * f
      out.z = lead[lo][1] + (lead[hi][1] - lead[lo][1]) * f
      return out
    }
    const a = -(d - leadLength) / loop.r
    out.x = loop.x + loop.r * Math.cos(a)
    out.z = loop.z + loop.r * Math.sin(a)
    return out
  }
  const p = {}
  /** Arc length of the nearest point, searched ahead of a progress hint. */
  function nearest(x, z, hint = 0, back = 4, ahead = 30) {
    let best = hint, bd = Infinity
    for (let d = Math.max(0, hint - back); d <= hint + ahead; d += 0.25) {
      at(d, p)
      const e = (p.x - x) ** 2 + (p.z - z) ** 2
      if (e < bd) { bd = e; best = d }
    }
    return best
  }
  function nearestAll(x, z) { return nearest(x, z, 0, 0, leadLength + loopLength) }
  return { at, nearest, nearestAll, leadLength, loopLength, loop }
}
