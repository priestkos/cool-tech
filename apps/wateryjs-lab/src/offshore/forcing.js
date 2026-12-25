import { oceanFrequency } from './spectrum.js'
import { clamp, smoothstep } from './random.js'

const g = 9.81
const finite = Number.isFinite
const I32_MIN = -2147483647
const I32_MAX = 2147483646

function nextPow2(v) {
  let p = 16
  while (p < v && p < 65536) p <<= 1
  return p
}

/**
 * Derive onshore wave-group forcing and shooting-phase arrival offsets from
 * the incoming travelling complex harmonics in createOceanSpectrum.
 *
 * Sign & phase convention (matching src/offshore/spectrum.js):
 * - Each mode has wavevector k*(u, v) and effective frequency w_eff = w + flow.k.
 * - Travelling phase is theta = k*(u*x + v*z) - w_eff*t, so crests propagate in
 *   the direction of +(u, v). For a coast in +Z, direction = [0, 1] selects
 *   modes with (u, v) . direction > directionCutoff and positive onshore group velocity.
 * - A positive demodulated phase shift (+Im(E)) delays crest arrival (+phaseOffset).
 */
export function createCoastalForcing({
  spectrum,
  boundaryZ = 0,
  shoreZ = 0,
  direction = [0, 1],
  period = 4.8,
  windGain = 1,
  swellGain = 1,
  directionCutoff = 0.1,
  maxModes = 96,
  stationStep = 1,
  timeStep = Math.min(1, Math.max(0.2, period * 0.125)),
  cacheSize = 4096,
  referenceHeight,
} = {}) {
  if (
    !spectrum || !spectrum.modes || spectrum.modes.length === 0 || (spectrum.modes.length & 7) !== 0 ||
    !finite(spectrum.depth) || spectrum.depth <= 0 ||
    !spectrum.flow || spectrum.flow.length !== 2 || !spectrum.flow.every(finite)
  ) {
    throw RangeError('Invalid ocean spectrum')
  }
  if (
    ![boundaryZ, shoreZ, period, windGain, swellGain, directionCutoff, stationStep, timeStep].every(finite) ||
    period <= 0 || windGain < 0 || swellGain < 0 ||
    directionCutoff < -1 || directionCutoff >= 1 ||
    stationStep <= 0 || timeStep <= 0 ||
    !Number.isInteger(maxModes) || maxModes <= 0 || maxModes > 4096 ||
    !Number.isInteger(cacheSize) || cacheSize < 16 ||
    (referenceHeight !== undefined && (!finite(referenceHeight) || referenceHeight <= 0)) ||
    !direction || direction.length !== 2 || !direction.every(finite)
  ) {
    throw RangeError('Invalid coastal forcing options')
  }

  const dirLen = Math.hypot(direction[0], direction[1])
  if (!(dirLen > 0)) throw RangeError('Invalid coast direction')
  const dirX = direction[0] / dirLen
  const dirZ = direction[1] / dirLen

  const { modes, depth, flow } = spectrum
  const flowDot = flow[0] * dirX + flow[1] * dirZ
  const taperHi = Math.min(1, directionCutoff + 0.15)

  // Scan spectrum modes once to filter onshore travelling harmonics and compute
  // exact incoming variance, finite-depth onshore group speed, and carrier means.
  const candidates = []
  let eligible = 0
  let totalVariance = 0
  let incomingVariance = 0
  let fluxSum = 0
  let omegaSum = 0
  let kxSum = 0
  let kzSum = 0

  for (let p = 0; p < modes.length; p += 8) {
    const k = modes[p + 7]
    if (!(k > 0)) continue

    const a = modes[p] * swellGain + modes[p + 2] * windGain
    const b = modes[p + 1] * swellGain + modes[p + 3] * windGain
    const amp2 = a * a + b * b
    if (!(amp2 > 0)) continue

    const modeVar = 2 * amp2
    totalVariance += modeVar

    const u = modes[p + 5]
    const v = modes[p + 6]
    const dot = u * dirX + v * dirZ
    if (dot <= directionCutoff) continue

    // Finite-depth intrinsic dispersion and group speed: cg = g*(f + kh*(1-f^2)) / (2*w)
    const w = oceanFrequency(k, depth)
    const kh = k * depth
    const f = Math.tanh(kh)
    const cg = w > 0 ? (g * (f + kh * (1 - f * f))) / (2 * w) : 0
    const cgn = cg * dot + flowDot
    if (!(cgn > 0)) continue

    // Smooth cutoff taper combined with sqrt(cos theta) energy-flux projection.
    const taper = taperHi > directionCutoff ? smoothstep(directionCutoff, taperHi, dot) : 1
    const weight = taper * Math.sqrt(Math.max(0, dot))
    if (!(weight > 0)) continue

    const weightedVar = modeVar * weight * weight
    const wEff = modes[p + 4]
    const kx = k * u
    const kz = k * v

    incomingVariance += weightedVar
    fluxSum += weightedVar * cgn
    omegaSum += weightedVar * wEff
    kxSum += weightedVar * kx
    kzSum += weightedVar * kz

    // Retain a bounded selection. An entire finer spectrum may have
    // over 100,000 coefficients, most too small to affect the boundary.
    eligible++
    if (candidates.length === maxModes && weightedVar <= candidates[maxModes-1].weightedVar) continue
    let lo = 0, hi = candidates.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (candidates[mid].weightedVar < weightedVar) hi = mid
      else lo = mid + 1
    }
    if (candidates.length === maxModes) candidates.pop()
    candidates.splice(lo, 0, { a, b, weight, weightedVar, kx, kz, wEff })
  }

  // Treat negligible directional leakage (<0.01% of sea energy) or zero energy as calm.
  const calm = !(incomingVariance > 1e-10) || (totalVariance > 0 && incomingVariance < totalVariance * 1e-4)
  const totalIncomingModes = calm ? 0 : eligible
  if (calm) {
    incomingVariance = 0
    fluxSum = 0
    omegaSum = 0
    kxSum = 0
    kzSum = 0
  }

  const meanGroupSpeed = calm ? 0 : fluxSum / incomingVariance
  const meanOmega = calm ? 0 : omegaSum / incomingVariance
  const meanKx = calm ? 0 : kxSum / incomingVariance
  const meanKz = calm ? 0 : kzSum / incomingVariance

  // Positive offshore-to-shore travel distance along coast normal.
  const travelDistance = Math.max(0, (shoreZ - boundaryZ) * dirZ)
  const travelTime = meanGroupSpeed > 0 ? travelDistance / meanGroupSpeed : 0

  // Keep the strongest incoming modes in flat SoA typed arrays for fast cache fills.
  let retainedCount = 0
  let retainedVariance = 0
  if (!calm) {
    retainedCount = Math.min(candidates.length, maxModes)
    for (let i = 0; i < retainedCount; i++) retainedVariance += candidates[i].weightedVar
  }

  const renorm = retainedVariance > 0 ? Math.sqrt(incomingVariance / retainedVariance) : 0
  const ampRe = new Float64Array(retainedCount)
  const ampIm = new Float64Array(retainedCount)
  const dkx = new Float64Array(retainedCount)
  const dkzZb = new Float64Array(retainedCount)
  const dw = new Float64Array(retainedCount)

  for (let i = 0; i < retainedCount; i++) {
    const m = candidates[i]
    const scale = 2 * m.weight * renorm
    ampRe[i] = m.a * scale
    ampIm[i] = m.b * scale
    dkx[i] = m.kx - meanKx
    dkzZb[i] = (m.kz - meanKz) * boundaryZ
    dw[i] = m.wEff - meanOmega
  }

  const nominalHs = spectrum.stats && finite(spectrum.stats.significantHeight)
    ? spectrum.stats.significantHeight
    : 4 * Math.sqrt(totalVariance)
  const refHs = referenceHeight !== undefined ? referenceHeight : Math.max(0.75, nominalHs)
  const invRefAmp = refHs > 0 ? (2 * Math.SQRT2) / refHs : 0
  const maxPhaseOffset = 0.1 * period
  const rmsEnvelope = Math.sqrt(2 * incomingVariance)
  const phaseEps = 0.25 * rmsEnvelope

  // Fixed-size 2-way set-associative station cache: bounded memory, zero hot-path
  // allocations, and identical values regardless of query order or eviction.
  const slots = nextPow2(cacheSize)
  const sets = slots >>> 1
  const setMask = sets - 1
  const slotX = new Int32Array(slots)
  const slotT = new Int32Array(slots)
  const slotValid = new Uint8Array(slots)
  const slotRe = new Float64Array(slots)
  const slotIm = new Float64Array(slots)
  const setVictim = new Uint8Array(sets)

  const invStationStep = 1 / stationStep
  const invTimeStep = 1 / timeStep

  // Scratch registers avoid allocating objects or arrays in the hot path.
  let outRe = 0
  let outIm = 0

  function sumModes(xs, ts) {
    let re = 0
    let im = 0
    for (let i = 0; i < retainedCount; i++) {
      const theta = dkx[i] * xs + dkzZb[i] - dw[i] * ts
      const c = Math.cos(theta)
      const s = Math.sin(theta)
      const ar = ampRe[i]
      const ai = ampIm[i]
      re += ar * c - ai * s
      im += ar * s + ai * c
    }
    outRe = re
    outIm = im
  }

  function fetchStation(ix, it) {
    let h = Math.imul(ix, 0x9e3779b1) ^ Math.imul(it, 0x85ebca77)
    h ^= h >>> 16
    h = Math.imul(h, 0x7feb352d)
    const set = (h ^ (h >>> 15)) & setMask
    const base = set << 1

    if (slotValid[base] && slotX[base] === ix && slotT[base] === it) return base
    const alt = base + 1
    if (slotValid[alt] && slotX[alt] === ix && slotT[alt] === it) return alt

    let dst
    if (!slotValid[base]) dst = base
    else if (!slotValid[alt]) dst = alt
    else {
      const v = setVictim[set]
      setVictim[set] = v ^ 1
      dst = base + v
    }

    sumModes(ix * stationStep, it * timeStep)
    slotX[dst] = ix
    slotT[dst] = it
    slotValid[dst] = 1
    slotRe[dst] = outRe
    slotIm[dst] = outIm
    return dst
  }

  let lastX, lastTime
  function sampleEnvelope(x, time) {
    if (x === lastX && time === lastTime) return
    lastX = x; lastTime = time
    const tb = time - travelTime
    const fx = x * invStationStep
    const ft = tb * invTimeStep
    const ix = Math.floor(fx)
    const it = Math.floor(ft)

    // Guard Int32 cache keys for extreme coordinates while preserving determinism.
    if (ix < I32_MIN || ix > I32_MAX || it < I32_MIN || it > I32_MAX) {
      sumModes(x, tb)
      return
    }

    const ux = fx - ix
    const ut = ft - it
    // Read each corner immediately so a same-set collision cannot overwrite an unread corner.
    const s00 = fetchStation(ix, it)
    const r00 = slotRe[s00]
    const i00 = slotIm[s00]
    const s10 = fetchStation(ix + 1, it)
    const r10 = slotRe[s10]
    const i10 = slotIm[s10]
    const s01 = fetchStation(ix, it + 1)
    const r01 = slotRe[s01]
    const i01 = slotIm[s01]
    const s11 = fetchStation(ix + 1, it + 1)
    const r11 = slotRe[s11]
    const i11 = slotIm[s11]

    const r0 = r00 + (r10 - r00) * ux
    const i0 = i00 + (i10 - i00) * ux
    const r1 = r01 + (r11 - r01) * ux
    const i1 = i01 + (i11 - i01) * ux

    outRe = r0 + (r1 - r0) * ut
    outIm = i0 + (i1 - i0) * ut
  }

  function incident(x, time, id) {
    if (!finite(x) || !finite(time)) throw RangeError('Invalid coastal forcing query')
    if (id !== undefined && !Number.isInteger(id)) throw RangeError('Invalid front ID')
    if (calm) return 0
    sampleEnvelope(x, time)
    return clamp(Math.hypot(outRe, outIm) * invRefAmp, 0, 1.3)
  }

  // Smooth quadrature projection of the demodulated complex envelope:
  // strictly bounded in (-0.1*period, +0.1*period) with no branch-cut/modulo seams.
  function phaseOffset(x, time, id) {
    if (!finite(x) || !finite(time)) throw RangeError('Invalid coastal forcing query')
    if (id !== undefined && !Number.isInteger(id)) throw RangeError('Invalid front ID')
    if (calm) return 0
    sampleEnvelope(x, time)
    const denom = Math.hypot(outRe, outIm, phaseEps)
    return denom > 0 ? maxPhaseOffset * (outIm / denom) : 0
  }

  const stats = {
    incomingModes: retainedCount,
    totalIncomingModes,
    incomingVariance,
    incomingHeight: 4 * Math.sqrt(incomingVariance),
    retainedVariance,
    groupSpeed: meanGroupSpeed,
    meanFrequency: meanOmega,
    meanWavenumber: [meanKx, meanKz],
    travelDistance,
    travelTime,
    depth,
    boundaryZ,
    shoreZ,
    direction: [dirX, dirZ],
    maxPhaseOffset,
    stationStep,
    timeStep,
    cacheSize: slots,
  }

  return { incident, phaseOffset, stats, period }
}
