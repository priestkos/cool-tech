// Grey stone channel opening into a wide lake. One continuous height field:
// a signed shore distance (channel ∪ lake, minus islands) drives the bed
// shelf and the land rise; jointed slabs from continuous F2−F1 crack
// distances break the banks (no categorical cell IDs in displacement).
// Loose stones are small separate instances placed without overlap.
import * as T from 'three'
import { boulder, stoneSkin } from '../boulder.js'
import { hash12, mulberry, smoothstep, valueNoise } from '../../src/skiff/waves.js'

export const lake = { cx: -10, cz: -128, ax: 122, az: 97 }
const islands = [{ x: -74, z: -178, r: 15, h: 7 }, { x: 52, z: -212, r: 22, h: 11 }, { x: -18, z: -232, r: 9, h: 4 }]

/** Channel centre line (x) at z: the gentle S the boat first follows. */
export function channelX(z) {
  const u = Math.min(1, Math.max(0, (22 - z) / 52))
  return 0.8 - 3.0 * Math.sin(Math.PI * u) + 0.9 * Math.sin(z * 0.031) * smoothstep(20, 60, z)
}
function channelHalf(z) { return 10.2 + 1.6 * Math.sin(z * 0.093 + 1.3) + 1.0 * Math.sin(z * 0.21) }

function fbm(x, z) { return 0.5 * valueNoise(x, z) + 0.28 * valueNoise(x * 2.03 + 7.1, z * 2.03 - 3.3) + 0.14 * valueNoise(x * 4.1 - 2.2, z * 4.1 + 9.4) + 0.08 * valueNoise(x * 8.3, z * 8.3) }

// Continuous crack distance of a rotated jittered lattice (F1, F2).
function cracks(x, z, size) {
  const c = 0.8829, s = 0.4695
  const u = (c * x - s * z) / size, v = (s * x + c * z) / size * 1.3
  const iu = Math.floor(u), iv = Math.floor(v)
  let f1 = 81, f2 = 81
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const a = iu + i, b = iv + j
    const px = a + 0.15 + 0.7 * hash12(a * 1.7, b * 3.1), pz = b + 0.15 + 0.7 * hash12(a * 5.3 + 11, b * 0.7 - 4)
    const d = (px - u) * (px - u) + (pz - v) * (pz - v)
    if (d < f1) { f2 = f1; f1 = d } else if (d < f2) f2 = d
  }
  return Math.sqrt(f2) - Math.sqrt(f1)
}

/** Signed distance into the water, metres (negative on land). */
export function shore(x, z) {
  const ch = channelHalf(z) - Math.abs(x - channelX(z))
  const inChannel = z > -60 ? ch : -99
  const ex = (x - lake.cx) / lake.ax, ez = (z - lake.cz) / lake.az
  const lk = (1 - Math.hypot(ex, ez)) * Math.min(lake.ax, lake.az)
  const k = 6, h = Math.max(k - Math.abs(inChannel - lk), 0) / k
  let d = Math.max(inChannel, lk) + h * h * k * 0.25
  for (const i of islands) d = Math.min(d, Math.hypot(x - i.x, z - i.z) - i.r)
  return d + 3.2 * (fbm(x / 11, z / 11) - 0.5) + 1.1 * (valueNoise(x / 3.4, z / 3.4) - 0.5)
}
/** Fraction of open lake (0 in the channel, 1 well inside the lake). */
export function lakeness(x, z) {
  const ex = (x - lake.cx) / lake.ax, ez = (z - lake.cz) / lake.az
  return smoothstep(0, 28, (1 - Math.hypot(ex, ez)) * Math.min(lake.ax, lake.az))
}

/** Ground height (m) and a material hint. */
export function ground(x, z, out = null) {
  const s = shore(x, z), open = lakeness(x, z)
  const bank = Math.exp(-(((s + 3) / 7) ** 2))
  let isle = 0
  for (const i of islands) isle += i.h * Math.exp(-((x - i.x) ** 2 + (z - i.z) ** 2) / (i.r * i.r) * 1.6)
  // Flat-topped slabs: a steep rise from the joint, then a plateau with a
  // slow tilt, finer secondary joints cut shallower. They only show at the
  // banks; the open bed and the far slopes save the search (under 0.1 mm).
  let crack = 1, slab = 0
  if (bank + isle > 1e-4) {
    const crack2 = cracks(x + 31, z - 17, 2.1)
    const tilt = 0.55 + 0.45 * valueNoise(x / 7, z / 7) + 0.12 * (valueNoise(x / 2.3 + 5, z / 2.3) - 0.5)
    crack = cracks(x, z, 4.6)
    slab = Math.pow(smoothstep(0.015, 0.16, crack), 0.45) * tilt * (0.82 + 0.18 * smoothstep(0.01, 0.1, crack2))
  }
  let h
  if (s >= 0) {
    const deep = 3.1 + 19 * open
    h = -(0.85 * (1 - Math.exp(-s / 1.3)) + (deep - 0.85) * smoothstep(1.2, 7 + 26 * open, s))
    h += 0.16 * (fbm(x / 2.6, z / 2.6) - 0.5) + 0.05 * (valueNoise(x * 1.4, z * 1.4) - 0.5)
  } else {
    const e = -s
    h = 0.32 * (1 - Math.exp(-e / 0.7)) + 1.3 * smoothstep(0.4, 6, e) + 2.2 * smoothstep(5, 18, e) +
      (9 + 26 * fbm(x / 60, z / 60)) * smoothstep(16, 90, e) * (0.4 + 0.6 * fbm(x / 23, z / 23))
  }
  h += bank * (0.95 * slab - 0.35) * (1 - 0.6 * open)
  h += isle * (0.7 + 0.3 * slab)
  if (out) { out.shore = s; out.slab = slab; out.bank = bank; out.open = open; out.crack = crack }
  return h
}

function axis(lo, hi, a, b, fine, coarse) {
  const xs = []
  let x = lo
  while (x < hi) {
    xs.push(x)
    const gap = x < a ? a - x : x > b ? x - b : 0
    x += Math.min(coarse, fine * Math.pow(1.065, gap / fine * 0.2) + gap * 0.045)
  }
  xs.push(hi)
  return xs
}

export function buildTerrain(seed) {
  const xs = axis(-260, 260, -27, 27, 0.36, 7), zs = axis(-330, 115, -48, 62, 0.36, 7)
  const nx = xs.length, nz = zs.length
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3)
  const info = {}
  void seed
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], k = (j * nx + i) * 3
    const y = ground(x, z, info)
    pos[k] = x; pos[k + 1] = y; pos[k + 2] = z
    // Warm and cool greys: slabs, joints, bed gravel, wet band, far slopes.
    const n = fbm(x / 4.5, z / 4.5), fine = valueNoise(x * 1.7, z * 1.7)
    const warm = 0.5 + 0.5 * (valueNoise(x / 17 + 4, z / 17) - 0.5) * 2
    const iron = smoothstep(0.5, 0.72, valueNoise(x / 5.5 + 0.5 * y, z / 9 + 13))
    let r = 0.3 + 0.06 * warm + 0.045 * iron, g = 0.302 + 0.028 * warm + 0.012 * iron, b = 0.306 - 0.03 * warm - 0.03 * iron
    const joint = 1 - smoothstep(0.015, 0.12, info.crack)
    let l = 0.84 + 0.28 * n + 0.07 * fine - 0.42 * joint * info.bank
    if (y < 0) {
      // Gravel and sand of the bed, slightly lighter on the shelf.
      r = 0.34 + 0.025 * warm; g = 0.322 + 0.015 * warm; b = 0.285
      l *= 0.9 + 0.14 * smoothstep(-2.5, -0.3, y)
    }
    const wet = 1 - smoothstep(0.0, 0.22, y)
    l *= 1 - 0.34 * wet * smoothstep(-0.4, 0.0, y)
    const far = smoothstep(14, 60, -info.shore)
    r = r + (0.3 - r) * far; g = g + (0.3 - g) * far; b = b + (0.295 - b) * far
    col[k] = r * l; col[k + 1] = g * l; col[k + 2] = b * l
  }
  const index = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let o = 0
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b2 = a + 1, c = a + nx, d = c + 1
    // Alternate diagonals so the grid never reads as squares.
    if ((i + j) & 1) { index[o++] = a; index[o++] = c; index[o++] = b2; index[o++] = b2; index[o++] = c; index[o++] = d }
    else { index[o++] = a; index[o++] = c; index[o++] = d; index[o++] = a; index[o++] = d; index[o++] = b2 }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.BufferAttribute(col, 3))
  geometry.setIndex(new T.BufferAttribute(index, 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }))
  mesh.name = 'Skiff terrain'
  mesh.receiveShadow = mesh.castShadow = true
  return mesh
}

/** Height samples for the water's terrain-shadow march. */
export function landSamples({ minX = -96, maxX = 96, minZ = -170, maxZ = 80, width = 256, height = 336 } = {}) {
  const data = new Float32Array(width * height)
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++)
    data[j * width + i] = ground(minX + (maxX - minX) * i / (width - 1), minZ + (maxZ - minZ) * j / (height - 1))
  return { minX, maxX, minZ, maxZ, width, height, data }
}

/** Non-intersecting loose stones on the shelf and at the waterline. */
export function buildStones(seed) {
  const rnd = mulberry(seed ^ 0x5701e)
  const kinds = [0, 1, 2, 3].map(k => boulder({ index: 31 + k, id: 'skiff-' + k, seed: seed * 7 + k * 131, rock: k & 1 ? 'granite' : 'limestone',
    kind: k % 3 ? 'boulder' : 'pebble', lod: 'mid', weathering: 0.46, age: 0.74, transport: 0.69 + 0.03 * k, broken: k === 1 ? 1 : 0 }))
  const placed = []
  const cell = 1.2, grid = new Map()
  const key = (i, j) => i * 73856093 ^ j * 19349663
  const free = (x, z, r) => {
    const i0 = Math.floor((x - r - 1.6) / cell), i1 = Math.floor((x + r + 1.6) / cell)
    const j0 = Math.floor((z - r - 1.6) / cell), j1 = Math.floor((z + r + 1.6) / cell)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const s of grid.get(key(i, j)) ?? [])
      if (Math.hypot(s.x - x, s.z - z) < (s.r + r) * 1.08) return false
    return true
  }
  for (let n = 0; n < 9000 && placed.length < 520; n++) {
    const z = -44 + rnd() * 100, side = rnd() < 0.5 ? -1 : 1
    const x = channelX(z) + side * (4 + rnd() * 14)
    const s = shore(x, z)
    if (s < -2.5 || s > 6.5) continue
    const y = ground(x, z)
    if (y < -2.2) continue
    const big = s < 1.2 && rnd() < 0.12
    const r = big ? 0.55 + rnd() * 0.7 : 0.1 + Math.pow(rnd(), 2.2) * 0.42
    if (!free(x, z, r)) continue
    const st = { x, z, r, y, kind: Math.floor(rnd() * kinds.length), yaw: rnd() * 6.283, tilt: (rnd() - 0.5) * 0.3, tone: rnd() }
    placed.push(st)
    const i = Math.floor(x / cell), j = Math.floor(z / cell)
    if (!grid.has(key(i, j))) grid.set(key(i, j), [])
    grid.get(key(i, j)).push(st)
  }
  const material = new T.MeshStandardMaterial({ ...stoneSkin({ side: 160 }), vertexColors: true, normalScale: new T.Vector2(0.8, 0.8), roughness: 0.8, metalness: 0 })
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(), at = new T.Vector3(), size = new T.Vector3()
  // Boulders get a fine mesh; a hand-sized stone on the bed does not need one.
  const tiers = [[0.5, 12], [0.22, 6], [0, 3]], forms = new Map()
  const meshOf = s => {
    const n = tiers.find(([least]) => s.r >= least)[1], id = s.kind * 16 + n
    if (!forms.has(id)) forms.set(id, kinds[s.kind].geometry(n, -0.2))
    return forms.get(id)
  }
  // One mesh for all stones. As instances, every form at every size was its own
  // shader to build, and the three passes drew twelve meshes each.
  let vertices = 0, corners = 0
  for (const s of placed) { const g = meshOf(s); vertices += g.attributes.position.count; corners += g.index.count }
  const data = { position: new Float32Array(3 * vertices), normal: new Float32Array(3 * vertices), color: new Float32Array(3 * vertices), uv: new Float32Array(2 * vertices) }
  const index = new Uint32Array(corners)
  let v = 0, o = 0
  for (const s of placed) {
    const g = meshOf(s), p = g.attributes.position.array, d = g.attributes.normal.array, shade = g.attributes.color.array, ids = g.index.array
    q.setFromEuler(e.set(s.tilt, s.yaw, s.tilt * 0.6))
    const k = 2.1 * s.r, sink = s.r * (0.3 + 0.15 * s.tone)
    m.compose(at.set(s.x, s.y + s.r * 0.55 - sink, s.z), q, size.set(k, k, k))
    const l = 0.62 + 0.36 * hash12(s.x * 3.1, s.z * 1.7), tint = c.setRGB(l * (0.97 + 0.2 * s.tone), l, l * (1.05 - 0.25 * s.tone)).toArray(), a = m.elements
    for (let i = 0; i < p.length; i += 3) for (let r = 0; r < 3; r++) {
      const w = 3 * v + i + r
      data.position[w] = a[r] * p[i] + a[4 + r] * p[i + 1] + a[8 + r] * p[i + 2] + a[12 + r]
      data.normal[w] = (a[r] * d[i] + a[4 + r] * d[i + 1] + a[8 + r] * d[i + 2]) / k
      data.color[w] = shade[i + r] * tint[r]
    }
    data.uv.set(g.attributes.uv.array, 2 * v)
    for (let i = 0; i < ids.length; i++) index[o++] = v + ids[i]
    v += p.length / 3
  }
  for (const g of forms.values()) g.dispose()
  const geometry = new T.BufferGeometry()
  for (const [name, array] of Object.entries(data)) geometry.setAttribute(name, new T.BufferAttribute(array, name === 'uv' ? 2 : 3))
  geometry.setIndex(new T.BufferAttribute(index, 1))
  geometry.computeBoundingSphere()
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Skiff stones'
  mesh.castShadow = mesh.receiveShadow = true
  mesh.userData.count = placed.length
  return mesh
}

/** Layered far ridges in haze (no vegetation backdrop). */
export function buildRidges(seed) {
  const group = new T.Group()
  group.name = 'Skiff ridges'
  const layers = [{ z: -372, h: 70, k: 0.0065, tone: 0.33 }, { z: -428, h: 120, k: 0.0042, tone: 0.36 },
    { z: -300, h: 34, k: 0.011, tone: 0.3, x0: -520, x1: -150 }, { z: -320, h: 42, k: 0.009, tone: 0.31, x0: 170, x1: 560 }]
  for (const [li, L] of layers.entries()) {
    const x0 = L.x0 ?? -760, x1 = L.x1 ?? 760, n = Math.round((x1 - x0) / 6)
    const pos = [], idx = []
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n
      const ridge = L.h * (0.35 + 0.65 * Math.pow(fbm(x * L.k + li * 13 + seed % 97, li * 3.3), 1.6)) * smoothstep(x0 - 1, x0 + 90, x) * (1 - smoothstep(x1 - 90, x1 + 1, x))
      const zz = L.z + 30 * (valueNoise(x * 0.004, li) - 0.5)
      pos.push(x, -6, zz + 25, x, ridge * 0.55, zz + 8, x, ridge, zz)
      if (i < n) {
        const a = i * 3
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ color: new T.Color(L.tone, L.tone * 1.02, L.tone * 1.06), roughness: 1 }))
    mesh.name = 'Skiff ridge ' + li
    group.add(mesh)
  }
  return group
}
