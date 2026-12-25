// World-anchored wake of a moving hull, metres and seconds.
//
// 1. Wave trail. Every `interval` the bow position, time and speed are
//    pushed into a ring buffer. Each sample radiates a ring packet whose
//    radius grows with a fraction of the speed it was made at; the
//    envelope of the rings is the divergent wedge, and rings made before
//    a turn or stop keep spreading where they were born.
// 2. Foam field. A toroidal clipmap of cells follows the hull. Foam mass
//    (surface cover) and aeration (sub-surface bubbles) are deposited by
//    bounded particle emitters whose rate depends on the speed through
//    the water, then spread, rise, thin and decay in place.
// `calm` lays the foam in two broad shoulders, keeps the water between them
// dark and dissolves the bands within seconds. The water pass reads the flag.
// Memory is fixed at construction; every update is deterministic.
import { mulberry, smoothstep, valueNoise } from './waves.js'

export const ringSpread = 0.3

/**
 * Ring packet at emission speed U (m/s) and age (s). Energy leaves mostly
 * sideways (lobe ∝ |sin|^1.5 to the emission heading). A slow phase drift
 * with the distance run (ringPhase rad/m, small enough that neighbouring
 * rings stay coherent) and a smooth strength modulation (ringSegment) break
 * each flank into a sequence of short oblique crests instead of one line.
 */
export function ringShape(U, age, interval) {
  const R = 0.62 + ringSpread * U * age
  const lambda = Math.min(3.4, Math.max(0.55, 0.085 * U * U)) * (1 + 0.06 * age)
  const H = 0.062 * smoothstep(0.6, 2.8, U) * (1 - 0.35 * smoothstep(4.5, 8, U))
  const amp = H * U * interval * Math.exp(-age / 5.5) / (1 + 0.2 * R)
  return { R, lambda, amp, front: 0.3 * lambda, back: 0.9 * lambda + 0.08 * R }
}
export const ringPhase = 0.32
/** Strength of the ring emitted at time te (s): 0.4…1, smooth over ~1.2 s. */
export function ringSegment(te) { return 0.4 + 0.6 * valueNoise(te * 0.8, 4.7) }

export function createWake({ cells = 320, cell = 0.42, trail = 96, interval = 0.1, particles = 1400, seed = 1, calm = false } = {}) {
  if (!Number.isInteger(cells) || cells < 32 || cells > 1024 || !(Number.isFinite(cell) && cell > 0)) throw new RangeError('Invalid foam grid')
  const N = cells, size = N * N, area = cell * cell
  const life = trail * interval - 0.2
  const F = new Float32Array(size), B = new Float32Array(size), Oc = new Float32Array(size), Os = new Float32Array(size)
  const tmpF = new Float32Array(size), tmpB = new Float32Array(size)
  const packed = new Uint8Array(size * 4)
  // Neutral packed state is [0, 0, 128, 128]; clean blocks always hold this.
  for (let o = 0; o < size * 4; o += 4) { packed[o + 2] = 128; packed[o + 3] = 128 }
  // 8x8 tile tracking: activeFlag bit 1 = F/B non-zero, bit 2 = Oc/Os non-zero.
  const BX = (N + 7) >> 3, BCount = BX * BX
  const activeFlag = new Uint8Array(BCount), activeList = new Uint16Array(BCount)
  const workFlag = new Uint8Array(BCount), workList = new Uint16Array(BCount)
  const packFlag = new Uint8Array(BCount), packList = new Uint16Array(BCount)
  let activeCount = 0, packCount = 0
  // Simulation time can rewind to a different state at the same tick.
  // Keep monotone texture revisions independent of the playback clock.
  let foamRevision=0,ringRevision=0
  // Two texture rows: (x, z, time, speed) and (starboard x, starboard z, 0, 0).
  const rings = new Float32Array(trail * 8)
  const parts = new Float32Array(particles * 8)
  let random, I0, J0, cursor, ring, lastRing, ticks, version, live, elapsed
  const wrap = i => ((i % N) + N) % N

  function markActive(b, bits) {
    const prev = activeFlag[b]
    if (!prev) activeList[activeCount++] = b
    activeFlag[b] = prev | bits
  }
  function markPack(b) {
    if(!packCount)foamRevision++
    if (!packFlag[b]) { packFlag[b] = 1; packList[packCount++] = b }
  }
  function clearAllActive() {
    for (let idx = 0; idx < activeCount; idx++) {
      const b = activeList[idx]
      activeFlag[b] = 0
      markPack(b)
      const bx = b % BX, by = (b / BX) | 0
      const i0 = bx << 3, i1 = i0 + 8 < N ? i0 + 8 : N
      const j0 = by << 3, j1 = j0 + 8 < N ? j0 + 8 : N
      for (let j = j0; j < j1; j++) {
        const o = j * N
        F.fill(0, o + i0, o + i1); B.fill(0, o + i0, o + i1)
        Oc.fill(0, o + i0, o + i1); Os.fill(0, o + i0, o + i1)
      }
    }
    activeCount = 0
  }

  function reset(cx = 0, cz = 0) {
    random = mulberry(seed ^ 0xa11ce)
    clearAllActive(); ringRevision++; rings.fill(0); parts.fill(0)
    I0 = Math.floor(cx / cell) - (N >> 1)
    J0 = Math.floor(cz / cell) - (N >> 1)
    cursor = 0; ring = 0; lastRing = -Infinity; ticks = 0; elapsed = 0; version = 0; live = 0
  }
  reset()

  function clearColumn(I) {
    const i = wrap(I), bx = i >> 3
    for (let by = 0; by < BX; by++) {
      const b = by * BX + bx
      if (!activeFlag[b]) continue
      markPack(b)
      const j0 = by << 3, j1 = j0 + 8 < N ? j0 + 8 : N
      for (let j = j0; j < j1; j++) { const k = j * N + i; F[k] = B[k] = Oc[k] = Os[k] = 0 }
    }
  }
  function clearRow(J) {
    const j = wrap(J), by = j >> 3, row = j * N
    for (let bx = 0; bx < BX; bx++) {
      const b = by * BX + bx
      if (!activeFlag[b]) continue
      markPack(b)
      const i0 = bx << 3, i1 = i0 + 8 < N ? i0 + 8 : N
      for (let k = row + i0; k < row + i1; k++) F[k] = B[k] = Oc[k] = Os[k] = 0
    }
  }
  /** Keep the window centred near (cx, cz); cells that leave are cleared. */
  function recenter(cx, cz) {
    const ni = Math.floor(cx / cell) - (N >> 1), nj = Math.floor(cz / cell) - (N >> 1)
    if (Math.abs(ni - I0) < 6 && Math.abs(nj - J0) < 6) return
    if (Math.abs(ni - I0) >= N || Math.abs(nj - J0) >= N) clearAllActive()
    else {
      for (let I = I0; I < I0 + N; I++) if (I < ni || I >= ni + N) clearColumn(I)
      for (let J = J0; J < J0 + N; J++) if (J < nj || J >= nj + N) clearRow(J)
    }
    I0 = ni; J0 = nj
  }
  /** Gaussian deposit; `foam` and `air` integrate to that many m² of cover. */
  function deposit(x, z, radius, foam, air, angle) {
    if (!foam && !air) return
    const r = Math.max(radius, cell * 0.75), reach = 2 * r
    const i0 = Math.max(I0 + 1, Math.floor((x - reach) / cell)), i1 = Math.min(I0 + N - 2, Math.floor((x + reach) / cell))
    const j0 = Math.max(J0 + 1, Math.floor((z - reach) / cell)), j1 = Math.min(J0 + N - 2, Math.floor((z + reach) / cell))
    if (i0 > i1 || j0 > j1) return
    const norm = area / (Math.PI * r * r), c2 = Math.cos(2 * angle), s2 = Math.sin(2 * angle)
    const bits = (foam ? 3 : 0) | (air ? 1 : 0)
    for (let J = j0; J <= j1; J++) {
      const dz = (J + 0.5) * cell - z, jw = wrap(J), row = jw * N, byOff = (jw >> 3) * BX
      for (let I = i0; I <= i1; I++) {
        const dx = (I + 0.5) * cell - x
        const w = Math.exp(-(dx * dx + dz * dz) / (r * r)) * norm
        if (w < 1e-4) continue
        const iw = wrap(I), k = row + iw
        F[k] += foam * w / area
        B[k] += air * w / area
        Oc[k] += foam * w * c2
        Os[k] += foam * w * s2
        const b = byOff + (iw >> 3)
        markActive(b, bits)
        markPack(b)
      }
    }
  }
  function spawn(x, z, vx, vz, lifeTime, mass, angle, damping) {
    const o = cursor * 8
    parts[o] = x; parts[o + 1] = z; parts[o + 2] = vx; parts[o + 3] = vz
    parts[o + 4] = 0; parts[o + 5] = lifeTime; parts[o + 6] = mass; parts[o + 7] = angle + 1000 * Math.round(damping * 10)
    cursor = (cursor + 1) % particles
  }
  /** Push a trail sample (bow point, emission time, speed, starboard axis). */
  function mark(x, z, t, U, rx, rz) {
    if (t - lastRing < interval - 1e-6) return
    lastRing = t; ringRevision++
    const o = ring * 4, p = (trail + ring) * 4
    rings[o] = x; rings[o + 1] = z; rings[o + 2] = t; rings[o + 3] = U > 0.45 ? U : 0
    rings[p] = rx; rings[p + 1] = rz; rings[p + 2] = 0; rings[p + 3] = 0
    ring = (ring + 1) % trail
  }
  const ax = {}
  /**
   * Emitters for a craft (createCraft) over one tick. Rates follow the
   * speed through the water, engine load, yaw rate and deceleration.
   */
  function emit(craft, hull, dt, t) {
    const s = craft.state, U = Math.hypot(s.u, s.v)
    craft.axes(ax)
    const { fx, fz, rx, rz } = ax
    const heading = Math.atan2(fz, fx)
    const c = hull.centre, half = hull.half
    const sternS = -half - c, at = (sl, xl) => [s.x + fx * sl + rx * xl, s.z + fz * sl + rz * xl]
    const load = Math.abs(s.thrust) / 1500
    const bow = at(half * 0.82 - c, 0)
    mark(bow[0], bow[1], t, U, rx, rz)
    // Propeller wash: bubbles directly, foam patchy.
    const reverse = s.thrust < 0
    const [px, pz] = at(sternS - (reverse ? -0.9 : 0.32), Math.sin(s.motor) * (calm ? -0.3 : 0.25))
    const patch = valueNoise(t * 2.7, 3.1)
    // Calm: the pale tongue behind the motor belongs to the water pass. Leave
    // only a faint bubble track here.
    if (calm) deposit(px, pz, 0.5, 0, dt * (0.02 + 0.8 * load), heading)
    else deposit(px, pz, 0.30 + 0.031 * U, dt * 1.05 * load * (0.26 + patch), dt * (0.018 + 3.2 * load), heading)
    if (!reverse && !calm) {
      const [qx, qz] = at(sternS - 1.6, Math.sin(s.motor) * 0.7)
      deposit(qx, qz, 0.43 + 0.05 * U, dt * 1.62 * load * patch, dt * 2.45 * load, heading)
    }
    // Stern white water spreading outwards, intermittent per side.
    const white = smoothstep(1.4, 4.6, U) * (0.55 + 0.45 * Math.min(1, load * 1.3))
    for (const side of [-1, 1]) {
      const gate = smoothstep(0.28, 0.72, valueNoise(t * 1.9 + side * 17.3, side * 4.1 + 2))
      // Calm: a hard turn piles the water up against the outer side.
      const skid = smoothstep(0.12, 0.5, (calm ? side : -side) * s.r) * smoothstep(1.8, 4.5, U)
      // It leaves in patches with dark water between them, not as one sheet.
      const hold = calm ? 0.78 - 0.62 * skid : 0.25
      let n = (calm ? 0.45 : 1) * (150 * white * (hold + (1 - hold) * gate) + (calm ? 60 * gate : 140) * skid) * dt
      while (n > 0) {
        if (n < 1 && random() > n) break
        n -= 1
        const lat = side * (calm ? 0.8 + random() * 0.16 : 0.44 + random() * 0.48) * hull.beam * 0.5
        const [x, z] = at(sternS + 0.15 - random() * 0.5, lat)
        const out = side * (calm ? 0.3 + 0.16 * random() : 0.14 + 0.29 * random()) * U * 0.76 + side * skid * 0.6
        const fwd = U * (0.06 + 0.12 * random())
        spawn(x, z, rx * out + fx * fwd, rz * out + fz * fwd, 1.6 + random() * 1.4, (calm ? 2 : 1) * (0.5 + 0.7 * random()), heading, 1.5)
      }
    }
    // Bow shoulders: thin foam riding the diverging crests.
    const shoulder = smoothstep(3.0, 6.0, U)
    if (shoulder > 0) {
      for (const side of [-1, 1]) {
        const gate = smoothstep(0.5, 0.85, valueNoise(t * 2.1 + side * 9.1, 11 + side))
        let n = (calm ? 12 : 34) * shoulder * gate * dt
        while (n > 0) {
          if (n < 1 && random() > n) break
          n -= 1
          const sl = half * (0.05 + 0.3 * random()) - c
          const [x, z] = at(sl, side * (hull.breadth(sl + c) + 0.06))
          const a = 0.62 + 0.25 * random(), sp = 0.3 * U * (0.6 + 0.6 * random())
          spawn(x, z, (rx * side * Math.sin(a) - fx * Math.cos(a) * 0.35) * sp, (rz * side * Math.sin(a) - fz * Math.cos(a) * 0.35) * sp,
            1.0 + random() * 0.9, 0.12 + 0.25 * random(), heading, 1.4)
        }
      }
    }
    // Hard deceleration: the stern wave overtakes the hull.
    const stop = smoothstep(1.0, 3.0, -s.accel) * smoothstep(0.8, 2.5, U)
    let n = 120 * stop * dt
    while (n > 0) {
      if (n < 1 && random() > n) break
      n -= 1
      const sl = (random() * 1.2 - 0.95) * half - c, side = random() < 0.5 ? -1 : 1
      const [x, z] = at(sl, side * (hull.breadth(sl + c) + 0.1))
      spawn(x, z, rx * side * 0.55 + fx * U * 0.5, rz * side * 0.55 + fz * U * 0.5, 2.5 + random(), 0.7 + 0.6 * random(), heading, 1.2)
    }
    if (stop > 0) deposit(px, pz, 1.0, dt * 1.2 * stop, dt * 1.5 * stop, heading)
  }
  /** Advance particles, deposition, spreading and decay by dt. */
  function step(dt) {
    if (!(dt >= 0 && Number.isFinite(dt))) throw new RangeError('Expected finite elapsed seconds')
    if (!dt) return
    live = 0
    for (let p = 0; p < particles; p++) {
      const o = p * 8
      if (parts[o + 4] >= parts[o + 5]) continue
      live++
      const code = parts[o + 7], damping = Math.round(code / 1000) / 10, angle = code - 1000 * Math.round(code / 1000)
      const decay = Math.exp(-dt / damping)
      parts[o] += parts[o + 2] * dt; parts[o + 1] += parts[o + 3] * dt
      parts[o + 2] *= decay; parts[o + 3] *= decay
      parts[o + 4] += dt
      const fade = 1 - smoothstep(0.6, 1, parts[o + 4] / parts[o + 5])
      deposit(parts[o], parts[o + 1], calm ? 0.34 + 0.2 * parts[o + 4] : 0.26 + 0.12 * parts[o + 4], parts[o + 6] * dt * 0.06 * fade,
        parts[o + 6] * dt * 0.03 * fade * (1 - smoothstep(0, 1.2, parts[o + 4])), angle)
    }
    elapsed += dt
    if (++ticks % 4 === 0) {
      // The four-neighbour stencil needs D dt / dx² <= 1/4. The air
      // coefficient is the larger one. Bound work even after a large gap.
      const steps = Math.min(24, Math.max(1, Math.ceil(0.09 * elapsed / (0.24 * area))))
      for (let i = 0; i < steps; i++) relax(elapsed / steps)
      elapsed = 0
    }
    version++
  }
  // Spreading (explicit diffusion), bubbles rising into foam, thinning and decay.
  function relax(h) {
    if (!activeCount) return
    const kf = Math.min(0.24, 0.035 * h / area), kb = Math.min(0.24, 0.09 * h / area)
    const fd = Math.exp(-h / (calm ? 4.5 : 24)), bd = Math.exp(-h / 3.2), od = fd,thin=1-Math.exp(-h/2.2)
    // Expand active blocks by their 4 wrapped cardinal neighbours for F/B diffusion.
    let workCount = 0
    for (let idx = 0; idx < activeCount; idx++) {
      const b = activeList[idx]
      if (!workFlag[b]) { workFlag[b] = 1; workList[workCount++] = b }
      if (activeFlag[b] & 1) {
        const bx = b % BX, by = (b / BX) | 0
        const bl = by * BX + (bx ? bx - 1 : BX - 1)
        const br = by * BX + (bx + 1 < BX ? bx + 1 : 0)
        const bdwn = (by ? by - 1 : BX - 1) * BX + bx
        const bup = (by + 1 < BX ? by + 1 : 0) * BX + bx
        if (!workFlag[bl]) { workFlag[bl] = 1; workList[workCount++] = bl }
        if (!workFlag[br]) { workFlag[br] = 1; workList[workCount++] = br }
        if (!workFlag[bdwn]) { workFlag[bdwn] = 1; workList[workCount++] = bdwn }
        if (!workFlag[bup]) { workFlag[bup] = 1; workList[workCount++] = bup }
      }
    }
    // Pass 1: 4-neighbour stencil into tmpF/tmpB for all blocks in workList.
    for (let w = 0; w < workCount; w++) {
      const b = workList[w], bx = b % BX, by = (b / BX) | 0
      const i0 = bx << 3, i1 = i0 + 8 < N ? i0 + 8 : N
      const j0 = by << 3, j1 = j0 + 8 < N ? j0 + 8 : N
      for (let j = j0; j < j1; j++) {
        const up = (j + 1 < N ? j + 1 : 0) * N, dn = (j ? j - 1 : N - 1) * N, row = j * N
        for (let i = i0; i < i1; i++) {
          const k = row + i
          const f = F[k], bVal = B[k]
          const l = i ? k - 1 : k + N - 1, r = i < N - 1 ? k + 1 : row
          // Both tracers can enter an empty cell from any of its four sides.
          if (!f && !bVal && !F[l] && !F[r] && !F[up + i] && !F[dn + i] &&
              !B[l] && !B[r] && !B[up + i] && !B[dn + i]) {
            tmpF[k] = 0; tmpB[k] = 0
            continue
          }
          const lapF = F[l] + F[r] + F[up + i] + F[dn + i] - 4 * f
          const lapB = B[l] + B[r] + B[up + i] + B[dn + i] - 4 * bVal
          let nf = f + kf * lapF
          const nb = (bVal + kb * lapB) * bd
          nf += 0.35 * bVal * (1 - bd)
          nf *= fd
          if (nf > 1) nf -= (nf - 1) * thin
          tmpF[k] = nf < 1e-6 ? 0 : nf
          tmpB[k] = nb < 1e-6 ? 0 : nb
        }
      }
    }
    // Pass 2: commit tmpF/tmpB, decay Oc/Os, rebuild activeList, and mark dirty pack blocks.
    activeCount = 0
    for (let w = 0; w < workCount; w++) {
      const b = workList[w]
      workFlag[b] = 0
      const prev = activeFlag[b], hadO = prev & 2
      const bx = b % BX, by = (b / BX) | 0
      const i0 = bx << 3, i1 = i0 + 8 < N ? i0 + 8 : N
      const j0 = by << 3, j1 = j0 + 8 < N ? j0 + 8 : N
      let hasFB = 0, hasO = 0
      for (let j = j0; j < j1; j++) {
        const row = j * N
        for (let i = i0; i < i1; i++) {
          const k = row + i
          const nf = tmpF[k], nb = tmpB[k]
          F[k] = nf; B[k] = nb
          if (nf || nb) hasFB = 1
          if (hadO) {
            const nc = Oc[k] * od, ns = Os[k] * od
            Oc[k] = nc; Os[k] = ns
            if (nc || ns) hasO = 2
          }
        }
      }
      const next = hasFB | hasO
      activeFlag[b] = next
      if (next) activeList[activeCount++] = b
      if (prev || next) markPack(b)
    }
    // No transport across the clipmap seam.
    clearColumn(I0 + N - 1); clearRow(J0 + N - 1)
  }
  /** Height of the older wave trail at (x,z), metres (rings younger than minAge skipped). */
  function heightAt(x, z, t, minAge = 0) {
    let h = 0
    for (let i = 0; i < trail; i++) {
      const o = i * 4, U = rings[o + 3], age = t - rings[o + 2]
      if (U <= 0 || age < minAge || age <= 0 || age > life) continue
      const dx = x - rings[o], dz = z - rings[o + 1], r = Math.sqrt(dx * dx + dz * dz)
      const R = 0.62 + ringSpread * U * age, rho = r - R
      const lambda = Math.min(3.4, Math.max(0.55, 0.085 * U * U)) * (1 + 0.06 * age)
      const width = rho > 0 ? 0.3 * lambda : 0.9 * lambda + 0.08 * R
      if (rho > 3 * width || -rho > 3 * width) continue
      const p = (trail + i) * 4, side = (dx * rings[p] + dz * rings[p + 1]) / Math.max(r, 1e-3)
      const H = 0.062 * smoothstep(0.6, 2.8, U) * (1 - 0.35 * smoothstep(4.5, 8, U))
      const amp = H * U * interval * Math.exp(-age / 5.5) / (1 + 0.2 * R) * Math.pow(Math.abs(side), 1.5) * ringSegment(rings[o + 2])
      h += amp * Math.exp(-(rho * rho) / (width * width)) * Math.cos(2 * Math.PI / lambda * rho + ringPhase * rings[o + 2] * U) * (1 - smoothstep(0.75 * life, life, age))
    }
    return h
  }
  /** Bilinear foam cover and aeration at (x,z). */
  function sample(x, z, out = {}) {
    const fx = x / cell - 0.5, fz = z / cell - 0.5, I = Math.floor(fx), J = Math.floor(fz), a = fx - I, b = fz - J
    const inside = I > I0 && J > J0 && I < I0 + N - 2 && J < J0 + N - 2
    const get = (arr, i, j) => arr[wrap(j) * N + wrap(i)]
    const bil = arr => (1 - b) * ((1 - a) * get(arr, I, J) + a * get(arr, I + 1, J)) + b * ((1 - a) * get(arr, I, J + 1) + a * get(arr, I + 1, J + 1))
    out.foam = inside ? bil(F) : 0
    out.air = inside ? bil(B) : 0
    return out
  }
  /**
   * Integrated cover, m²: every cell counts min(foam,1)·area. `behind` only
   * counts cells farther than `radius` from (bx,bz) — the field left behind.
   */
  function measure(bx = 0, bz = 0, radius = 6) {
    let cover = 0, behind = 0, air = 0, peak = 0
    const r2 = radius * radius
    for (let J = J0; J < J0 + N; J++) {
      const row = wrap(J) * N, dz = (J + 0.5) * cell - bz
      for (let I = I0; I < I0 + N; I++) {
        const k = row + wrap(I), f = F[k]
        air += B[k]
        if (f <= 0) continue
        const c = Math.min(1, f)
        cover += c
        if (f > peak) peak = f
        const dx = (I + 0.5) * cell - bx
        if (dx * dx + dz * dz > r2) behind += c
      }
    }
    return { cover: cover * area, behind: behind * area, air: air * area, peak, particles: live }
  }
  /** RGBA8: foam/2, aeration, streak orientation (cos 2θ, sin 2θ). */
  function pack() {
    for (let p = 0; p < packCount; p++) {
      const b = packList[p]
      packFlag[b] = 0
      const bx = b % BX, by = (b / BX) | 0
      const i0 = bx << 3, i1 = i0 + 8 < N ? i0 + 8 : N
      const j0 = by << 3, j1 = j0 + 8 < N ? j0 + 8 : N
      for (let j = j0; j < j1; j++) {
        let k = j * N + i0, o = k * 4
        const kEnd = j * N + i1
        for (; k < kEnd; k++, o += 4) {
          const f = F[k], bVal = B[k]
          packed[o] = f >= 2 ? 255 : Math.round(f * 127.5)
          packed[o + 1] = bVal >= 1 ? 255 : Math.round(bVal * 255)
          const c = Oc[k], s = Os[k], l = Math.sqrt(c * c + s * s)
          packed[o + 2] = l > 1e-5 ? Math.round(127.5 + 127 * c / l) : 128
          packed[o + 3] = l > 1e-5 ? Math.round(127.5 + 127 * s / l) : 128
        }
      }
    }
    packCount = 0
    return packed
  }
  return {
    cells: N, cell, trail, interval, life, calm, rings, packed,
    reset, recenter, deposit, emit, step, heightAt, sample, measure, pack,
    get window() { return { minX: I0 * cell, minZ: J0 * cell, size: N * cell } },
    get version() { return version },
    get foamRevision(){return foamRevision},
    get ringRevision(){return ringRevision},
    get particles() { return live },
    get bytes() {
      return (F.byteLength + B.byteLength + Oc.byteLength + Os.byteLength + tmpF.byteLength + tmpB.byteLength) +
        packed.byteLength + rings.byteLength + parts.byteLength +
        activeFlag.byteLength + activeList.byteLength + workFlag.byteLength + workList.byteLength +
        packFlag.byteLength + packList.byteLength
    }
  }
}
