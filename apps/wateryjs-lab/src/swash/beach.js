// Deterministic small cove in metres, Y up, +Z landward, still water at y=level.
// One bed function feeds both the rendered relief and the swash solver, so
// the film runs over exactly the ground that is drawn. Ripples and grain are
// sub-cell detail: `coarse` omits them, `bed` adds them.

const TAU = Math.PI * 2

export function lattice(seed, i, j) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b9)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

export function random(seed) {
  let s = (seed >>> 0) || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Smooth value noise in [0,1).
export function noise(seed, x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
  const a = lattice(seed, i, j), b = lattice(seed, i + 1, j)
  const c = lattice(seed, i, j + 1), d = lattice(seed, i + 1, j + 1)
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz
}

export function fbm(seed, x, z, octaves = 4) {
  let sum = 0, amp = .5, norm = 0
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(seed + o * 101, x, z)
    norm += amp
    amp *= .5
    x = x * 2.03 + 17.1
    z = z * 2.03 - 9.7
  }
  return sum / norm
}

const softplus = x => x > 24 ? x : Math.log1p(Math.exp(x))
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25 }

// Alongshore-uniform profile: steep nearshore step (waves break close in),
// gentler swash slope, berm, backshore; flatter far offshore.
function profileRaw(z) {
  return .058 * z - .042 * .35 * softplus(-(z + .3) / .35) - .038 * .35 * softplus((z - 3.1) / .35) +
    .04 * 2 * softplus(-(z + 8) / 2) + .05 * 3 * softplus((z - 9) / 3)
}
const offset = profileRaw(0)
export const profile = z => profileRaw(z) - offset

/**
 * Create the cove. All lengths in metres. `level` is still water.
 * Returns bed(x,z) with ripples, coarse(x,z) for the solver and the stones.
 */
export function createBeach({ seed = 0, level = 0 } = {}) {
  if (!Number.isFinite(seed) || !Number.isFinite(level)) throw new RangeError('Invalid beach seed or level')
  seed >>>= 0
  const rnd = random(seed ^ 0x5bd1e995)
  const bay = .04
  // The cove is a recess in a straight coast: the shoreline bends seaward
  // towards the headlands, then runs on and curves out slowly far away.
  const recess = x => bay * x * x / (1 + (x / 9) ** 2) + .002 * Math.max(0, Math.abs(x) - 20) ** 2
  const cusp = { spacing: 2.35 + .3 * rnd(), phase: rnd() * TAU, height: .011 }
  const runnels = [
    { x: -1.75 + .1 * (rnd() - .5), wobble: .2, freq: 1.25, phase: rnd() * TAU, width: .3, depth: .036, top: 2.25 },
    { x: 1.98 + .1 * (rnd() - .5), wobble: .16, freq: 1.55, phase: rnd() * TAU, width: .26, depth: .03, top: 2.0 }
  ]
  const hollows = [
    { x: .45 + .2 * (rnd() - .5), z: 1.62, rx: .32, rz: .19, depth: .048, rim: .041 },
    { x: -2.55 + .2 * (rnd() - .5), z: 1.25, rx: .42, rz: .25, depth: .032, rim: .028 },
    { x: 1.55, z: .95, rx: .26, rz: .18, depth: .022, rim: .02 }
  ]
  // Rocky headlands frame the cove. The right one stands closer.
  function headland(x, z) {
    // The points shelter small pockets and then fall below the shoal.
    // Avoid a straight bank extending into the view of open water.
    const warp = fbm(seed + 31, x * .91, z * .86, 4) - .5
    const joint = fbm(seed + 77, x * 3.1, z * 3.1, 3) - .5
    const crest = x > 0 ? 4.07 + .42 * Math.sin(z * 1.06 + .84) : 4.42 + .53 * Math.sin(z * 1.22)
    const shoulder = Math.abs(x) - crest + warp * .3
    return .28 + .079 * Math.min(1,z) + .11*Math.sin(1.43*z) + .8*warp + .31*joint
      - .8 * Math.max(0,.41-shoulder)**1.37 - .48*Math.max(0,shoulder-2.2)
      - .3*Math.max(0,-z-4)
  }
  function relief(x, z) {
    // Cusps fade above the berm and below the terrace.
    const band = smooth(-.4, .8, z) * (1 - smooth(2.6, 3.6, z))
    let y = cusp.height * Math.cos(TAU * x / cusp.spacing + cusp.phase) * band
    for (const r of runnels) {
      const c = r.x + r.wobble * Math.sin(z * r.freq + r.phase)
      const t = smooth(-1.0, -.2, z) * (1 - smooth(r.top - .6, r.top, z))
      y -= r.depth * t * Math.exp(-(((x - c) / r.width) ** 2))
    }
    for (const p of hollows) {
      const dx = (x - p.x + .028 * Math.sin(z * 17 + x * 5)) / p.rx, dz = (z - p.z + .025 * Math.sin(x * 13 + z * 5)) / p.rz
      y -= p.depth * Math.exp(-(dx * dx + dz * dz) * 1.6)
      // Seaward lip holds the pool on the slope.
      const lz = (dz + .95) / .55
      y += p.rim * Math.exp(-(lz * lz) - dx * dx * .7)
    }
    // Low bars and troughs off the step. Waves run faster over the deeper
    // water, so a bore arrives in lobes instead of along a ruler.
    const bars = smooth(-5.5, -3.6, z) * (1 - smooth(-.9, 0, z)) * (1 - smooth(3, 3.9, Math.abs(x)))
    if (bars > 0) {
      const bar = Math.sin(2.75 * x + .9 + .5 * Math.sin(.9 * z)) + .65 * Math.sin(4.3 * x + 2.2 - .3 * z)
      // Towards the right point the troughs are scoured deeper. The bars stay
      // low there, or their backs would dry out as mounds of sand.
      y += .042 * bars * (bar < 0 ? bar * (1 + 2 * smooth(-.4, .6, x)) : bar)
    }
    const scours = fbm(seed + 5, x * .55, z * .55, 3) - .5
    y += scours*.066*smooth(-3, 1, z)
    y += (fbm(seed + 45, x*2.7 + scours, z*1.52, 4) - .5) * .028 * smooth(-1,1.8,z)
    // The upper beach retains the steeper face of an earlier high tide.
    const lip = z - (1.91 + .23 * Math.sin(x * 2.45 + .85) + .11 * Math.sin(x * 6.27) + .23 * scours)
    y += .052 * Math.exp(-((lip / .165) ** 2)) * smooth(-.3,.32,x)
    return y
  }
  // Returns ground without grain; `rock` is 1 on the headlands.
  const part = { y: 0, rock: 0 }
  function terrainPart(x, z) {
    const near = x * x + z * z < 900
    let y = profile(z + recess(x)) + (near ? relief(x, z) : 0) + level
    // Backshore: low grey dunes well behind the berm, hills on far coasts.
    y += smooth(6.5, 16, z) * (1.3 + 1.4 * fbm(seed + 9, x * .08, z * .08, 3))
    const far = smooth(22, 75, Math.hypot(x, z + 8)) * smooth(-.2, 2.5, y - level)
    if (far > 0) y += far * (3 + 13 * fbm(seed + 13, x * .025, z * .025, 4))
    const rock = headland(x, z) + level
    const bank = smooth(3.35,4,x) * smooth(-4.3,-2.8,z) * (1-smooth(-1.75,-.24,z))
    const spur = -.34 + bank * (.72 - .24 * (x-4.36)**2 + .24 * (fbm(seed+98,x*2,z*2,4)-.5))
    part.y = smax(smax(y, rock, .45), spur + level, .09)
    part.rock = smooth(-.12, .2, Math.max(rock,spur+level) - y)
    return part
  }
  const terrain = (x, z) => terrainPart(x, z).y
  const stones = placeStones(seed, terrain, runnels, hollows)
  function coarse(x, z) {
    return terrain(x, z)
  }
  function fine(x, z) {
    // Wave ripples below the upper swash, swash marks and grain relief.
    const low = 1 - smooth(.6, 2.2, z)
    const warp = (noise(seed + 41, x * 1.7, z * 1.7) - .5) * .9
    const ripple = Math.sin(TAU * (z + warp * .12 + .05 * Math.sin(x * 1.9)) / .085 + noise(seed + 43, x * .8, z * .8) * 4)
    const active = smooth(.46, .74, noise(seed + 47, x * 2.2, z * 2.2))
    let y = .00125 * low * ripple * active
    for (const m of [1.95, 2.42, 2.78]) {
      const c = m + .07 * Math.sin(x * 1.3 + m * 5) + .04 * Math.sin(x * 3.7 + m)
      y += .0022 * Math.exp(-(((z - c) / .018) ** 2))
    }
    const braid = fbm(seed + 53, x * 3.5 + warp * .3, z * 1.56, 4)
    y += (braid - .5) * .012 + (noise(seed + 59, x * 16.4, z * 10.1) - .5) * .0018
    return y
  }
  // Full rendered ground; out.rock in [0,1] marks headland surface.
  function surface(x, z, out = {}) {
    const p = terrainPart(x, z)
    out.rock = p.rock
    out.y = p.y + (x * x + z * z < 400 ? fine(x, z) * (1 - p.rock) : 0)
    return out
  }
  const profileAt = (x, z) => profile(z + recess(x)) + level
  const scratch = {}
  const bed = (x, z) => surface(x, z, scratch).y
  // Still-water shoreline along z for a given x (first crossing from sea).
  function shoreline(x) {
    let z = -8, last = coarse(x, z) - level
    for (z = -8 + .02; z < 6; z += .02) {
      const d = coarse(x, z) - level
      if (last < 0 && d >= 0) return z - .02 * d / (d - last)
      last = d
    }
    return NaN
  }
  return { seed, level, bed, surface, coarse, fine, headland, stones, runnels, hollows, shoreline, profile, profileAt }
}

// Small independent stones, resting partly buried, never touching each other.
function placeStones(seed, ground, runnels, hollows) {
  const rnd = random(seed ^ 0x2545f491)
  const tones = [[.13, .132, .137], [.3, .285, .26], [.21, .206, .2], [.38, .36, .33], [.1, .102, .108]]
  const anchors = [
    { x: -.95, z: 1.32, r: .208, flat: .79, tone: 0 },
    { x: .8, z: 2.02, r: .127, flat: .77, tone: 2 },
    { x: .2, z: 1.12, r: .085, flat: .66, tone: 4 },
    { x: 1.3, z: 1.5, r: .07, flat: .6, tone: 1 },
    { x: -2.6, z: .35, r: .26, flat: .5, tone: 2 },
    { x: -.38, z: 2.36, r: .06, flat: .7, tone: 1 },
    { x: 2.95, z: .15, r: .388, flat: .89, tone: 2 },
    { x: 3.45, z: 1.35, r: .42, flat: .92, tone: 1 },
    { x: -3.55, z: -.6, r: .45, flat: .52, tone: 4 },
    { x: 1.05, z: -.35, r: .14, flat: .84, tone: 2 },
    { x: 3.62, z: -1.05, r: .62, flat: .92, tone: 1 },
    { x: 2.66, z: -1.38, r: .173, flat: .92, tone: 0 },
    { x: 2.7, z: .96, r: .163, flat: .8, tone: 1 },
    { x: 2.58, z: -1.69, r: .286, flat: .78, tone: 1 },
    { x: -1.17, z: .48, r: .16, flat: .8, tone: 1 },
    { x: .98, z: 1.82, r: .037, flat: .79, tone: 0 }
  ]
  const list = []
  const fits = (x, z, r) => list.every(s => Math.hypot(s.x - x, s.z - z) > (s.r + r) * 1.25 + .03) &&
    hollows.every(p => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) > 1.25) &&
    runnels.every(c => Math.abs(x - c.x - c.wobble * Math.sin(z * c.freq + c.phase)) > c.width + r * .7)
  const siltDepth = r => r > .23 ? .48 : .78
  function add(x, z, r, flat, tone) {
    const yaw = rnd() * TAU, stretch = .78 + .34 * rnd()
    const rx = r * Math.sqrt(stretch * 1.25), rz = r / Math.sqrt(stretch * 1.25), ry = r * flat
    const bury = siltDepth(r) * (.06 + .31 * rnd())
    const y = ground(x, z) - ry * bury
    const shape = (seed + list.length * 977) >>> 0
    list.push({ x, z, y, r, rx, ry, rz, yaw, tone: tones[tone % tones.length], shape, planes: wornPlanes(shape) })
  }
  for (const a of anchors) {
    const x = a.x + (rnd() - .5) * .12, z = a.z + (rnd() - .5) * .12
    if (fits(x, z, a.r)) add(x, z, a.r, a.flat, a.tone)
  }
  for (let tries = 0; tries < 400 && list.length < 55; tries++) {
    const x = -3.2 + 6.4 * rnd(), z = -.4 + 4.1 * rnd(), r = .008 + .04 * rnd() ** 2
    if (fits(x, z, r)) add(x, z, r, .45 + .3 * rnd(), Math.floor(rnd() * 5))
  }
  return list
}

// Four planes as normal and distance: one slants over the crown, the others
// flatten the flanks.
function wornPlanes(shape) {
  const rnd = random(shape ^ 0x6d2b79f5), planes = []
  for (let k = 0, a = rnd() * TAU; k < 4; k++, a += TAU * (.22 + .14 * rnd())) {
    const x = Math.cos(a), y = k ? .05 + .5 * rnd() : 1.2 + .8 * rnd(), z = Math.sin(a), l = Math.hypot(x, y, z)
    planes.push(x / l, y / l, z / l, (k ? .83 : .79) + .09 * rnd())
  }
  return planes
}

/**
 * Radius of a tumbled stone along a unit direction: an ellipsoid with two
 * smooth lobes, a few soft worn planes and one broken bed.
 * Shared by the mesh and by the solver footprint.
 */
export function stoneRadius(stone, dx, dy, dz) {
  const s = stone.shape, big = stone.r > .12
  const a = Math.sin(dx * 2.1 + s * .001) * Math.cos(dz * 1.7 + s * .0007)
  const b = Math.sin(dx * 4.3 + dy * 3.1 + s * .0013) * .5
  let r = (big ? 1.09 : 1.04) * (1 + .091*a + .08*b - .06*Math.max(0,-dy)**2)
  if (big) r *= 1 + .16 * (noise(s, 2.2*dx + 9, 2.2*dz + 1.7*dy + 9) - .5)
  const p = stone.planes
  for (let k = 0; k < p.length; k += 4) {
    const along = p[k]*dx + p[k+1]*dy + p[k+2]*dz, over = r * along - p[k+3]
    // Smooth minimum against the plane keeps its edge round.
    if (over > -.06) r -= .92 * (over > .06 ? over : (over + .06)**2 / .24) / Math.max(along, .3)
  }
  if (big) {
    // One flank has lost its upper bed; the step is worn round.
    const bed = r * (dy + .22*dx*p[0] - .2*dz) + .1 * noise(s, 3*dx + 40, 3*dz)
    r *= 1 - .09 * smooth(.27, .38, bed) * smooth(-.1, .5, dx*p[0] + dz*p[2])
  }
  return r
}

/** Height of the same star-shaped pebble used by the renderer. */
export function stoneTop(stone, x, z) {
  const dx = x - stone.x, dz = z - stone.z
  if (Math.abs(dx) > stone.r * 1.6 || Math.abs(dz) > stone.r * 1.6) return -Infinity
  const c = Math.cos(stone.yaw), s = Math.sin(stone.yaw)
  const lx = (dx * c + dz * s) / stone.rx, lz = (-dx * s + dz * c) / stone.rz
  const r2 = lx*lx + lz*lz
  let lo=0, hi=1.6
  if (r2>0 && Math.sqrt(r2)>stoneRadius(stone,lx/Math.sqrt(r2),0,lz/Math.sqrt(r2))) return -Infinity
  for (let i=0; i<10; i++) {
    const mid=.5*(lo+hi), len=Math.sqrt(r2+mid*mid)
    if (len>stoneRadius(stone,lx/len,mid/len,lz/len)) hi=mid
    else lo=mid
  }
  return stone.y + stone.ry*lo
}
