import { filmLife } from '../shore-memory.js'
import { lattice, stoneTop } from './beach.js'

// Swash and backwash on a real bed: nonlinear shallow water on a staggered
// grid (depth at cells, velocities on faces), upwind momentum advection,
// quadratic bed friction, a thin-film drag, infiltration into unsaturated
// sand and wetting/drying by face depth. Fluxes are limited so depth never
// becomes negative and volume is conserved apart from the boundary and
// infiltration. Offshore, a characteristic (Flather) edge lets incoming
// bores in and the backwash out.
//
// Foam is an areal density moved in flux form by the same face velocities,
// so it collects where the flow converges (bore front, swash tip, stones)
// and strands where the film drains. Staggered material coordinates let
// an individual bubble follow the water without unbounded stretch.
//
// Units: metres, seconds, Y up. Fixed time steps from a fixed warm start:
// any time is reproducible regardless of the frame sequence.

const g = 9.81
const dryDepth = 1e-4
// The swash front is the connected film, including water that went
// around a stone. Independent scans of each column truncate it at exposed
// crowns and count isolated puddles if they happen to be close enough.
export function connectedFilm(nx, nz) {
  const count = nx*nz, seen = new Uint8Array(count), queue = new Int32Array(count)
  const last = new Int32Array(nx)
  return (depth, threshold = .002) => {
    let end=0
    seen.fill(0)
    last.fill(-1)
    function add(k) {
      if (!seen[k] && depth[k] > threshold) {
        queue[end++] = k
        seen[k] = 1
      }
    }
    for (let x=0;x<nx;x++) add(x)
    for (let i=0;i<end;i++) {
      const k = queue[i], x = k % nx
      last[x] = Math.max(last[x], Math.floor(k/nx))
      if (x>0) add(k-1)
      if (x+1<nx) add(k+1)
      if (k>=nx) add(k-nx)
      if (k+nx<count) add(k+nx)
    }
    return last
  }
}

const wetDepth = 6e-4, filmDepth = 1e-4
// Share of the wetting left after one memory step. The sand darkens as a
// cell fills, not at once.
export const wetting = .8
// How much the depth on either side weighs in the roller's drag, see eddy().
export const sweep = .3
const carry = (a, b, before, after) => before <= filmDepth ? b : after <= filmDepth ? a : .5 * (a + b)

const F64 = m => new Float64Array(m), F32 = m => new Float32Array(m)
const maxReplay = 16384

// Keep absolute time out of the replay loop. An explicit primeAt jump can
// rebuild the physical warm-up window without integrating hours of history.
export function swashTick(t, rate) {
  const ticks = Math.floor(t * rate + 1e-6)
  if (!Number.isFinite(t) || t < 0 || !Number.isSafeInteger(ticks + maxReplay))
    throw new RangeError('Invalid swash time')
  return ticks
}
export function swashGoal(t, rate, origin, warmTicks, tick) {
  const absolute = swashTick(t, rate)
  const target = warmTicks + Math.floor((t - origin) * rate + 1e-6)
  const reset = target < tick
  if ((reset ? absolute : target - tick) > maxReplay) throw new RangeError('Long swash seek requires primeAt(t)')
  return { reset, target: reset ? warmTicks + absolute : target }
}

// Render the interval between the two most recent states. The simulation
// and gameplay probes remain on their exact ticks. At the warm start there
// is no preceding frame. Keep the same quantization in the WGSL uniform.
export function displayFraction(t, rate, origin, warmTicks, tick) {
  if (tick <= warmTicks) return 1
  const f = (t-origin)*rate - (tick-warmTicks)
  return Math.round(65535 * Math.max(0, Math.min(1, f))) / 65535
}

// Speed of the material on top of a bore. The front overruns the water ahead
// of it, so its foam rides along at the speed of the jump (volume flux over
// height). Advected with the water below, the old pattern ahead would be
// squeezed through the steep face within a frame or two and boil there.
export function rollerSpeed(jump, flux, behind, ahead, own) {
  const ramp = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u) }
  const sign = jump < 0 ? -1 : 1
  const share = ramp(.012, .04, jump * sign) * ramp(.12, .45, sign * (behind - ahead))
  if (!(share > 0)) return own
  // Never slower than the water behind, which the incoming backwash may hold.
  const least = sign * behind, c = Math.max(least, Math.min(least + 1.4 * sign * (behind - ahead), flux / jump * sign))
  return own + (c * sign - own) * share
}

// Bed sampling, parameters and time discretisation for both solvers.
export function swashDomain({ beach, waves, minX = -4.2, maxX = 4.2, minZ = -4.3, maxZ = 3.85, cell = .07,
  rate = 120, warm = 9, friction = .0042, laminar = 6e-6, infiltration = .0023, drying = 18,
  foamLife = 6, strandLife = 5.5, breaking = 1.1, stir = .5, vmax = 3.6, roller = .5, glide = .75 * cell } = {}) {
  if (!beach || typeof beach.coarse !== 'function' || !waves || typeof waves.elevation !== 'function' || typeof waves.foam !== 'function')
    throw new TypeError('Expected a beach and a wave train')
  if (![minX, maxX, minZ, maxZ, cell, rate, warm, friction, laminar, infiltration, drying, foamLife, strandLife, breaking, stir, vmax, roller, glide, beach.level].every(Number.isFinite) ||
      minX >= maxX || minZ >= maxZ || cell <= 0 || rate < 30 || warm < 0 || drying <= 0 ||
      rate > 10000 || Math.round(warm * rate) > maxReplay || friction < 0 || laminar < 0 || infiltration < 0 ||
      foamLife <= 0 || strandLife <= 0 || breaking < 0 || stir < 0 || vmax <= 0 || roller < 0 || roller > 4 || glide < 0)
    throw new RangeError('Invalid swash domain')
  const level = beach.level
  const nx = Math.round((maxX - minX) / cell), nz = Math.round((maxZ - minZ) / cell)
  if (nx < 8 || nz < 8 || nx * nz > 90000) throw new RangeError('Swash grid must have 64–90000 cells')
  maxX = minX + nx * cell
  maxZ = minZ + nz * cell
  const n = nx * nz, N1 = nx + 1, dt = 1 / rate, inv = 1 / cell, area = cell * cell
  const cx = i => minX + (i + .5) * cell, cz = j => minZ + (j + .5) * cell
  const b = F64(n), sand = F32(n), sink = F32(n), near = F32(n), life = F32(n), damp = F32(n), stone = new Uint8Array(n)
  // Bed, stones, infiltration and film life.
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = cx(i), z = cz(j)
    let y = 0
    // Average the ground over the cell (2×2) so relief is not aliased.
    for (const [a, c] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) y += beach.coarse(x + a * cell, z + c * cell)
    y *= .25
    sand[k] = y
    for (const s of beach.stones) {
      const top = stoneTop(s, x, z)
      if (top > y) { y = top; stone[k] = 1 }
    }
    b[k] = y
    const above = y - level
    sink[k] = infiltration * Math.min(1, Math.max(0, (above - .01) / .11))
    const porosity = .7 + .6 * lattice(beach.seed ^ 0x7f4a7c15, i >> 1, j >> 1) + .2 * lattice(beach.seed, i, j)
    life[k] = filmLife(drying, porosity, above - .02)
    damp[k] = .55 * Math.exp(-Math.max(0, above) / .16)
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let s = 0
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const a = i + di, c = j + dj
      if (a >= 0 && c >= 0 && a < nx && c < nz && stone[c * nx + a]) s = Math.max(s, 1 - Math.hypot(di, dj) / 3)
    }
    near[j * nx + i] = stone[j * nx + i] ? 0 : s
  }
  // Still-water shoreline per column, for the run-up measure.
  const shore = F64(nx), frontier = connectedFilm(nx,nz)
  for (let i = 0; i < nx; i++) {
    shore[i] = NaN
    for (let j = 1; j < nz; j++) {
      const a = sand[(j - 1) * nx + i] - level, c = sand[j * nx + i] - level
      if (a < 0 && c >= 0) { shore[i] = cz(j - 1) + cell * a / (a - c); break }
    }
  }
  const chartStride = Math.max(1, Math.floor(rate / 120))
  const period = 2 * chartStride * Math.max(2, Math.round(.7 * rate / chartStride))
  const warmTicks = Math.round(warm * rate)
  // Run-up front: connected film edge per column, relative to the
  // still-water line, averaged over the central beach. Metres.
  function measure(h, foam, u, w, time, out = {}) {
    const sheet = frontier(h)
    let front = 0, columns = 0, wetArea = 0, volume = 0, foamArea = 0, speed = 0, reach = -Infinity
    for (let i = 0; i < nx; i++) {
      const x = cx(i)
      if (Math.abs(x) <= 3 && Number.isFinite(shore[i])) {
        const last = sheet[i]
        if (last >= 0) {
          front += cz(last) + .5 * cell - shore[i]
          columns++
        }
      }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      if (h[k] > 1e-3 && b[k] > level) {
        wetArea += area
        volume += h[k] * area
        reach = Math.max(reach, b[k] + h[k] - level)
      }
      foamArea += Math.min(1, foam[k]) * area
      const sp = Math.hypot(.5 * (u[j * N1 + i] + u[j * N1 + i + 1]), .5 * (w[k] + w[k + nx]))
      if (h[k] > 2e-3 && sp > speed) speed = sp
    }
    out.front = columns ? front / columns : 0
    out.wetArea = wetArea
    out.volume = volume
    out.foamArea = foamArea
    out.speed = speed
    out.reach = Number.isFinite(reach) ? reach : 0
    out.time = time
    return out
  }

  return {nx, nz, n, N1, minX, maxX, minZ, maxZ, cell, level, waves, rate, warm, warmTicks, period, chartStride,
    dt, inv, friction, laminar, foamLife, strandLife, vmax, breaking, stir, roller, glide, settle: glide > 0 ? 1 - Math.exp(-dt / glide) : 1,
    cx, b, sand, sink, near, life, damp, shore, measure}
}

// A synchronous CPU solver is still available for immediate gameplay
// samples. The GPU version exposes its fields directly to the renderer
// and resolves physical measurements asynchronously, on request only.
export async function createSwashSimulation({renderer, backend='auto', signal, ...options}={}) {
  signal?.throwIfAborted()
  if (!['cpu','auto','webgpu'].includes(backend)) throw new RangeError('Unknown swash backend')
  if (backend !== 'cpu' && renderer?.isWebGPURenderer) {
    await renderer.init()
    const limits = renderer.backend?.device?.limits
    if (renderer.backend?.isWebGPUBackend && limits.maxStorageBuffersPerShaderStage >= 8 &&
        limits.maxStorageTexturesPerShaderStage >= 3) {
      const { createGpuSwash } = await import('./compute.js')
      signal?.throwIfAborted()
      return createGpuSwash(renderer, swashDomain(options), signal)
    }
  }
  if (backend === 'webgpu') throw new RangeError('Swash requires a native WebGPU device')
  signal?.throwIfAborted()
  return createSwash(options)
}

export function createSwash(options) {
  return swashFromDomain(swashDomain(options))
}

// A shore can reuse one bed survey for GPU rendering and CPU probes.
export function swashFromDomain(domain) {
  const {nx, nz, n, N1, minX, maxX, minZ, maxZ, cell, level, waves, rate, warm, warmTicks, period, chartStride,
    dt, inv, friction, laminar, foamLife, strandLife, vmax, breaking, stir, roller, glide, settle, cx, b, sand, sink, near, life, damp, shore} = domain
  let h = F64(n), u = F64(N1 * nz), w = F64(nx * (nz + 1)), uN = F64(N1 * nz), wN = F64(nx * (nz + 1))
  const hu = F64(N1 * nz), hw = F64(nx * (nz + 1)), scale = F64(n), inflow = F64(nx)
  let foam = F64(n), foamN = F64(n)
  let D = F32(2 * n), DN = F32(2 * n), B = F32(2 * n), BN = F32(2 * n)
  const wet = F32(n), sheen = F32(n), crest = F32(n), age = F32(n)
  // The picture follows the cells with a short lag, see ease().
  let view = F32(4 * n), viewN = F32(4 * n)
  let fraction = 1
  let tick = 0, steps = 0, snapshot = null, origin = 0

  function initial() {
    tick = 0
    for (let k = 0; k < n; k++) {
      h[k] = Math.max(0, level - b[k])
      foam[k] = 0
      wet[k] = h[k] > 0 ? 1 : damp[k]
      sheen[k] = 0
      age[k] = h[k] > 0 ? 0 : 600
      crest[k] = b[k] + h[k]
      view[4 * k] = view[4 * k + 1] = h[k]
      view[4 * k + 2] = view[4 * k + 3] = 0
    }
    viewN.set(view)
    u.fill(0); w.fill(0); D.fill(0); B.fill(0)
  }

  // Turbulence in the roller spreads a bore over a few cells (von Neumann's
  // artificial viscosity, only where the flow converges). It also pulls a
  // newly wetted face along, which would otherwise start from rest, so that
  // the front does not wait at every cell.
  const spreading = roller * cell * inv * inv * dt, limit = .2
  // Thin water ahead is swept up and hardly slows the mass behind it. Each
  // side therefore counts partly by the water it holds, so that the bore
  // keeps enough momentum to climb the beach.
  const pull = (h, hf) => 1 - sweep * Math.max(0, 1 - h / hf)
  function eddy(v, back, on, hBack, hOn, hf) {
    if (!(hBack > dryDepth)) back = v
    if (!(hOn > dryDepth)) on = v
    return Math.min(limit, spreading * Math.max(0, back - on)) * (pull(hBack, hf) * (back - v) + pull(hOn, hf) * (on - v))
  }

  function momentum(t) {
    // x faces
    for (let j = 0; j < nz; j++) {
      const row = j * nx, fr = j * N1
      uN[fr] = 0; uN[fr + nx] = 0; hu[fr] = 0; hu[fr + nx] = 0
      for (let i = 1; i < nx; i++) {
        const f = fr + i, kL = row + i - 1, kR = kL + 1
        const bL = b[kL], bR = b[kR], eL = bL + h[kL], eR = bR + h[kR]
        const hf = (eL > eR ? eL : eR) - (bL > bR ? bL : bR)
        if (hf <= dryDepth) { uN[f] = 0; hu[f] = 0; continue }
        const uf = u[f]
        let adv = uf > 0 ? uf * (uf - u[f - 1]) : uf * (u[f + 1] - uf)
        const wa = .25 * (w[row + i - 1] + w[row + i] + w[row + nx + i - 1] + w[row + nx + i])
        if (wa > 0) { if (j > 0) adv += wa * (uf - u[f - N1]) } else if (j < nz - 1) adv += wa * (u[f + N1] - uf)
        let v = uf - dt * inv * (g * (eR - eL) + adv) + eddy(uf, u[f - 1], u[f + 1], i > 1 ? h[kL] : 0, i < nx - 1 ? h[kR] : 0, hf)
        const speed = Math.sqrt(v * v + wa * wa)
        v /= 1 + dt * (friction * speed / hf + laminar / (hf * hf))
        uN[f] = v > vmax ? vmax : v < -vmax ? -vmax : v
        hu[f] = hf
      }
    }
    // z faces, interior
    for (let j = 1; j < nz; j++) {
      const fr = j * nx, ur0 = (j - 1) * N1, ur1 = j * N1
      for (let i = 0; i < nx; i++) {
        const f = fr + i, kS = f - nx, kN = f
        const bS = b[kS], bN = b[kN], eS = bS + h[kS], eN = bN + h[kN]
        const hf = (eS > eN ? eS : eN) - (bS > bN ? bS : bN)
        if (hf <= dryDepth) { wN[f] = 0; hw[f] = 0; continue }
        const wf = w[f]
        let adv = wf > 0 ? wf * (wf - w[f - nx]) : wf * (w[f + nx] - wf)
        const ua = .25 * (u[ur0 + i] + u[ur0 + i + 1] + u[ur1 + i] + u[ur1 + i + 1])
        if (ua > 0) { if (i > 0) adv += ua * (wf - w[f - 1]) } else if (i < nx - 1) adv += ua * (w[f + 1] - wf)
        let v = wf - dt * inv * (g * (eN - eS) + adv) + eddy(wf, w[f - nx], w[f + nx], h[kS], j < nz - 1 ? h[kN] : 0, hf)
        const speed = Math.sqrt(v * v + ua * ua)
        v /= 1 + dt * (friction * speed / hf + laminar / (hf * hf))
        wN[f] = v > vmax ? vmax : v < -vmax ? -vmax : v
        hw[f] = hf
      }
    }
    // Offshore characteristic edge and the closed landward edge.
    for (let i = 0; i < nx; i++) {
      const top = nz * nx + i
      wN[top] = 0; hw[top] = 0
      if (b[i] > level - .03) { wN[i] = 0; hw[i] = 0; inflow[i] = 0; continue }
      const x = cx(i), d0 = level - b[i], c = Math.sqrt(g * d0)
      const incoming = waves.elevation(x, t), e0 = b[i] + h[i] - level
      const v = c / d0 * (2 * incoming - e0)
      wN[i] = v > vmax ? vmax : v < -vmax ? -vmax : v
      hw[i] = Math.max(0, d0 + .5 * (incoming + e0))
      inflow[i] = waves.foam(x, t)
    }
    let s = u; u = uN; uN = s
    s = w; w = wN; wN = s
  }

  function continuity() {
    // Volume fluxes live in hu/hw (velocity × face depth) from here on.
    for (let f = 0; f < hu.length; f++) hu[f] *= u[f]
    for (let f = 0; f < hw.length; f++) hw[f] *= w[f]
    for (let j = 0; j < nz; j++) {
      const fr = j * N1
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, l = hu[fr + i], r = hu[fr + i + 1], d = hw[k], t = hw[k + nx]
        const out = dt * inv * ((r > 0 ? r : 0) - (l < 0 ? l : 0) + (t > 0 ? t : 0) - (d < 0 ? d : 0))
        scale[k] = out > h[k] ? h[k] / out : 1
      }
    }
    for (let j = 0; j < nz; j++) {
      const fr = j * N1, row = j * nx
      for (let i = 1; i < nx; i++) {
        const f = fr + i, q = hu[f]
        const s = q > 0 ? scale[row + i - 1] : scale[row + i]
        if (s < 1) { hu[f] = q * s; u[f] *= s }
      }
    }
    for (let j = 0; j <= nz; j++) for (let i = 0; i < nx; i++) {
      const f = j * nx + i, q = hw[f]
      if (q > 0 && j === 0) continue
      const s = q > 0 ? scale[f - nx] : j < nz ? scale[f] : 1
      if (s < 1) { hw[f] = q * s; w[f] *= s }
    }
    const k0 = dt * inv
    for (let j = 0; j < nz; j++) {
      const fr = j * N1
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i
        let d = h[k] + k0 * (hu[fr + i] - hu[fr + i + 1] + hw[k] - hw[k + nx])
        if (d > 0) {
          d -= dt * sink[k]
          if (d < 1e-5) d = 0
        } else d = 0
        h[k] = d
      }
    }
  }

  const decayWet = Math.exp(-dt / foamLife), decayDry = Math.exp(-dt / strandLife)
  function transport() {
    // Outflow fraction per cell, limited so foam stays non-negative.
    for (let j = 0; j < nz; j++) {
      const fr = j * N1
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, l = u[fr + i], r = u[fr + i + 1], d = w[k], t = w[k + nx]
        const out = dt * inv * ((r > 0 ? r : 0) - (l < 0 ? l : 0) + (t > 0 ? t : 0) - (d < 0 ? d : 0))
        scale[k] = out > 1 ? 1 / out : 1
      }
    }
    const k0 = dt * inv
    for (let j = 0; j < nz; j++) {
      const fr = j * N1
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, l = u[fr + i], r = u[fr + i + 1], d = w[k], t = w[k + nx]
        const own = foam[k]
        let next = own
        if (l !== 0 || r !== 0 || d !== 0 || t !== 0) {
          const out = k0 * ((r > 0 ? r : 0) - (l < 0 ? l : 0) + (t > 0 ? t : 0) - (d < 0 ? d : 0)) * scale[k]
          let gain = 0
          if (l > 0) gain += l * foam[k - 1] * scale[k - 1]
          if (r < 0) gain -= r * foam[k + 1] * scale[k + 1]
          if (d > 0) gain += d * (j ? foam[k - nx] * scale[k - nx] : inflow[i])
          if (t < 0) gain -= t * foam[k + nx] * scale[k + nx]
          next = own * (1 - out) + k0 * gain
          // Breaking: strong convergence in a deep enough sheet entrains air.
          const div = (r - l + t - d) * inv, depth = h[k]
          const speed = Math.abs(l + r) + Math.abs(d + t)
          let source = 0
          if (depth > .004) source += breaking * Math.max(0, -div - .55) * Math.min(1, depth / .03)
          source += stir * near[k] * Math.max(0, .5 * speed - .3)
          next += dt * source * (1.9 - next)
        }
        next *= h[k] > wetDepth ? decayWet : decayDry
        next -= dt * .06 * next * next
        foamN[k] = next < 0 ? 0 : next > 1.9 ? 1.9 : next
      }
    }
    const s = foam; foam = foamN; foamN = s
  }

  // Advect two short-lived charts. Reset only the chart whose weight is
  // zero. The active chart stays close to the current flow even where an
  // incoming bore runs into the preceding backwash. This bounds stretching
  // without dragging stretched bubbles backwards as a map relaxes.
  function material() {
    const span = dt * chartStride
    const k0 = span * inv
    const resetA = tick % period === 0, resetB = (tick + period / 2) % period === 0
    for (let j = 0; j < nz; j++) {
      const fr = j * N1
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, a0 = k * 2
        // The closed face towards dry sand must not halve the speed of a
        // front. Otherwise the edge overruns its own foam.
        const uc = carry(u[fr + i], u[fr + i + 1], i ? h[k - 1] : 1, i + 1 < nx ? h[k + 1] : 1)
        let wc = carry(w[k], w[k + nx], j ? h[k - nx] : 1, j + 1 < nz ? h[k + nx] : 1)
        if (roller && j > 1 && j < nz - 2) {
          const S = k - 2 * nx, N = k + 2 * nx, hS = h[S], hN = h[N]
          const wS = .5 * (w[S] + w[S + nx]), wN = .5 * (w[N] + w[N + nx])
          const eS = hS > dryDepth ? b[S] + hS : b[k], eN = hN > dryDepth ? b[N] + hN : b[k]
          wc = rollerSpeed(eS - eN, hS * wS - hN * wN, eS > eN ? wS : wN, eS > eN ? wN : wS, wc)
        }
        // Dry sand borrows the material of the sheet beside it, so a newly
        // wetted cell continues the pattern. Nothing shows it before.
        if (h[k] <= filmDepth) {
          const e = i + 1 < nx ? h[k + 1] : 0, o = i ? h[k - 1] : 0, n1 = j + 1 < nz ? h[k + nx] : 0, s1 = j ? h[k - nx] : 0
          const sum = e + o + n1 + s1
          if (sum > filmDepth) {
            for (let c = 0; c < 2; c++) {
              const from = A => ((e ? e * A[a0 + 2 + c] : 0) + (o ? o * A[a0 - 2 + c] : 0) +
                (n1 ? n1 * A[a0 + 2 * nx + c] : 0) + (s1 ? s1 * A[a0 - 2 * nx + c] : 0)) / sum
              DN[a0 + c] = resetA ? 0 : from(D)
              BN[a0 + c] = resetB ? 0 : from(B)
            }
            continue
          }
        }
        // A stranded patch stops in place. Reset only the invisible
        // chart at its scheduled zero weight, never both on drying.
        const px = Math.max(0, Math.min(nx - 1, i - uc * k0))
        const pz = Math.max(0, Math.min(nz - 1, j - wc * k0))
        const a = Math.min(nx - 2, Math.floor(px)), c = Math.min(nz - 2, Math.floor(pz)), fx = px - a, fz = pz - c
        const q = 2 * (c * nx + a), q2 = q + 2 * nx
        const w00 = (1 - fx) * (1 - fz), w10 = fx * (1 - fz), w01 = (1 - fx) * fz, w11 = fx * fz
        const dx = uc * span, dz = wc * span
        DN[a0] = resetA ? 0 : D[q]*w00 + D[q+2]*w10 + D[q2]*w01 + D[q2+2]*w11 - dx
        DN[a0+1] = resetA ? 0 : D[q+1]*w00 + D[q+3]*w10 + D[q2+1]*w01 + D[q2+3]*w11 - dz
        BN[a0] = resetB ? 0 : B[q]*w00 + B[q+2]*w10 + B[q2]*w01 + B[q2+2]*w11 - dx
        BN[a0+1] = resetB ? 0 : B[q+1]*w00 + B[q+3]*w10 + B[q2+1]*w01 + B[q2+3]*w11 - dz
      }
    }
    const s = D; D = DN; DN = s
    const t = B; B = BN; BN = t
  }

  // A bore is hardly wider than one cell. Drawn straight from the cells it
  // waits while a cell fills and then skips to the next, a dozen times a
  // second. Two short low passes of each cell over about the time of one
  // crossing turn these steps into an even motion. Only the picture lags.
  function ease() {
    const s = viewN; viewN = view; view = s
    for (let k = 0, q = 0; k < n; k++, q += 4) {
      const d = viewN[q] + settle * (h[k] - viewN[q]), a = viewN[q + 2] + settle * (foam[k] - viewN[q + 2])
      view[q] = d
      view[q + 1] = viewN[q + 1] + settle * (d - viewN[q + 1])
      view[q + 2] = a
      view[q + 3] = viewN[q + 3] + settle * (a - viewN[q + 3])
    }
  }

  function memory(span) {
    for (let k = 0; k < n; k++) {
      const h = view[4 * k + 1]
      if (h > wetDepth) {
        age[k] = 0; wet[k] = 1 - (1 - wet[k]) * wetting; sheen[k] = 1
        const top = b[k] + h
        if (top > crest[k]) crest[k] = top
      } else {
        const a = age[k] += span
        wet[k] = Math.max(damp[k], Math.exp(-a / life[k]))
        sheen[k] = a < 6 ? Math.exp(-a / .85) : 0
        crest[k] = Math.max(b[k], crest[k] - .02 * span)
      }
    }
  }

  function step() {
    const t = origin + tick * dt
    momentum(t)
    continuity()
    transport()
    tick++
    if (tick % chartStride === 0) material()
    ease()
    steps++
    if (tick % 2 === 0) memory(2 * dt)
  }

  function reset() {
    origin = 0
    fraction = 1
    if (!snapshot) {
      initial()
      while (tick < warmTicks) step()
      snapshot = { tick, view: view.slice(), h: h.slice(), u: u.slice(), w: w.slice(), foam: foam.slice(), D: D.slice(), B: B.slice(),
        wet: wet.slice(), sheen: sheen.slice(), crest: crest.slice(), age: age.slice() }
    } else {
      tick = snapshot.tick
      view.set(snapshot.view); viewN.set(view)
      h.set(snapshot.h); u.set(snapshot.u); w.set(snapshot.w); foam.set(snapshot.foam); D.set(snapshot.D); B.set(snapshot.B)
      wet.set(snapshot.wet); sheen.set(snapshot.sheen); crest.set(snapshot.crest); age.set(snapshot.age)
    }
  }
  reset()

  /** Advance to display time t (s). Earlier times restart from the warm state. */
  function advance(t) {
    const goal = swashGoal(t, rate, origin, warmTicks, tick)
    if (goal.reset) reset()
    if (tick < goal.target) {
      while (tick+1 < goal.target) step()
      step()
    }
    fraction = displayFraction(t,rate,origin,warmTicks,tick)
    return tick
  }

  // Large time jumps in an interactive host need not replay hours of
  // spent foam. Rebuild only the configured physical warm-up window.
  function primeAt(t) {
    origin=swashTick(t, rate)/rate
    fraction=1
    initial()
    while(tick<warmTicks)step()
    return tick
  }

  function measure(out) { return domain.measure(h, foam, u, w, origin + tick * dt - warm, out) }

  /** Bilinear water depth at (x,z), metres. */
  function depthAt(x, z) {
    const px = Math.min(nx - 1.0001, Math.max(0, (x - minX) / cell - .5)), pz = Math.min(nz - 1.0001, Math.max(0, (z - minZ) / cell - .5))
    const i = Math.floor(px), j = Math.floor(pz), fx = px - i, fz = pz - j, k = j * nx + i
    return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fz) + (h[k + nx] * (1 - fx) + h[k + nx + 1] * fx) * fz
  }

  /**
   * Pack the state for a shader, RGBA per cell:
   *  flow   - continuous film height, depth, u, w
   *  memory - foam, wetness, sheen, crest
   *  coords - material offsets x,z for charts A and B
   */
  function pack(flow, mem, coords) {
    const old = 1-fraction
    const priorChart = tick % chartStride === 0 ? old : 0
    const waterAt = k => view[4*k+1]*fraction + viewN[4*k+1]*old
    for (let j = 0; j < nz; j++) {
      const fr = j * N1
      for (let i = 0; i < nx; i++) {
        const k = j*nx+i, q = 4*k, f = fr+i
        const d = waterAt(k)
        // Extend just below dry sand. A dry boulder must not lift the
        // interpolated waterline to its crown. Match compute-shader.js.
        const dry = Math.max(0,1-d/.003)
        let surface = b[k]+d
        if (b[k] > sand[k]+.0001) {
          // Interpolate around the crown using the surrounding sheet, even
          // when a thin layer on top of the rock has already drained.
          const support = Math.max(2*d, i ? waterAt(k-1) : 0, i+1<nx ? waterAt(k+1) : 0,
            j ? waterAt(k-nx) : 0, j+1<nz ? waterAt(k+nx) : 0)
          surface = Math.min(surface,sand[k]+support)
        }
        flow[q] = surface - .003*dry*dry
        flow[q + 1] = d
        flow[q + 2] = .5*((u[f]+u[f+1])*fraction + (uN[f]+uN[f+1])*old)
        flow[q + 3] = .5*((w[k]+w[k+nx])*fraction + (wN[k]+wN[k+nx])*old)
        mem[q] = view[q+3]*fraction + viewN[q+3]*old
        mem[q + 1] = wet[k]
        mem[q + 2] = sheen[k]
        mem[q + 3] = crest[k]
        const a = 2*k
        coords[q] = D[a] + priorChart*(DN[a]-D[a])
        coords[q+1] = D[a+1] + priorChart*(DN[a+1]-D[a+1])
        coords[q+2] = B[a] + priorChart*(BN[a]-B[a])
        coords[q+3] = B[a+1] + priorChart*(BN[a+1]-B[a+1])
      }
    }
  }

  return {
    backend: 'cpu', nx, nz, cell, minX, maxX, minZ, maxZ, rate, warm, level, shore,
    get bed() { return b }, get depth() { return h }, get foam() { return foam }, get offset() { return D }, get secondOffset() { return B },
    get blend() { return .5 - .5 * Math.cos(2 * Math.PI * (tick % period) / period) },
    get displayClock() { return origin + (tick - 1 + fraction)*dt },
    get displayBlend() { return .5 - .5*Math.cos(2*Math.PI*((tick-1+fraction)%period)/period) },
    get u() { return u }, get w() { return w }, wet, sheen, crest,
    get time() { return origin + tick * dt - warm }, get clock() { return origin + tick * dt }, get tick() { return tick }, get steps() { return steps },
    advance, primeAt, reset, measure, depthAt, pack,
    // The preceding tick and its share in the picture, for other packers.
    get fraction() { return fraction }, get chartFraction() { return tick % chartStride === 0 ? fraction : 1 },
    // Depth and foam as drawn: entries 1 and 3 of four per cell.
    glide, get view() { return view }, get previousView() { return viewN }, get previousW() { return wN },
    get previousOffset() { return DN }, get previousSecondOffset() { return BN },
    get bytes() {
      return [view, viewN, b, sand, h, u, w, uN, wN, hu, hw, scale, foam, foamN, D, DN, B, BN, wet, sheen, crest, age, sink, near, life, damp]
        .reduce((s, a) => s + a.byteLength, 0) * (snapshot ? 1.6 : 1)
    }
  }
}
