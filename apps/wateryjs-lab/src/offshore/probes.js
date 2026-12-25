// Synchronous CPU ocean buoyancy adapter over the first Fourier band of
// createOceanSpectrum. Reconstructs displacement, orbital velocity and surface
// gradients with allocation-free packed 2D IFFTs once per tick, then serves
// O(1) periodic bicubic samples with safeguarded horizontal inversion.
import { createFFT } from '../lagoon/fft.js'
import { oceanConjugate, oceanPressure } from './spectrum.js'

const finite = Number.isFinite

// Periodic Catmull-Rom bicubic interpolation on an n x n row-major grid.
function bicubic(F, r0, r1, r2, r3, c0, c1, c2, c3, wx0, wx1, wx2, wx3, wz0, wz1, wz2, wz3) {
  return (
    wz0 * (wx0 * F[r0 + c0] + wx1 * F[r0 + c1] + wx2 * F[r0 + c2] + wx3 * F[r0 + c3]) +
    wz1 * (wx0 * F[r1 + c0] + wx1 * F[r1 + c1] + wx2 * F[r1 + c2] + wx3 * F[r1 + c3]) +
    wz2 * (wx0 * F[r2 + c0] + wx1 * F[r2 + c1] + wx2 * F[r2 + c2] + wx3 * F[r2 + c3]) +
    wz3 * (wx0 * F[r3 + c0] + wx1 * F[r3 + c1] + wx2 * F[r3 + c2] + wx3 * F[r3 + c3])
  )
}

function makeSlot(area) {
  return {
    t: NaN, wind: NaN, swell: NaN, weights: null,
    dx: new Float64Array(area), dz: new Float64Array(area),
    h: new Float64Array(area), vy: new Float64Array(area),
    vx: new Float64Array(area), vz: new Float64Array(area),
    hx: new Float64Array(area), hz: new Float64Array(area),
    xx: new Float64Array(area), zz: new Float64Array(area),
    xz: new Float64Array(area), cross: new Float64Array(area), grids: 0
  }
}

/**
 * Create a fast synchronous sea adapter backed by cropped band-0 packed IFFTs.
 * Compatible with createHullDynamics and createHullContact.
 */
export function createOceanProbes(spectrum, { n, windGain = 1, swellGain = 1 } = {}) {
  if (!spectrum?.modes || !spectrum?.lengths || !spectrum?.flow || !spectrum?.stats ||
    !Number.isInteger(spectrum.n) || spectrum.n < 8 || (spectrum.n & (spectrum.n - 1))) {
    throw new TypeError('Expected a spectrum from createOceanSpectrum')
  }
  const N = spectrum.n
  if (n === undefined) n = Math.min(64, N)
  if (!Number.isInteger(n) || n < 4 || n > N || (n & (n - 1))) {
    throw new RangeError('Probe grid size must be a power of two <= spectrum.n')
  }
  if (!finite(windGain) || !finite(swellGain) || windGain < 0 || swellGain < 0) {
    throw new RangeError('Invalid probe gains')
  }

  const L = spectrum.lengths[0]
  const invCell = n / L
  const mask = n - 1
  const area = n * n
  const half = n >> 1
  const halfN = N >> 1
  const N2 = N * N
  const modes = spectrum.modes
  const flow = Float64Array.from(spectrum.flow)
  const compression = spectrum.stats.compression
  const fft = createFFT(n)

  // Crop band 0 strictly inside (-n/2, n/2) in both axes so every kept mode
  // retains its exact conjugate and Nyquist aliasing cannot leak imaginary parts.
  // Amplitudes are never renormalized; omitted energy is tracked in quadratic form.
  const keptSrc = [], keptDst = []
  const rowMask = new Uint8Array(n)
  let keptA = 0, keptB = 0, keptC = 0
  let omitA = 0, omitB = 0, omitC = 0
  let band0OmitA = 0, band0OmitB = 0, band0OmitC = 0
  let omittedCount = 0

  for (let sj = 0; sj < N; sj++) {
    const sz = sj < halfN ? sj : sj - N
    for (let si = 0; si < N; si++) {
      const sx = si < halfN ? si : si - N
      const src = sj * N + si, p = src * 8
      if (!(modes[p + 7] > 0)) continue
      const a0 = modes[p], b0 = modes[p + 1], a1 = modes[p + 2], b1 = modes[p + 3]
      const qa = 2 * (a0 * a0 + b0 * b0)
      const qb = 2 * (a1 * a1 + b1 * b1)
      const qc = 4 * (a0 * a1 + b0 * b1)
      if (Math.abs(sx) < half && Math.abs(sz) < half) {
        const di = sx < 0 ? sx + n : sx
        const dj = sz < 0 ? sz + n : sz
        keptSrc.push(src)
        keptDst.push(dj * n + di)
        rowMask[dj] = 1
        keptA += qa; keptB += qb; keptC += qc
      } else {
        band0OmitA += qa; band0OmitB += qb; band0OmitC += qc
        omitA += qa; omitB += qb; omitC += qc
        omittedCount++
      }
    }
  }
  // Account for omitted higher-frequency bands (bands 1 and 2) in omitted RMS.
  for (let src = N2; src < 3 * N2; src++) {
    const p = src * 8
    if (!(modes[p + 7] > 0)) continue
    const a0 = modes[p], b0 = modes[p + 1], a1 = modes[p + 2], b1 = modes[p + 3]
    omitA += 2 * (a0 * a0 + b0 * b0)
    omitB += 2 * (a1 * a1 + b1 * b1)
    omitC += 4 * (a0 * a1 + b0 * b1)
    omittedCount++
  }

  const activeCount = keptSrc.length
  const dstIdx = new Uint32Array(activeCount)
  const conj = new Int32Array(activeCount)
  const a0Arr = new Float64Array(activeCount), b0Arr = new Float64Array(activeCount)
  const a1Arr = new Float64Array(activeCount), b1Arr = new Float64Array(activeCount)
  const wEnc = new Float64Array(activeCount), omega = new Float64Array(activeCount)
  const uArr = new Float64Array(activeCount), vArr = new Float64Array(activeCount)
  const kArr = new Float64Array(activeCount)

  const gridToMode = new Int32Array(area).fill(-1)
  for (let m = 0; m < activeCount; m++) {
    const p = keptSrc[m] * 8, dst = keptDst[m]
    const ux = modes[p + 5], vz = modes[p + 6], k = modes[p + 7]
    dstIdx[m] = dst
    gridToMode[dst] = m
    a0Arr[m] = modes[p]; b0Arr[m] = modes[p + 1]
    a1Arr[m] = modes[p + 2]; b1Arr[m] = modes[p + 3]
    wEnc[m] = modes[p + 4]
    // Intrinsic frequency governs orbital velocity; encounter frequency governs phase.
    omega[m] = modes[p + 4] - k * (flow[0] * ux + flow[1] * vz)
    uArr[m] = ux; vArr[m] = vz; kArr[m] = k
  }
  for (let m = 0; m < activeCount; m++) {
    conj[m] = gridToMode[oceanConjugate(dstIdx[m], n)]
  }

  // Fixed scratch buffers and two cached grids: surface (unattenuated) + one depth.
  const zr = new Float64Array(activeCount), zi = new Float64Array(activeCount)
  const surfaceSlot = makeSlot(area)
  const subSlot = makeSlot(area)

  let wind = windGain, swell = swellGain
  let transforms = 0, ticks = 0

  // Surface and submerged queries at the same tick share phase. Cache
  // only sin/cos so arbitrary attenuation weights keep their rounding.
  const cosT = new Float64Array(activeCount), sinT = new Float64Array(activeCount)
  let phaseTime = NaN
  function reconstruct(slot, t, weights) {
    if(t !== phaseTime){
      for(let m = 0; m < activeCount; m++){
        const th = wEnc[m] * t
        cosT[m] = Math.cos(th)
        sinT[m] = Math.sin(th)
      }
      phaseTime = t
    }
    for (let m = 0; m < activeCount; m++) {
      const g = weights ? weights[m] : 1
      const ar = (a0Arr[m] * swell + a1Arr[m] * wind) * g
      const ai = (b0Arr[m] * swell + b1Arr[m] * wind) * g
      const cs = cosT[m], sn = sinT[m]
      zr[m] = ar * cs + ai * sn
      zi[m] = ai * cs - ar * sn
    }

    const { dx, dz, h, vy, hx, hz, xx, zz } = slot
    dx.fill(0); dz.fill(0); h.fill(0); vy.fill(0)
    // Keep X,Y and P,Q in the four untransformed gradient arrays.
    // Inactive bins are still zero unless a full IFFT has used them.
    if(slot.grids===6){ hx.fill(0); hz.fill(0); xx.fill(0); zz.fill(0) }

    // Pack 11 real Hermitian fields into 6 complex IFFTs.
    // H = Z(k) + Z*(-k) drives displacement and slopes;
    // D = Z(k) - Z*(-k) drives intrinsic orbital velocity.
    for (let m = 0; m < activeCount; m++) {
      const idx = dstIdx[m], q = conj[m]
      const zpr = zr[m], zpi = zi[m]
      const zqr = q >= 0 ? zr[q] : 0, zqi = q >= 0 ? zi[q] : 0
      const X = zpr + zqr, Y = zpi - zqi
      const P = zpr - zqr, Q = zpi + zqi
      const ux = uArr[m], uz = vArr[m], wm = omega[m]
      dx[idx] = -compression * (ux * Y + uz * X)
      dz[idx] = compression * (ux * X - uz * Y)
      h[idx] = X + wm * P
      vy[idx] = Y + wm * Q
      hx[idx] = X; hz[idx] = Y
      xx[idx] = P; zz[idx] = Q
    }

    fft.grid(dx, dz, rowMask)
    fft.grid(h, vy, rowMask)
    slot.grids = 2
    slot.t = t; slot.wind = wind; slot.swell = swell; slot.weights = weights
    transforms += 2
    ticks++
  }

  // Buoyancy needs only heave and vertical speed after inversion (two
  // transforms). Impact needs horizontal velocity as well. Keep the
  // other Fourier grids intact until an actual slope query arrives.
  function ensureSlot(t, weights, grids=6) {
    if (weights != null && (!(ArrayBuffer.isView(weights) || Array.isArray(weights)) || weights.length !== activeCount)) {
      throw new RangeError('Invalid attenuation weights')
    }
    const slot = weights == null ? surfaceSlot : subSlot
    if (slot.t !== t || slot.wind !== wind || slot.swell !== swell || slot.weights !== weights) reconstruct(slot, t, weights)
    if (grids > 2 && slot.grids < 3) {
      const {vx,vz,xx,zz}=slot
      vx.fill(0);vz.fill(0)
      for(let m=0;m<activeCount;m++){
        const idx=dstIdx[m],P=xx[idx],Q=zz[idx],cw=compression*omega[m]
        vx[idx]=cw*(uArr[m]*P-vArr[m]*Q)
        vz[idx]=cw*(uArr[m]*Q+vArr[m]*P)
      }
      fft.grid(vx, vz, rowMask)
      slot.grids=3
      transforms++
    }
    if (grids > 3 && slot.grids < 6) {
      const {hx,hz,xx,zz,xz,cross}=slot
      xz.fill(0);cross.fill(0)
      for(let m=0;m<activeCount;m++){
        const idx=dstIdx[m],X=hx[idx],Y=hz[idx],km=kArr[m],ck=compression*km
        const ux=uArr[m],uz=vArr[m],uv=ux*uz,u2=ux*ux,v2=uz*uz
        hx[idx]=-km*(ux*Y+uz*X)
        hz[idx]=km*(ux*X-uz*Y)
        xx[idx]=-ck*(u2*X-v2*Y)
        zz[idx]=-ck*(u2*Y+v2*X)
        xz[idx]=-ck*uv*X
        cross[idx]=-ck*uv*Y
      }
      fft.grid(hx, hz, rowMask)
      fft.grid(slot.xx, slot.zz, rowMask)
      fft.grid(slot.xz, slot.cross, rowMask)
      slot.grids=6
      transforms+=3
    }
    return slot
  }

  // Reusable bicubic stencil state to keep sample/displace allocation-free.
  let r0 = 0, r1 = 0, r2 = 0, r3 = 0
  let c0 = 0, c1 = 0, c2 = 0, c3 = 0
  let wx0 = 0, wx1 = 0, wx2 = 0, wx3 = 0
  let wz0 = 0, wz1 = 0, wz2 = 0, wz3 = 0
  let dx0,dx1,dx2,dx3
  let sfx = 0, sfx2 = 0, sfz = 0, sfz2 = 0

  function wrapped(x) {
    if (x >= 0 && x < L) return x
    x %= L
    if (x < 0) x += L
    return x >= L ? 0 : x
  }

  function setStencil(rx, rz) {
    const gx = wrapped(rx) * invCell, gz = wrapped(rz) * invCell
    const ix = Math.floor(gx), iz = Math.floor(gz)
    const fx = gx - ix, fz = gz - iz
    const fx2 = fx * fx, fx3 = fx2 * fx
    const fz2 = fz * fz, fz3 = fz2 * fz
    sfx = fx; sfx2 = fx2; sfz = fz; sfz2 = fz2
    wx0 = -0.5 * fx + fx2 - 0.5 * fx3
    wx1 = 1 - 2.5 * fx2 + 1.5 * fx3
    wx2 = 0.5 * fx + 2 * fx2 - 1.5 * fx3
    wx3 = -0.5 * fx2 + 0.5 * fx3
    wz0 = -0.5 * fz + fz2 - 0.5 * fz3
    wz1 = 1 - 2.5 * fz2 + 1.5 * fz3
    wz2 = 0.5 * fz + 2 * fz2 - 1.5 * fz3
    wz3 = -0.5 * fz2 + 0.5 * fz3
    c0 = (ix - 1) & mask; c1 = ix & mask; c2 = (ix + 1) & mask; c3 = (ix + 2) & mask
    r0 = ((iz - 1) & mask) * n; r1 = (iz & mask) * n; r2 = ((iz + 1) & mask) * n; r3 = ((iz + 2) & mask) * n
  }

  function evalField(F) {
    return bicubic(F, r0, r1, r2, r3, c0, c1, c2, c3, wx0, wx1, wx2, wx3, wz0, wz1, wz2, wz3)
  }

  const displaceScratch = {}
  function derivativeX(field) {
    return bicubic(field, r0, r1, r2, r3, c0, c1, c2, c3, dx0, dx1, dx2, dx3, wz0, wz1, wz2, wz3)
  }
  function displace(x0, z0, t, out = displaceScratch, weights = null) {
    if (!finite(x0) || !finite(z0) || !finite(t)) throw new RangeError('Invalid sea sample')
    const slot = ensureSlot(t, weights)
    setStencil(x0, z0)
    const dx = evalField(slot.dx), dz = evalField(slot.dz), y = evalField(slot.h)
    const hx = evalField(slot.hx), hz = evalField(slot.hz)
    const xx = evalField(slot.xx), zz = evalField(slot.zz), xz = evalField(slot.xz)
    const nx = hz * xz - hx * (1 + zz), ny = (1 + xx) * (1 + zz) - xz * xz, nz = hx * xz - hz * (1 + xx)
    const len = Math.hypot(nx, ny, nz) || 1
    out.x0 = x0; out.z0 = z0
    out.dx = dx; out.dz = dz
    out.x = x0 + dx; out.y = y; out.z = z0 + dz; out.height = y
    out.vx = evalField(slot.vx) + flow[0]
    out.vy = evalField(slot.vy)
    out.vz = evalField(slot.vz) + flow[1]
    out.hx = hx; out.hz = hz; out.xx = xx; out.zz = zz; out.xz = xz
    out.jacobian = ny; out.nx = nx / len; out.ny = ny / len; out.nz = nz / len
    return out
  }

  function sample(x, z, t, out = {}, { weights = null, iterations = 6, channels } = {}) {
    if (!finite(x) || !finite(z) || !finite(t) || !Number.isInteger(iterations) || iterations < 0 || iterations > 32) {
      throw new RangeError('Invalid sea sample')
    }
    const grids=channels==='heave'?2:channels==='motion'?3:6
    const slot = ensureSlot(t, weights, grids)
    // Reduce world origin modulo L before iterating so offsets stay full precision
    // even when |x|, |z| >> L.
    const bx = wrapped(x), bz = wrapped(z)
    const dxGrid = slot.dx, dzGrid = slot.dz
    let ox = 0, oz = 0, bestOx = 0, bestOz = 0, bestErr = Infinity
    let bestDx = 0, bestDz = 0
    let atBest = false

    for (let j = 0; j <= iterations; j++) {
      setStencil(bx + ox, bz + oz)
      // Reuse the four X-weighted row sums per displacement component for both
      // value evaluation and d/dz so Newton avoids two full bicubic lookups.
      const x0 = wx0 * dxGrid[r0 + c0] + wx1 * dxGrid[r0 + c1] + wx2 * dxGrid[r0 + c2] + wx3 * dxGrid[r0 + c3]
      const x1 = wx0 * dxGrid[r1 + c0] + wx1 * dxGrid[r1 + c1] + wx2 * dxGrid[r1 + c2] + wx3 * dxGrid[r1 + c3]
      const x2 = wx0 * dxGrid[r2 + c0] + wx1 * dxGrid[r2 + c1] + wx2 * dxGrid[r2 + c2] + wx3 * dxGrid[r2 + c3]
      const x3 = wx0 * dxGrid[r3 + c0] + wx1 * dxGrid[r3 + c1] + wx2 * dxGrid[r3 + c2] + wx3 * dxGrid[r3 + c3]
      const ddx = wz0 * x0 + wz1 * x1 + wz2 * x2 + wz3 * x3

      const z0 = wx0 * dzGrid[r0 + c0] + wx1 * dzGrid[r0 + c1] + wx2 * dzGrid[r0 + c2] + wx3 * dzGrid[r0 + c3]
      const z1 = wx0 * dzGrid[r1 + c0] + wx1 * dzGrid[r1 + c1] + wx2 * dzGrid[r1 + c2] + wx3 * dzGrid[r1 + c3]
      const z2 = wx0 * dzGrid[r2 + c0] + wx1 * dzGrid[r2 + c1] + wx2 * dzGrid[r2 + c2] + wx3 * dzGrid[r2 + c3]
      const z3 = wx0 * dzGrid[r3 + c0] + wx1 * dzGrid[r3 + c1] + wx2 * dzGrid[r3 + c2] + wx3 * dzGrid[r3 + c3]
      const ddz = wz0 * z0 + wz1 * z1 + wz2 * z2 + wz3 * z3

      const rx = ox + ddx, rz = oz + ddz
      const err = rx * rx + rz * rz
      if (err >= bestErr) {
        ox = (ox + bestOx) * 0.5; oz = (oz + bestOz) * 0.5
        atBest = false
        continue
      }
      bestOx = ox; bestOz = oz; bestErr = err
      bestDx = ddx; bestDz = ddz
      atBest = true
      if (err < 1e-22 || j === iterations) break
      // Derivatives of the interpolation kernel for the local grid Jacobian,
      // computed lazily only when a Newton step is actually taken.
      dx0 = (-0.5 + 2 * sfx - 1.5 * sfx2) * invCell; dx1 = (-5 * sfx + 4.5 * sfx2) * invCell
      dx2 = (0.5 + 4 * sfx - 4.5 * sfx2) * invCell; dx3 = (-sfx + 1.5 * sfx2) * invCell
      const dz0 = (-0.5 + 2 * sfz - 1.5 * sfz2) * invCell, dz1 = (-5 * sfz + 4.5 * sfz2) * invCell
      const dz2 = (0.5 + 4 * sfz - 4.5 * sfz2) * invCell, dz3 = (-sfz + 1.5 * sfz2) * invCell
      const dxx = derivativeX(dxGrid), dxz = dz0 * x0 + dz1 * x1 + dz2 * x2 + dz3 * x3
      const dzx = derivativeX(dzGrid), dzz = dz0 * z0 + dz1 * z1 + dz2 * z2 + dz3 * z3
      const jac = (1 + dxx) * (1 + dzz) - dxz * dzx
      const sx = jac > 0.09 ? ((1 + dzz) * rx - dxz * rz) / jac : rx
      const sz = jac > 0.09 ? ((1 + dxx) * rz - dzx * rx) / jac : rz
      const step = Math.min(1, Math.sqrt(6.25 * err / (sx * sx + sz * sz + 1e-18)))
      ox -= sx * step; oz -= sz * step
      atBest = false
    }

    if (!atBest) setStencil(bx + bestOx, bz + bestOz)
    if(grids<6){
      out.y=evalField(slot.h)
      out.vy=evalField(slot.vy)
      if(grids===3){
        out.vx=evalField(slot.vx)+flow[0]
        out.vz=evalField(slot.vz)+flow[1]
      }
      return out
    }
    const bestXx=evalField(slot.xx),bestZz=evalField(slot.zz),bestXz=evalField(slot.xz)
    const y = evalField(slot.h)
    const hx = evalField(slot.hx), hz = evalField(slot.hz)
    const nx = hz * bestXz - hx * (1 + bestZz)
    const ny = (1 + bestXx) * (1 + bestZz) - bestXz * bestXz
    const nz = hx * bestXz - hz * (1 + bestXx)
    const len = Math.hypot(nx, ny, nz) || 1

    out.x0 = x + bestOx; out.z0 = z + bestOz
    out.labelX = out.x0; out.labelZ = out.z0
    out.dx = bestDx; out.dz = bestDz
    out.x = x + (bestOx + bestDx); out.y = y; out.z = z + (bestOz + bestDz)
    out.height = y
    out.vx = evalField(slot.vx) + flow[0]
    out.vy = evalField(slot.vy)
    out.vz = evalField(slot.vz) + flow[1]
    out.hx = hx; out.hz = hz; out.xx = bestXx; out.zz = bestZz; out.xz = bestXz
    out.jacobian = ny; out.nx = nx / len; out.ny = ny / len; out.nz = nz / len
    out.residual = Math.sqrt(bestErr)
    return out
  }

  // The surface point that carries the rest position (x0, z0): no inversion,
  // two transforms. This is what the rendered grid does with its labels.
  function ride(x0, z0, t, out = {}) {
    if (!finite(x0) || !finite(z0) || !finite(t)) throw new RangeError('Invalid sea sample')
    const slot = ensureSlot(t, null, 2)
    setStencil(x0, z0)
    out.dx = evalField(slot.dx); out.dz = evalField(slot.dz); out.y = evalField(slot.h)
    return out
  }

  const heightScratch = {}, heaveOnly = {channels:'heave'}
  function heightAt(x, z, t) {
    return sample(x, z, t, heightScratch, heaveOnly).y
  }

  // Dynamic pressure attenuation with finite depth for each kept mode.
  function attenuation(depth) {
    if (!finite(depth)) throw new RangeError('Invalid attenuation depth')
    const d = Math.max(0, depth)
    const out = new Float64Array(activeCount)
    for (let m = 0; m < activeCount; m++) out[m] = oceanPressure(kArr[m],d,spectrum.depth)
    return out
  }

  function set({wind: w = wind, swell: s = swell} = {}) {
    if (!finite(w) || w < 0 || !finite(s) || s < 0) throw new RangeError('Invalid probe gains')
    wind = w; swell = s
  }

  function stats() {
    const keptVar = Math.max(0, keptA * swell * swell + keptB * wind * wind + keptC * swell * wind)
    const omitVar = Math.max(0, omitA * swell * swell + omitB * wind * wind + omitC * swell * wind)
    const b0OmitVar = Math.max(0, band0OmitA * swell * swell + band0OmitB * wind * wind + band0OmitC * swell * wind)
    return {
      n, length: L, cell: L / n,
      kept: activeCount, omitted: omittedCount,
      omittedRms: Math.sqrt(omitVar),
      omittedBand0Rms: Math.sqrt(b0OmitVar),
      significantHeight: 4 * Math.sqrt(keptVar),
      compression,
      wind, swell,
      transforms, ticks
    }
  }

  return {
    n, length: L, flow, spectrum,
    get windGain(){return wind}, get swellGain(){return swell},
    get scale(){return wind},
    set scale(v){
      if(!(v>=0&&v<=2&&finite(v)))throw RangeError('Invalid sea scale')
      wind=swell=v
    },
    displace, sample, ride, heightAt, attenuation, set, stats
  }
}
