import { createShoreMemory, swashReach } from '../src/index.js'
import { barHollows } from './creek.js'
import { smooth } from './seed.js'

// Bank study for the creek (W02). A gravel bar with two hollows runs dry
// as the level falls 12 cm, the stream stops and starts again, and the
// level returns. The hollows keep water above the stream, the exposed
// film dries cell by cell and the vortex schedule runs on a 60 s window,
// so a long watch does not repeat the same spiral. Every input is a pure
// function of time; a rewind replays fixed 1/60 s ticks from the start.
export const bankCycle = 20
export const bankHigh = 0.06, bankLow = -0.06
const rate = 60

/** Water level in metres at study time t (20 s cycle). */
export function bankLevel(t) {
  const u = ((t % bankCycle) + bankCycle) % bankCycle
  const fall = smooth(1, 5, u), rise = smooth(9, 13, u)
  return bankHigh + (bankLow - bankHigh) * (fall - rise)
}
/** Stream gate 0–1: off between 6.4 and 8.6 s of each cycle. */
export function bankStream(t) {
  const u = ((t % bankCycle) + bankCycle) % bankCycle
  return 1 - smooth(5.6, 6.4, u) + smooth(8.6, 9.4, u)
}

// Two framings from above the channel: the bar with both hollows and the
// cut bank behind (near), and a wider view along the bend (far).
// [eye xyz, target xyz]
const shots = {
  near: [0.75, 0.62, 1.05, 1.6, -0.05, 0.0],
  far: [-0.6, 1.3, 2.1, 1.4, -0.05, -0.3]
}

export function bankStudy(scene, water, { site } = {}) {
  if (!site?.bed || !site.center) throw new Error('Bank study needs the creek bed')
  const settings = site.settings
  const swash = swashReach(settings.wind, settings.runup) + .008
  // One tile over the bar, edge on the channel side below the lowest level.
  const memory = createShoreMemory({ minX: 0.5, maxX: 2.62, minZ: -1.1, maxZ: 1.1, cell: 0.02,
    ground: site.bed, low: bankLow, high: bankHigh, swash, drying: 3, seep: 0.0006, seed: site.seed })
  water.set({ memory, wakePeriod: 60, level: bankLevel(0), stream: 1 })
  const hollows = barHollows.map(p => ({ x: site.center(p.z) + p.s, z: p.z }))
  const flow = {}
  let tick
  function apply(t) {
    water.set({ level: bankLevel(t), stream: bankStream(t) })
  }
  function reset() {
    water.clear()
    memory.reset()
    tick = -1
  }
  // Wetted discharge through the bar section, m³/s: depth from the real
  // bed and the current level, velocity from the gated current.
  function discharge(t) {
    const z = 0.36, level = bankLevel(t)
    let q = 0, wet = 0
    for (let x = -2.6; x <= 2.8; x += 0.02) {
      const depth = level - site.bed(x, z)
      if (depth <= 0) continue
      water.sample(x, z, flow, t)
      q += depth * flow.z * 0.02
      wet += depth * 0.02
    }
    return { q: Math.abs(q), area: wet }
  }
  return {
    memory, hollows,
    shot(view) { return shots[view] ?? null },
    update(seconds) {
      const t = Math.max(0, seconds)
      const now = Math.floor(t * rate + 1e-6)
      if (tick === undefined || now < tick) reset()
      // Replay every missing tick so the history never depends on frame rate.
      for (let k = tick + 1; k < now; k++) {
        apply(k / rate)
        water.advance(k / rate)
      }
      apply(t)
      memory.advance(t, bankLevel)
      tick = now
      return t
    },
    proof() {
      const s = memory.summary(), t = memory.time, d = discharge(t)
      return { study: 'bank', value: +s.volume.toFixed(4), unit: 'L retained in bank hollows above the stream',
        level: +s.level.toFixed(4), reach: +s.reach.toFixed(4), stream: +bankStream(t).toFixed(3),
        wetArea: +s.wetArea.toFixed(4), filmArea: +s.filmArea.toFixed(4), coverArea: +s.coverArea.toFixed(4),
        hollows: s.hollows, discharge: +(d.q * 1000).toFixed(3), wettedSection: +d.area.toFixed(4),
        stage: water.stats.shore.stage, uploads: water.stats.shore.uploads, wakePeriod: water.stats.shore.wakePeriod,
        pools: memory.hollows.slice(0, s.hollows).map(h => ({ x: +h.cx.toFixed(3), z: +h.cz.toFixed(3),
          surface: +h.surface.toFixed(4), depth: +h.depth.toFixed(4), litres: +(h.volume * 1000).toFixed(3) })) }
    },
    dispose() {
      water.set({ memory: null, stream: 1, wakePeriod: 20, level: 0 })
      water.clear()
    }
  }
}
