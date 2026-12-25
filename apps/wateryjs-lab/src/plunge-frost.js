// Where and when a fall turns solid. Every spot of the sheet, the reach above
// it and the pool owns one threshold: it is ice as soon as `freeze` exceeds
// it. Liquid and solid read the same numbers, so neither leaves a gap. The
// ends and thin places go first, then the lip and downwards. A few strands
// keep running between the columns. On the pool the lid comes from the banks
// and from the frozen foot, the open water in front of the fall goes last.
const sat = x => Math.max(0, Math.min(1, x))
const ramp = (a, b, x) => { const u = sat((x - a) / (b - a)); return u * u * (3 - 2 * u) }
const mix = (a, b, u) => a + (b - a) * u
const bell = x => Math.exp(-x * x)
const g = 9.81, strands = 7

export function frostField(spill, bed, center = () => spill.centre) {
  const { width, centre, level, stage, noise } = spill
  // The mean streamline of a station: the launch of release() without its gusts.
  const full = spill.analyticFlow === 'cycle' ? stage : spill.head(0)
  function launch(x, out = {}) {
    const l = spill.lipAt(x), sill = Math.max(l.crest, level)
    const room = full - sill, d = .71 * Math.max(0, room), u = Math.sqrt(g * d) * 1.28
    out.x = x; out.z = l.z; out.crest = l.crest; out.room = room; out.start = sill + d
    out.vx = l.lateral * ramp(0, .085, d); out.vy = -.145 - .122 * u; out.vz = Math.max(.48, u * (1 + l.ledge))
    out.duration = (out.vy + Math.sqrt(out.vy * out.vy + 2 * g * Math.max(0, out.start - level))) / g
    return out
  }
  const runs = Array.from({ length: strands }, (_, n) => ({
    at: centre + width * ((n + .5 + .42 * noise(17.3 * n + 3, 2)) / strands - .5),
    half: .1 + .05 * noise(9.1 * n, 7), power: .27 + .08 * noise(5.7 * n, 13), n
  }))
  function strand(x, f) {
    let s = 0
    for (const r of runs) s = Math.max(s, r.power * bell((x - r.at - .09 * noise(3.1 * r.n + 1, 1.7 * f)) / r.half))
    return s
  }
  const work = {}
  /** Threshold on the free sheet at lip coordinate x, f = 0 at the lip to 1 at the pool. */
  function fall(x, f, room = launch(x, work).room) {
    const end = .5 * width - Math.abs(x - centre), thin = 1 - ramp(.02, .26, room)
    const t = .06 + .33 * ramp(0, 1.3, end) * (1 - .55 * thin) + .19 * f + .07 * noise(3.1 * x, 2.3 * f + 50) +
      .035 * noise(9.3 * x, 3.1 * f + 20) + strand(x, f)
    return Math.max(.03, Math.min(.82, t))
  }
  /** Threshold on the reach above, d metres upstream of the lip. */
  function reach(x, z, d, room) {
    const end = .5 * width - Math.abs(x - centre)
    const t = .12 + .46 * ramp(.05, 1.5, end) + .07 * noise(1.7 * x, 1.7 * z) + .04 * noise(5 * x, 5 * z)
    return Math.max(.03, Math.min(.84, mix(fall(x, 0, room), t, ramp(0, .8, d))))
  }
  // Landing line and foot thresholds, tabulated across the fall.
  const cells = 256, line = new Float64Array(2 * cells + 2)
  for (let i = 0; i <= cells; i++) {
    const x = centre + width * (i / cells - .5), l = launch(x)
    line[2 * i] = l.z + l.vz * l.duration; line[2 * i + 1] = fall(x, 1, l.room)
  }
  function landing(x, out) {
    const u = sat((x - centre) / width + .5) * cells, i = Math.min(cells - 1, Math.floor(u)), f = u - i
    out.z = mix(line[2 * i], line[2 * i + 2], f); out.hold = mix(line[2 * i + 1], line[2 * i + 3], f)
    out.beyond = Math.max(0, Math.abs(x - centre) - .5 * width)
    return out
  }
  const hit = {}
  /** Threshold on the pool. */
  function pool(x, z) {
    landing(x, hit)
    const d = z - hit.z, deep = .4 * ramp(.0, .2, level - bed(x, z)) + .6 * ramp(1.95, .35, Math.abs(x - center(z))), near = Math.hypot(Math.max(0, Math.abs(d - .3) - .3), hit.beyond)
    const lid = .08 + .46 * deep + .36 * Math.exp(-2.1 * near * near) * ramp(.0, .2, level - bed(x, z)) + .06 * noise(1.9 * x, 1.9 * z) + .035 * noise(6 * x, 6 * z)
    const foot = hit.hold + .02 + .75 * ramp(.0, .75, Math.hypot(d < 0 ? .7 * d : Math.max(0, d - .04), hit.beyond))
    return Math.max(.04, Math.min(.94, lid, foot))
  }
  return { launch, fall, reach, pool, landing, full }
}
/** Share of the liquid left where the threshold is `hold`. */
export const running = (hold, freeze) => ramp(-.035, .05, hold - freeze)
