// Bounded ballistic spray for hull impacts. Particles are sheets that break
// into drops and mist: they launch with the jet speed of an impact, fall
// under gravity, relax toward the wind by quadratic drag, widen and thin out.
// A particle ends when its age exceeds its life or when it re-enters the
// sea; the landing is reported so the host can deposit foam. Fixed pool,
// deterministic seeded emission, no allocation in the step.
import { mulberry32 } from './random.js'

export function createSpray({ budget = 720, seed = 1, wind = [0, 0], gravity = 9.81 } = {}) {
  if (!Number.isInteger(budget) || budget < 1 || budget > 8192) throw new RangeError('Invalid spray budget')
  const F = () => new Float32Array(budget)
  const px = F(), py = F(), pz = F(), vx = F(), vy = F(), vz = F()
  const age = F(), life = F(), size = F(), grow = F(), mass = F(), drag = F(), tag = F()
  const alive = new Uint8Array(budget)
  const landings = []
  let random = mulberry32(seed)
  let cursor = 0, live = 0, launched = 0

  /**
   * Launch `count` particles from (x,y,z) along the unit outward direction
   * (nx, nz) with jet speed `speed` (m/s). Mist fraction controls drag and
   * growth. Returns the number launched.
   */
  function emit({ x, y, z, nx = 0, nz = 0, speed = 4, count = 4, spread = 0.35, mist = 0.5, carry = [0, 0], scale = 1, width = 0 }) {
    if (![x, y, z, nx, nz, speed, count, spread, mist,width].every(Number.isFinite) || speed < 0 || count < 0 || width<0)
      throw new RangeError('Invalid spray emission')
    let n = 0
    for (let c = 0; c < count; c++) {
      // Reuse the oldest slot when the pool is full: bounded memory.
      let k = -1
      for (let s = 0; s < budget; s++) {
        const j = (cursor + s) % budget
        if (!alive[j]) { k = j; break }
      }
      if (k < 0) k = cursor
      cursor = (k + 1) % budget
      const r1 = random(), r2 = random(), r3 = random(), r4 = random(), r5 = random()
      const m = Math.min(1, Math.max(0, mist + (r4 - 0.5) * 0.5))
      const up = speed * (0.55 + 0.45 * r1)
      const out = speed * (0.25 + 0.5 * r2)
      const a = (r3 - 0.5) * 2 * spread
      const ca = Math.cos(a), sa = Math.sin(a)
      const ox = nx * ca - nz * sa, oz = nx * sa + nz * ca
      const offset=width*(random()-.5)
      px[k] = x + ox * .17 - nz*offset; py[k] = y; pz[k] = z + oz * .17 + nx*offset
      vx[k] = ox * out + carry[0]; vy[k] = up; vz[k] = oz * out + carry[1]
      age[k] = 0
      life[k] = (1.1 + 1.6 * r5) * (0.8 + 0.6 * m)
      size[k] = (0.22 + 0.45 * r4) * scale
      grow[k] = (0.36 + 1.22 * m) * scale
      mass[k] = 1 - 0.65 * m
      drag[k] = 0.05 + 0.75 * m * m
      tag[k] = r2
      if (!alive[k]) live++
      alive[k] = 1
      n++
    }
    launched += n
    return n
  }

  /** Advance by dt. `surface(x,z)` returns the water height for re-entry. */
  function step(dt, surface) {
    if (!(dt > 0 && dt <= 0.1)) throw new RangeError('Invalid spray step')
    landings.length = 0
    for (let k = 0; k < budget; k++) {
      if (!alive[k]) continue
      age[k] += dt
      const rx = vx[k] - wind[0], ry = vy[k], rz = vz[k] - wind[1]
      const sp = Math.hypot(rx, ry, rz)
      const d = drag[k] * sp
      vx[k] -= d * rx * dt
      vy[k] -= (d * ry + gravity) * dt
      vz[k] -= d * rz * dt
      px[k] += vx[k] * dt; py[k] += vy[k] * dt; pz[k] += vz[k] * dt
      let end = age[k] >= life[k]
      if (!end && vy[k] < 0 && py[k] < 3.5) {
        const s = surface(px[k], pz[k])
        if (py[k] <= s) {
          end = true
          if (landings.length < 64) landings.push({ x: px[k], z: pz[k], mass: mass[k] * (1 - age[k] / life[k]) })
        }
      }
      if (end) { alive[k] = 0; live-- }
    }
    return landings
  }

  // Visible density and radius at the current age (for rendering and tests).
  function look(k) {
    const t = age[k] / life[k]
    const fadeIn = Math.min(1, age[k] / 0.12)
    return {
      radius: size[k] + grow[k] * age[k],
      alpha: mass[k] * fadeIn * (1 - t) * (1 - t) * Math.exp(-2.2*age[k])
    }
  }

  // Fill instanced attributes sorted back to front: a = [x,y,z,radius],
  // b = [alpha, tag, stretch, horizontal drift]. Returns the instance count.
  // `ahead` (s) carries the drops on from the last step for this frame only.
  const order = new Uint32Array(budget), depth = new Float32Array(budget)
  function pack(a, b, eye, forward, right = [1,0,0], ahead = 0) {
    let n = 0
    for (let k = 0; k < budget; k++) {
      if (!alive[k]) continue
      order[n] = k
      depth[k] = (px[k] - eye[0]) * forward[0] + (py[k] - eye[1]) * forward[1] + (pz[k] - eye[2]) * forward[2]
      n++
    }
    const list = order.subarray(0, n).sort((i, j) => depth[j] - depth[i])
    for (let q = 0; q < n; q++) {
      const k = list[q], o = q * 4, l = look(k)
      a[o] = px[k] + vx[k]*ahead; a[o + 1] = py[k] + vy[k]*ahead; a[o + 2] = pz[k] + vz[k]*ahead; a[o + 3] = l.radius
      b[o] = l.alpha; b[o + 1] = tag[k]; b[o + 2] = Math.min(1.5, Math.max(0,vy[k]) * .15)
      b[o + 3] = Math.tanh((vx[k]*right[0]+vz[k]*right[2])*.27)*.73
    }
    return n
  }

  function energy() {
    let e = 0
    for (let k = 0; k < budget; k++) if (alive[k]) e += 0.5 * mass[k] * (vx[k] ** 2 + vy[k] ** 2 + vz[k] ** 2)
    return e
  }

  function reset() {
    alive.fill(0); live = 0; cursor = 0; launched = 0; landings.length = 0
    random = mulberry32(seed)
  }

  // Copy particle pool, counters and RNG state once for repeatable restores.
  function checkpoint() {
    const snap = {cursor, live, launched, rng: random.state}
    const target = [px,py,pz,vx,vy,vz,age,life,size,grow,mass,drag,tag,alive]
    const saved = target.map(a=>a.slice())
    return () => {
      for(let i=0;i<target.length;i++)target[i].set(saved[i])
      cursor = snap.cursor; live = snap.live; launched = snap.launched
      random.state = snap.rng
      landings.length = 0
    }
  }

  return {
    budget, px, py, pz, vx, vy, vz, age, life, alive,
    get live() { return live },
    get launched() { return launched },
    emit, step, look, pack, energy, reset, checkpoint
  }
}
