// The water a bow shoulders aside. It piles up at the stem, parts, and runs
// aft along both sides as one crest that stands further off the plating with
// every metre. How high it is follows the plunge of the hull: the size at the
// stem now is the size further aft a moment later, so every surge peels aft
// and between two swells only the low ridge of the steady way is left. This is the sea itself:
// height, foam and air are laid over the contact field, so the ocean pass
// displaces, lights and breaks them like any other water and nothing can float
// on top. Steps with the ship simulation, so the picture at a time t only
// depends on the ticks before it.
import { hash01 } from './random.js'

const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
// Smooth value noise, 0..1, from a fixed table. It is read per cell.
const N = 64, table = Float32Array.from({ length: N * N }, (_, i) => hash01(i % N, i / N | 0, 5))
function noise(x, y, seed) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const i0 = i + seed * 7 & N - 1, i1 = i0 + 1 & N - 1, j0 = (j + seed * 13 & N - 1) * N, j1 = (j + 1 + seed * 13 & N - 1) * N
  return mix(mix(table[j0 + i0], table[j0 + i1], u), mix(table[j1 + i0], table[j1 + i1], u), v)
}

const STEP = 1 / 60, KEEP = 360      // ticks of drive kept for the water aft
const EVENTS = 4, KNOTS = 9          // slams in flight, launch points of each
const FACTS = 7                      // x, y, z, way out x and z, how much water, when
const SPAN = 27, WIDE = 9            // reach along the hull and off the plating, m
const CELL = .25, AHEAD = 6, ACROSS = 16
const STILL = .34                    // steady ridge, part of the highest crest
const RUN = 5.4                      // speed of a surge along the hull, m/s

// Distance to the waterline, the station abreast and the way there from the
// stem, over a body-frame grid. A bluff stem needs the true distance: measured
// sideways only, the crest would tear open right where the water parts.
function shape(plan) {
  const line = []
  let way = 0
  for (let k = 0; k <= 160; k++) {
    const s = SPAN * (k / 160) ** 2, z = plan.halfBreadth(Math.max(-plan.half, plan.half - s)), q = line[k - 1]
    if (q) way += Math.hypot(s - q.s, z - q.z)
    line.push({ s, z, way })
  }
  const nx = Math.round((SPAN + AHEAD) / CELL) + 1, nz = Math.round(ACROSS / CELL) + 1, data = new Float32Array(nx * nz * 3)
  for (let j = 0, o = 0; j < nz; j++) for (let i = 0; i < nx; i++, o += 3) {
    const s = i * CELL - AHEAD, z = j * CELL
    let best = Infinity, at = line[0]
    for (const p of line) { const d = (p.s - s) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; at = p } }
    const inside = s > 0 && z < plan.halfBreadth(Math.max(-plan.half, plan.half - s))
    data[o] = Math.sqrt(best) * (inside ? -1 : 1); data[o + 1] = at.s; data[o + 2] = at.way
  }
  return { line, read(s, z, out) {
    const u = clamp((s + AHEAD) / CELL, 0, nx - 1.001), v = clamp(z / CELL, 0, nz - 1.001), i = Math.floor(u), j = Math.floor(v)
    const a = u - i, b = v - j, o = (j * nx + i) * 3, r = nx * 3
    for (let k = 0; k < 3; k++) out[k] = mix(mix(data[o + k], data[o + 3 + k], a), mix(data[o + r + k], data[o + r + 3 + k], a), b)
    return out
  } }
}

/** Launch speed (m/s) of a slam's fan at 0..1 from stem to shoulder: three
 * lobes of unequal length that overlap and run out at both ends. */
export function fanSpeed(e, at) {
  const key = Math.round(e.seed * 1e6), long = Math.floor(hash01(key, 1, 41) * 3)
  let lobe = 0
  for (let f = 0; f < 3; f++) {
    const size = f === long ? 1 : .58 + .3 * hash01(key, f, 42), x = (at - (.2 + .26 * f + .12 * (hash01(key, f, 43) - .5))) / (.17 + .05 * hash01(key, f, 44))
    lobe = Math.max(lobe, size * Math.exp(-x * x * .8))
  }
  return (5.6 + 7.2 * Math.sqrt(e.strength)) * lobe
}

/**
 * `sim` is a createShipSimulation result. Call `update(seconds, ahead)` for a
 * frame before `ocean.uploadField()`. Scenes that restore a simulation
 * checkpoint take one here too. `height` is the highest crest, `reach` how far
 * off the plating it runs by the shoulder, `wash` the foam a steady passage
 * leaves along the forward part of the hull. `events` holds the last slams,
 * for createBowSplash.
 */
export function createBowWave({ sim, height = 1.9, reach = 4.4, wash = .95 }) {
  if (!sim?.contact?.data || !sim.field?.overlay || !(height > 0) || !(reach > 0) || !(wash >= 0)) throw new TypeError('Expected a ship simulation')
  const { form, ring, hull, contact, field } = sim, { plan } = form, c = contact.data
  const sides = [-1, 1].map(s => ring.map((p, i) => i).filter(i => ring[i].side === s).sort((a, b) => ring[b].x - ring[a].x))
  const fore = sides.map(list => list.filter(i => ring[i].x > plan.half * .55))
  const events = Array.from({ length: EVENTS }, () => ({ side: 0, start: -Infinity, strength: 0, seed: 0, count: 0, line: new Float32Array(KNOTS * FACTS) }))
  const drive = [new Float32Array(KEEP), new Float32Array(KEEP)]
  const state = { cursor: 0, last: [-Infinity, -Infinity], under: [0, 0], now: [0, 0], force: [0, 0], due: [0, 0] }
  const over = field.overlay(), map = shape(plan)

  // Immersion of the waterline at body station x, between the contact points.
  function immersion(q, x) {
    const list = sides[q]
    let k = 1
    while (k < list.length - 1 && ring[list[k]].x > x) k++
    const a = list[k - 1], b = list[k]
    return mix(c.immersion[a], c.immersion[b], clamp((ring[a].x - x) / (ring[a].x - ring[b].x), 0, 1))
  }
  const slot = k => (k % KEEP + KEEP) % KEEP
  // Size of the surge that has come `way` metres from the stem by time t.
  function surge(q, way, t) {
    const k = (t - way / RUN) / STEP, i = Math.floor(k)
    return mix(drive[q][slot(i)], drive[q][slot(i + 1)], k - i)
  }
  // Height of the crest along the way: it rises behind the stem and is spent
  // amidships. A slow unevenness runs with the surge.
  const along = way => (.78 + .22 * ss(0, 4.5, way)) * (1 - ss(9, 23, way))
  const rough = (q, way, t) => .8 + .4 * noise((way - RUN * t) * .33, 3, q * 5)
  // Launch points run from beside the stem to the shoulder.
  const reachOf = (e, k) => 1.8 + (3 + 3.6 * e.strength) * k / (KNOTS - 1)
  // Squeezed out while the crest comes up, a little later further aft.
  const leaves = (e, k) => .2 + .88 * reachOf(e, k) / RUN
  // Under way the forward third always shoulders water aside, slam or not.
  const pace = Math.min(1, Math.hypot(...sim.flow) / 2.6), steady = way => pace * ss(-.5, 2.5, way) * (1 - ss(8, 15, way))
  const pile = (size, way) => Math.hypot(size * along(way), STILL * steady(way))
  const stand = way => .55 + reach * way / 16

  const pw = [0, 0, 0]
  function tick(event) {
    if (event === 'reset') {
      for (const e of events) { e.start = -Infinity; e.strength = e.count = 0 }
      for (const d of drive) d.fill(0)
      state.cursor = 0; state.last.fill(-Infinity); state.under.fill(0); state.now.fill(0); state.force.fill(0); state.due.fill(0)
      return
    }
    const t = sim.time, cy = Math.cos(hull.state.yaw), sy = Math.sin(hull.state.yaw)
    for (let q = 0; q < 2; q++) {
      const side = q ? 1 : -1
      let hit = 0, rise = 0, under = 0
      for (const i of fore[q]) {
        if (c.immersion[i] > form.keel(ring[i].x) + .25) hit = Math.max(hit, c.impact[i])
        rise += c.rise[i] / fore[q].length; under += c.immersion[i] / fore[q].length
      }
      // Grows with the plunge, sinks slowly once the bow lifts out.
      // A slam carries the crest up at once, so that its water has a root.
      const struck = t - state.last[q] < .35 ? .3 + .75 * state.force[q] : 0
      const goal = Math.max(struck, ss(-1, .1, under) * clamp(.07 + (hit - .5) * .56, .07, 1.1) * (1 - .75 * ss(0, -1, rise)))
      state.now[q] += (goal - state.now[q]) * STEP / (goal > state.now[q] ? .16 : .45)
      // The tick after this one is read by frames drawn between the two.
      drive[q][slot(sim.tick)] = drive[q][slot(sim.tick + 1)] = state.now[q]

      // A slam: the shoulder goes under fast. Once per swell, else silence.
      if (under > -.35 && state.under[q] <= -.35 && rise > .3 && hit > 1.15 && t - state.last[q] > 2.6) {
        const strength = Math.max(.2, 1 - Math.exp((1.1 - hit) * .95))
        Object.assign(events[state.cursor], { side: q, start: t, strength, seed: hash01(sim.tick, q, 91), count: 0 })
        state.last[q] = t; state.force[q] = strength
        state.due[q] = state.cursor + 1; state.cursor = (state.cursor + 1) % EVENTS
      }
      // The fan leaves the crest as that comes up along the hull: every launch
      // point is taken where and when the water has got there.
      if (state.due[q]) {
        const e = events[state.due[q] - 1], k = e.count, way = reachOf(e, k), p = map.line.find(p => p.way >= way), x = plan.half - p.s
        if (t >= e.start + leaves(e, k)) {
          // The crest is still rising here: launch from where the slam takes it,
          // or a strong pile would swallow its own fan.
          const i = sides[q].reduce((a, b) => Math.abs(ring[b].x - x) < Math.abs(ring[a].x - x) ? b : a), size = pile(Math.max(surge(q, way, t), .2 + .75 * e.strength), way)
          hull.point(x, immersion(q, x) + height * size * rough(q, way, t), side * (p.z + stand(way)), pw)
          e.line.set([pw[0], pw[1], pw[2], c.nx[i], c.nz[i], ss(.25, .6, size) * ss(form.keel(x), form.keel(x) + .8, immersion(q, x)), t], k * FACTS)
          if (++e.count === KNOTS) state.due[q] = 0
        }
      }
      // Where the fan comes down again the sea keeps a little torn foam.
      for (const e of events) if (e.side === q && e.count > 1) for (let k = 0; k < e.count; k++) {
        const o = k * FACTS, at = k / (KNOTS - 1), age = t - e.line[o + 6], throwOf = fanSpeed(e, at)
        if (age < .95 || age >= .95 + STEP * 6 || e.line[o + 5] < .2) continue
        const out = throwOf * (.45 + .35 * hash01(k, sim.tick, 23)), froth = .075 * e.strength * e.line[o + 5] * ss(2, 7, throwOf)
        field.splat(e.line[o] + e.line[o + 3] * out + sim.flow[0] * .9, e.line[o + 2] + e.line[o + 4] * out + sim.flow[1] * .9, 0, froth, froth * .8)
      }
      state.under[q] = under
      // The breaking crest leaves foam that the passing water then carries.
      for (const way of [2.5, 5, 7.5, 10]) {
        const size = surge(q, way, t) * along(way)
        if (size < .3) continue
        const torn = ss(.35, .6, noise((way - RUN * t) * .6, 1, 9 + q)), p = map.line.find(p => p.way >= way)
        hull.point(plan.half - p.s, 0, side * (p.z + stand(way) + .5), pw)
        field.splat(pw[0], pw[2], 0, .012 * size * torn, .02 * size * torn, side * sy * .8, side * cy * .8)
      }
    }
  }
  const off = sim.onTick(tick)

  // Immersion along both sides, every metre from the stem, read once a frame.
  const wetness = new Float32Array((SPAN + 1) * 2), near = [0, 0, 0]
  function update(t, ahead = 0, drift = ahead) {
    for (let q = 0; q < 2; q++) for (let i = 0; i <= SPAN; i++) {
      const x = plan.half - i
      wetness[q * (SPAN + 1) + i] = ss(form.keel(x) - .1, form.keel(x) + .7, immersion(q, x)) * (1 - ss(20, SPAN, i))
    }
    const { lift, foam, air } = over, { columns, rows, cell } = field
    over.clear()
    const rect = field.rect(), ox = rect[0] + sim.flow[0] * drift + .5 * cell, oz = rect[1] + sim.flow[1] * drift + .5 * cell
    const o = hull.point(0, 0, 0, pw), cy = Math.cos(hull.state.yaw), sy = Math.sin(hull.state.yaw)
    const mid = plan.half - (SPAN - AHEAD) / 2, cx = o[0] + cy * mid, cz = o[2] - sy * mid, lx = (SPAN + AHEAD) / 2, lz = plan.beam / 2 + WIDE
    const bx = Math.abs(cy) * lx + Math.abs(sy) * lz, bz = Math.abs(sy) * lx + Math.abs(cy) * lz
    const i0 = Math.max(0, Math.floor((cx - bx - ox) / cell)), i1 = Math.min(columns - 1, Math.ceil((cx + bx - ox) / cell))
    const j0 = Math.max(0, Math.floor((cz - bz - oz) / cell)), j1 = Math.min(rows - 1, Math.ceil((cz + bz - oz) / cell))
    let top = 0
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = ox + i * cell - o[0], dz = oz + j * cell - o[2]
      const x = cy * dx - sy * dz, z = sy * dx + cy * dz, s = plan.half - x, q = z > 0 ? 1 : 0
      if (s < -AHEAD || s > SPAN) continue
      map.read(s, Math.abs(z), near)
      // Just under the plating the sea keeps the height it has beside it.
      if (near[0] < -1.4 || near[0] > WIDE) continue
      const d = Math.max(0, near[0]), abreast = clamp(near[1], 0, SPAN - .001), way = near[2]
      const wi = Math.floor(abreast), wet = mix(wetness[q * (SPAN + 1) + wi], wetness[q * (SPAN + 1) + wi + 1], abreast - wi)
      if (wet <= 0) continue
      const k = j * columns + i, ship = way - RUN * t
      // Both sides meet at the stem: share one size there.
      const join = .5 * (1 - ss(0, 2.2, Math.abs(z)))
      let size = surge(q, way, t)
      if (join) size = mix(size, surge(1 - q, way, t), join)
      const full = height * pile(size, way) * wet, calm = steady(way) * wet
      if (full > .03 && d < stand(way) + 5) {
        const body = full * (join ? mix(rough(q, way, t), rough(1 - q, way, t), join) : rough(q, way, t))
        // Uneven tongues push the steep front out and hold it back.
        const e = d - stand(way) * (.75 + .25 * Math.min(1, size)) - 1.1 * (noise(ship * .5, 1, 7 + q) - .5) * ss(0, 3, way)
        // A steep front on a broad foot, and the hollow between crest and hull.
        const front = e > 0 ? .66 * (1 - ss(0, 1.55, e)) + .34 * Math.exp(-e * e / 7) : mix(1, mix(.95, .4, ss(1, 9, way)), ss(0, stand(way) + .4, -e))
        const h = body * front
        lift[k] = h; if (h > top) top = h
        const force = Math.max(ss(.16, .62, body / height), .75 * calm), rip = noise(ship * .8 - e * .55, e * .75 + t * .5, 19 + q)
        const lip = Math.exp(-(((e - .3) / .62) ** 2)) * ss(.34, .56, rip)
        const foot = .5 * Math.exp(-(((e - 2) / .9) ** 2)) * ss(.46, .7, 1 - rip)
        const trail = e < 0 ? .32 * ss(.5, .74, rip) * Math.exp(e / 2.2) : 0
        // Water climbing the steep face is new: older foam on it thins out, so
        // the face stays dark below the bright lip.
        const face = ss(.7, 1.3, e) * (1 - ss(2.6, 4, e)) + .5 * ss(-.6, -1.6, e) * ss(stand(way) + 1, 1, -e)
        foam[k] = force * (1.15 * lip + foot + trail) - .75 * Math.min(1, 1.3 * force) * face * field.foam[k]
        air[k] = force * .62 * (e > 0 ? 1 - ss(.6, 2.6, e) : Math.exp(e / 1.6))
      }
      if (wash) {
        // Steady passage: a low, torn band that widens aft and ends amidships.
        const aft = Math.max(0, s), lane = (d - .5 - .11 * aft) / (.8 + .045 * aft)
        if (Math.abs(lane) < 2.2) {
          const flow = s - 2.6 * t, rip = noise(flow * .42 + q * 31, d * .8, 5)
          foam[k] += wash * wet * Math.exp(-lane * lane) * ss(0, 2.5, s) * (1 - ss(15, 23, s)) * ss(.36, .66, rip)
        }
      }
    }
    field.touch()
    return top
  }
  function checkpoint() {
    const saved = events.map(e => ({ ...e, line: e.line.slice() })), past = drive.map(d => d.slice())
    const { cursor } = state, last = [...state.last], under = [...state.under], now = [...state.now], force = [...state.force], due = [...state.due]
    return () => {
      events.forEach((e, i) => { const { line, ...rest } = saved[i]; Object.assign(e, rest); e.line.set(line) })
      drive.forEach((d, i) => d.set(past[i]))
      Object.assign(state, { cursor, last: [...last], under: [...under], now: [...now], force: [...force], due: [...due] })
    }
  }
  function dispose() { off(); over.clear(); field.touch() }
  return { events, update, checkpoint, dispose }
}
