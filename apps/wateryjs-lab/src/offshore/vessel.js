// Reusable renderer-free ship simulation in a moving sea frame.
// Fixed 60 Hz ticks from a spin-up start: hull motion on buoyancy columns,
// waterline contact, the local contact field (pile-up, reflection, foam and
// entrained air), ballistic spray sheets and bow-region impact history.
// Rewinding restarts from the spin-up so any time is reached by identical ticks.
import { createSea } from './sea.js'
import { createHullDynamics, createHullContact } from './hull.js'
import { createContactField } from './contact-field.js'
import { createSpray } from './spray.js'
import { hash01 } from './random.js'

export const TICK = 1 / 60

const DEFAULT_WIND_LEN = Math.hypot(0.6, 1)
const DEFAULT_WIND_DIR = [0.6 / DEFAULT_WIND_LEN, -1 / DEFAULT_WIND_LEN]
const DEFAULT_FIELD = {
  minX: -34, minZ: -30, width: 110, depth: 60, cell: 0.5,
  speed: 5.2, foamLife: 10, airLife: 3.45, diffusion: 0.071
}
const REGIONS = [
  { side: -1, lo: 0.45, hi: 1.01 }, { side: 1, lo: 0.45, hi: 1.01 },
  { side: -1, lo: 0.05, hi: 0.45 }, { side: 1, lo: 0.05, hi: 0.45 }
]

const cleanZero = v => (Math.abs(v) < 1e-15 ? 0 : v)

function validateForm(form) {
  if (!form || typeof form !== 'object') throw new TypeError('Expected ship form')
  const plan = form.plan
  if (!plan || typeof plan.halfBreadth !== 'function' || typeof plan.ring !== 'function' ||
      !Number.isFinite(plan.half) || plan.half <= 0) {
    throw new TypeError('Expected form.plan with half, halfBreadth and ring')
  }
  for (const name of ['keel', 'deck', 'sheer', 'flare', 'rake', 'breadth']) {
    if (typeof form[name] !== 'function') throw new TypeError(`Expected form.${name} function`)
  }
}

function resolveWindDir(dir) {
  if (dir === undefined) return [DEFAULT_WIND_DIR[0], DEFAULT_WIND_DIR[1]]
  if (!dir || dir.length < 2 || !Number.isFinite(dir[0]) || !Number.isFinite(dir[1])) {
    throw new RangeError('Invalid wind direction')
  }
  const len = Math.hypot(dir[0], dir[1])
  if (!(len > 0)) throw new RangeError('Invalid wind direction')
  return [dir[0] / len, dir[1] / len]
}

/**
 * Create a deterministic, renderer-free ship simulation.
 * Body frame: +X bow, +Y up, +Z starboard. World frame: Y up, metres, seconds.
 * `sheets` scales the spray thrown along the waterline (0 leaves it to
 * createBowWave), `aftFoam` the foam made away from the bow.
 */
export function createShipSimulation({
  form,
  seed = 6138,
  scale = 1,
  speed = 2.6,
  wind = 12.5,
  heading = Math.PI,
  sea,
  spin = 6,
  maxSteps = 36000,
  windDir: windDirInput,
  ringCount = 108,
  sprayBudget = 720,
  history = 210,
  sheets = 1,
  aftFoam = 1,
  field: fieldOptions,
  hull: hullOptions
} = {}) {
  validateForm(form)
  if (!Number.isSafeInteger(seed)) throw new RangeError('Invalid seed')
  if (!Number.isFinite(scale) || scale < 0 || scale > 2) throw new RangeError('Invalid sea scale')
  if (!Number.isFinite(speed) || speed < 0) throw new RangeError('Invalid ship speed')
  if (!Number.isFinite(wind) || wind < 0) throw new RangeError('Invalid wind speed')
  if (!Number.isFinite(heading)) throw new RangeError('Invalid heading')
  if (!Number.isFinite(spin) || spin < 0) throw new RangeError('Invalid spin-up duration')
  if (!Number.isSafeInteger(maxSteps) || maxSteps < 1 || !Number.isSafeInteger(Math.round(spin / TICK))) throw new RangeError('Invalid maxSteps')
  if (!Number.isInteger(ringCount) || ringCount < 8 || ringCount > 4096) throw new RangeError('Invalid ringCount')
  if (!Number.isFinite(sheets) || sheets < 0 || !Number.isFinite(aftFoam) || aftFoam < 0) throw new RangeError('Invalid sheets or aftFoam')
  if (!Number.isInteger(history) || history < 1 || history > 36000) throw new RangeError('Invalid history length')

  const windDir = resolveWindDir(windDirInput)

  // Frame-relative current: water passes opposite the ship's forward heading.
  // Body +X maps to world [cos(heading), -sin(heading)] under Ry(heading).
  let seaState, flow
  if (sea !== undefined) {
    if (!sea || typeof sea.sample !== 'function' || typeof sea.displace !== 'function' ||
        typeof sea.attenuation !== 'function' || !sea.flow || sea.flow.length < 2 ||
        !Number.isFinite(sea.flow[0]) || !Number.isFinite(sea.flow[1])) {
      throw new TypeError('Invalid sea instance')
    }
    seaState = sea
    flow = [sea.flow[0], sea.flow[1]]
  } else {
    flow = [cleanZero(-speed * Math.cos(heading)), cleanZero(speed * Math.sin(heading))]
    seaState = createSea({ seed, flow, scale })
  }

  // Apparent wind in the ship frame: true wind plus the passing water current.
  const airflow = [windDir[0] * wind + flow[0], windDir[1] * wind + flow[1]]
  const flowSpeed = Math.max(0, -Math.cos(heading) * flow[0] + Math.sin(heading) * flow[1])
  // Scale astern thruster wash with forward speed; zero when the ship is stopped.
  const wash = flowSpeed > 0 ? Math.min(1, flowSpeed / 2.6) : 0

  const plan = form.plan
  const hull = createHullDynamics({
    ...hullOptions, sea: seaState, plan, keel: form.keel, deck: form.deck, heading
  })
  const ring = plan.ring(ringCount)
  const contact = createHullContact({ sea: seaState, hull, ring, flare: form.flare })
  const field = createContactField({ ...DEFAULT_FIELD, ...fieldOptions, flow })
  const spray = createSpray({ budget: sprayBudget, seed: (seed ^ 0x9e37) >>> 0, wind: airflow })

  const regionCount = REGIONS.length
  const memory = {
    tick: new Int32Array(history).fill(-2147483648),
    impact: new Float32Array(history * regionCount),
    pos: new Float32Array(history * regionCount * 3)
  }
  const accumulator = new Float64Array(ring.length)
  const wetLine = new Float32Array(ring.length)
  const wetFloor = -(Number.isFinite(form.draft) ? form.draft : hull.draft)

  // Pre-allocated scratch buffers so ticks perform no heap allocations.
  const pw = [0, 0, 0], pv = [0, 0, 0], carry = [0, 0]
  const body = { c: 1, s: 0, x: 0, z: 0 }
  const emitArgs = {
    x: 0, y: 0, z: 0, nx: 0, nz: 0, width: 0,
    speed: 0, count: 0, spread: 0.55, mist: 0, carry, scale: 1
  }

  const startTick = Math.round(-spin / TICK)
  let time = startTick * TICK, tickIndex = startTick
  const listeners = new Set()

  // Spray is already in world space. Invert the horizontal displacement
  // before testing its return to the sea, just as at a hull contact.
  const landing = {}, heave = {iterations:3, channels:'heave'}
  const surfaceY = (x, z) => seaState.sample(x, z, time, landing, heave).y

  function notify(event) {
    for (const fn of listeners) fn(event)
  }
  function onTick(fn) {
    if (typeof fn !== 'function') throw new TypeError('Expected listener function')
    listeners.add(fn)
    return () => listeners.delete(fn)
  }

  function insideHull(x, z) {
    const dx = x - body.x, dz = z - body.z
    const bx = body.c * dx - body.s * dz, bz = body.s * dx + body.c * dz
    return Math.abs(bx) <= plan.half && Math.abs(bz) < plan.halfBreadth(bx)
  }

  function markHull() {
    const o = hull.point(0, 0, 0, pw)
    body.c = Math.cos(hull.state.yaw); body.s = Math.sin(hull.state.yaw)
    body.x = o[0]; body.z = o[2]
    const radius = plan.half + 1
    field.setSolid(insideHull, body.x - radius, body.z - radius, body.x + radius, body.z + radius)
  }

  function reset() {
    hull.reset(startTick * TICK)
    field.reset()
    spray.reset()
    memory.tick.fill(-2147483648)
    accumulator.fill(0)
    wetLine.fill(wetFloor)
    time = startTick * TICK
    tickIndex = startTick
    contact.evaluate(time)
    notify('reset')
  }

  function tick() {
    // Keep the pressure probes on the same phase as the preceding surface
    // probes. Repeated addition drifts away from the contact tick clock.
    hull.step(TICK, (tickIndex + 1) * TICK)
    tickIndex++
    time = tickIndex * TICK
    const c = contact.evaluate(time)
    const cell2 = field.cell * field.cell
    const cy = cleanZero(Math.cos(hull.state.yaw)), sy = cleanZero(Math.sin(hull.state.yaw))

    // Waterline sources: blocked unsteady inflow feeds wall cells (pile-up and
    // reflection); plunging flare pushes water outward; steady bow wave foams.
    for (let i = 0; i < c.count; i++) {
      const p = ring[i]
      const immersion = Math.max(0, c.immersion[i])
      const flare = form.breadth(p.x, immersion) - plan.halfBreadth(p.x)
      const sheer = Math.max(1e-6, form.sheer(p.x))
      const extent = Math.min(1.35, flare + form.rake(p.x) * immersion / sheer)
      const exit = 0.47 + extent
      const px = c.x[i] + c.nx[i] * exit, pz = c.z[i] + c.nz[i] * exit
      const steady = c.inflow[i] - c.surge[i]
      const flux = c.surge[i] * 1.28 - c.rise[i] * form.flare(p.x) * 0.52
      const imp = c.impact[i]
      // Retain a receding wet trail on newly exposed plating after a strike.
      wetLine[i] = Math.max(wetLine[i] - TICK * 0.244, c.immersion[i] + 0.16 * imp + 0.056 * imp * imp)
      const froth = TICK * (1.5 * Math.max(0, imp - 0.6) ** 2 + 0.32 * Math.max(0, steady) * p.bow + 0.08 * Math.abs(c.rise[i]))
      const bubbles = TICK * (2.0 * Math.max(0, imp - 0.4) + 0.5 * Math.max(0, steady) * p.bow + 0.12 * Math.max(0, c.surge[i]))
      // Resolve the wake jet along the outward normal and release its frothy shoulder.
      const outward = Math.min(3.9, 0.45 + 0.85 * imp + 0.84 * Math.max(0, steady))
      // Resolve longitudinal and lateral velocities in the rotating
      // hull frame. A port turn must not leave the bow jet on world Z.
      const along = (c.nx[i] * cy - c.nz[i] * sy) * outward * 0.32
      const side = c.nx[i] * sy + c.nz[i] * cy
      const across = side * outward + Math.sign(side) * (0.46 + 0.53 * p.bow)
      const vx = cy * along + sy * across, vz = -sy * along + cy * across
      const eddies = TICK * (0.14 + 0.24 * Math.abs(c.rise[i]) + 0.08 * Math.abs(c.surge[i]))
      const quiet = aftFoam + (1 - aftFoam) * p.bow
      const jet = (froth * 2.35 + eddies) * p.ds * 0.74 * quiet
      const air = bubbles * p.ds * 0.74 * quiet
      field.line(px, pz, c.nx[i], c.nz[i], p.ds, flux * p.ds * TICK / cell2, jet * 0.83, air * 1.35, vx, vz)
      const reach = 0.26 + 0.31 * outward
      field.line(px + c.nx[i] * reach, pz + c.nz[i] * reach, c.nx[i], c.nz[i], p.ds, 0, jet * 0.66, air * 0.78, vx, vz)
      // Spray budget per metre of waterline, launched in whole sheets.
      accumulator[i] += sheets * TICK * 16 * Math.max(0, imp - 1.35) ** 1.5 * p.ds
      if (accumulator[i] >= 1) {
        const k = Math.min(6, Math.floor(accumulator[i]))
        accumulator[i] -= k
        hull.velocity(p.x, 0, p.z, pv)
        carry[0] = pv[0] * 0.5; carry[1] = pv[2] * 0.5
        emitArgs.x = px; emitArgs.y = c.level[i] + 0.04; emitArgs.z = pz
        emitArgs.nx = c.nx[i]; emitArgs.nz = c.nz[i]; emitArgs.width = p.ds
        emitArgs.speed = 1.2 + 2.4 * Math.min(imp, 4.5); emitArgs.count = k
        emitArgs.mist = 0.3 + 0.45 * hash01(tickIndex, i, 7)
        emitArgs.scale = 0.80 + 0.38 * p.bow
        spray.emit(emitArgs)
      }
    }

    // Thruster wash astern: active only when the vessel has headway.
    if (wash > 0) {
      const stern = Math.max(0.2, 1 - Math.max(0, hull.state.pitch) * 6) * wash
      for (let j = 0; j < 6; j++) {
        const h1 = hash01(tickIndex, j, 31), h2 = hash01(tickIndex, j, 57)
        const bx = -plan.half - 0.6 - j * 1.25 - h1 * 0.8, bz = (h2 - 0.5) * 5.4
        hull.point(bx, 0, bz, pw)
        const jetLat = bz * 0.63 * wash
        const jetAstern = 0.8 * wash
        const wvx = -cy * jetAstern + sy * jetLat
        const wvz = sy * jetAstern + cy * jetLat
        field.splat(pw[0], pw[2], (h1 - 0.45) * 0.03 * wash, TICK * 2.2 * stern, TICK * 4.1 * stern, wvx, wvz)
      }
    }

    if (tickIndex % 2 === 0) {
      field.advance(2 * TICK, markHull)
    }

    const landings = spray.step(TICK, surfaceY)
    for (let i = 0; i < landings.length; i++) {
      const l = landings[i]
      field.splat(l.x, l.z, 0, 0.25 * l.mass, 0.4 * l.mass)
    }

    const slot = ((tickIndex % history) + history) % history
    memory.tick[slot] = tickIndex
    for (let q = 0; q < regionCount; q++) {
      const g = REGIONS[q]
      let best = -1, bi = -1
      for (let i = 0; i < c.count; i++) {
        const p = ring[i]
        if (p.side !== g.side || p.bow < g.lo || p.bow >= g.hi) continue
        if (c.impact[i] > best) { best = c.impact[i]; bi = i }
      }
      const o = slot * regionCount + q
      memory.impact[o] = best
      if (bi >= 0) {
        memory.pos[o * 3] = c.x[bi]
        memory.pos[o * 3 + 1] = c.level[bi] + 0.2
        memory.pos[o * 3 + 2] = c.z[bi]
      }
    }

    notify('tick')
  }

  /**
   * Advance to host time t (seconds). Rewinding restarts from the spin-up.
   * Rejects non-finite times and step counts exceeding maxSteps before mutating.
   */
  function advance(t) {
    if (!Number.isFinite(t)) throw new RangeError('Invalid time')
    const rewind = t < time - 1e-7
    const fromTick = rewind ? startTick : tickIndex
    const targetTick = Math.floor((t + 1e-7) / TICK)
    if (!Number.isSafeInteger(targetTick) || targetTick < startTick) throw new RangeError('Outside ship clock')
    const needed = Math.max(0, targetTick - fromTick)
    if (needed > maxSteps) throw new RangeError(`Time advance requires ${needed} steps (max ${maxSteps})`)
    if (rewind) reset()
    for (let i = 0; i < needed; i++) tick()
    return needed
  }

  // Capture on request. The caller owns the forcing and any onTick
  // observers and can restore those alongside this snapshot. No ticks
  // are emitted, so restoring cannot replay a sound or a splash.
  function checkpoint() {
    const pose=hull.checkpoint(), film=field.checkpoint(), drops=spray.checkpoint()
    const at=tickIndex
    const target=[accumulator,wetLine,memory.tick,memory.impact,memory.pos]
    const saved=target.map(a=>a.slice())
    return ()=>{
      pose();film();drops()
      for(let i=0;i<target.length;i++)target[i].set(saved[i])
      tickIndex=at
      time=at*TICK
      contact.evaluate(time)
    }
  }

  // Fine droplet launch lookup for createWaterSpray({ track }).
  function track(source, launchTime, out) {
    if (!Number.isFinite(launchTime)) return null
    const k = Math.round(launchTime / TICK)
    const slot = ((k % history) + history) % history
    if (memory.tick[slot] !== k) return null
    const region = source.x | 0
    if (region < 0 || region >= regionCount) return null
    const o = slot * regionCount + region
    if (memory.impact[o] < 1.15) return null
    out.x = memory.pos[o * 3]; out.y = memory.pos[o * 3 + 1]; out.z = memory.pos[o * 3 + 2]
    return out
  }

  reset()
  return {
    sea: seaState, form, plan, hull, ring, contact, field, spray,
    flow, airflow, windDir, wetLine, memory,
    get time() { return time },
    get tick() { return tickIndex },
    onTick, reset, advance, checkpoint, track
  }
}
