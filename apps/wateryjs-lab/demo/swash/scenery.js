import * as T from 'three'
import { fbm, lattice, noise, stoneRadius } from '../../src/swash/beach.js'
import { grid, stoneSkin } from '../boulder.js'
import { sat, smooth } from '../seed.js'

// Restrained cove scenery: one graded terrain mesh (sand, headland rock and
// far coast), independent pebbles that never intersect, a few moored boats
// and a distant hazy island. Warm and cool greys only.

function axis(lo, hi, step, outerLo, outerHi, growth) {
  const core = []
  const count = Math.round((hi - lo) / step)
  for (let i = 0; i <= count; i++) core.push(lo + (hi - lo) * i / count)
  const up = [], down = []
  for (let d = step, v = hi; v < outerHi;) { d *= growth; v = Math.min(outerHi, v + d); up.push(v) }
  for (let d = step, v = lo; v > outerLo;) { d *= growth; v = Math.max(outerLo, v - d); down.push(v) }
  return [...down.reverse(), ...core, ...up]
}

// Fine sand grain: albedo speckle and a matching normal map, 0.55 m tile.
export function grainTextures(seed, size = 512) {
  const height = new Float32Array(size * size), albedo = new Uint8Array(size * size * 4), normal = new Uint8Array(size * size * 4)
  const wrap = v => (v + size) % size
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = y * size + x
    // Periodic value noise at a few scales.
    let hgt = 0
    for (const [f, a] of [[8, .45], [32, .3], [128, .25]]) {
      const fx = x * f / size, fy = y * f / size
      const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j
      const p = (a1, b1) => lattice(seed + f, ((a1 % f) + f) % f, ((b1 % f) + f) % f)
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v)
      hgt += a * (p(i, j) * (1 - su) * (1 - sv) + p(i + 1, j) * su * (1 - sv) + p(i, j + 1) * (1 - su) * sv + p(i + 1, j + 1) * su * sv)
    }
    height[k] = hgt
  }
  // Sparse grains and shell bits, 1–3 px.
  const grains = Math.round(size * size * .06)
  for (let g = 0; g < grains; g++) {
    const cx = lattice(seed ^ 0x51, g, 1) * size, cy = lattice(seed ^ 0x51, g, 2) * size
    const r = .7 + 1.6 * lattice(seed ^ 0x51, g, 3) ** 2, bump = .35 + .5 * lattice(seed ^ 0x51, g, 4)
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx + (cx % 1) - .5, dy + (cy % 1) - .5)
      if (d < r) height[wrap(Math.floor(cy) + dy) * size + wrap(Math.floor(cx) + dx)] += bump * Math.sqrt(1 - (d / r) ** 2) * .5
    }
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = y * size + x, q = 4 * k
    const n = lattice(seed ^ 0x77, x, y)
    let tone = .86 + .22 * (height[k] - .5)
    if (n < .035) tone *= .45 + 6 * n
    else if (n > .975) tone *= 1.22
    const warm = lattice(seed ^ 0x99, x >> 1, y >> 1)
    albedo[q] = Math.min(255, 255 * tone * (1 + .04 * (warm - .5)))
    albedo[q + 1] = Math.min(255, 255 * tone)
    albedo[q + 2] = Math.min(255, 255 * tone * (1 - .05 * (warm - .5)))
    albedo[q + 3] = 255
    const hx = height[y * size + wrap(x + 1)] - height[y * size + wrap(x - 1)]
    const hy = height[wrap(y + 1) * size + x] - height[wrap(y - 1) * size + x]
    const s = 2.2, len = Math.hypot(hx * s, hy * s, 1)
    normal[q] = 128 + 127 * (-hx * s / len)
    normal[q + 1] = 128 + 127 * (-hy * s / len)
    normal[q + 2] = 128 + 127 / len
    normal[q + 3] = 255
  }
  const make = (data, srgb) => {
    const t = new T.DataTexture(data, size, size, T.RGBAFormat, T.UnsignedByteType)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.magFilter = T.LinearFilter
    t.minFilter = T.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = 8
    if (srgb) t.colorSpace = T.SRGBColorSpace
    t.needsUpdate = true
    return t
  }
  return { map: make(albedo, true), normalMap: make(normal, false) }
}

function terrain(beach, seed) {
  const xs = axis(-4.7, 4.7, .022, -150, 150, 1.115), zs = axis(-4.9, 4.6, .022, -230, 45, 1.115)
  const nx = xs.length, nz = zs.length
  const position = new Float32Array(nx * nz * 3), color = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2)
  const sample = {}
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], k = j * nx + i
    beach.surface(x, z, sample)
    const y = sample.y
    position[3 * k] = x; position[3 * k + 1] = y; position[3 * k + 2] = z
    uv[2 * k] = x / .55; uv[2 * k + 1] = z / .55
    const near = x * x + z * z < 2500
    const v = near ? fbm(seed + 3, x * .35, z * .35, 3) : .5
    const fleck = near ? noise(seed + 7, x * 3.1, z * 3.1) : .5
    // Warm grey sand, slightly darker and cooler where it stays damp below.
    const damp = Math.exp(-Math.max(0, y - beach.level) / .5)
    let r = .635 * (.8 + .4 * v) * (1 - .12 * damp), g = .492 * (.78 + .44 * v) * (1 - .10 * damp), b = .363 * (.75 + .5 * v) * (1 - .06 * damp)
    const streak = near ? fbm(seed + 9033, x * 8 + 1.8 * v, z * 2.3 + fleck * .78, 4) : .5
    let tint = (.92 + .16 * fleck) * (.79 + .42 * streak)
    if (Math.abs(x) < 4.5 && Math.abs(z) < 4.5) for (const stone of beach.stones) {
      const dx = x - stone.x, dz = z - stone.z, rs = stone.r + .004
      if (dx * dx + dz * dz > rs * rs * 4) continue
      tint *= 1 - .42 * Math.exp(-2.2 * Math.max(0, (dx * dx + dz * dz) / (rs * rs) - .76))
    }
    r *= tint; g *= tint; b *= tint
    // Headland and far coast rock: cool grey, banded.
    const rock = Math.max(sample.rock, Math.min(1, Math.max(0, (y - beach.level - 2.5) / 4)))
    if (rock > 0) {
      // Dipping beds of unequal width, some of them warm with iron.
      const wave = fbm(seed + 19, x * .6 + y * 1.7, z * .6, 3), dip = y * 5.2 + x * 1.1 - z * .7 + 1.6 * wave
      const bedding = near ? fbm(seed + 23, dip, 3.5 + x * .12, 3) : .5, iron = near ? smooth(.44, .66, noise(seed + 29, dip * .6, 8.5)) : .4
      const mark = near ? shoreMarks(x, y, z, beach.level) : { algae: 0, salt: 0 }
      const band = (.5 + .34 * wave + .5 * bedding) * (1 - .5 * mark.algae) + .22 * mark.salt
      const cool = [(.285 + .05 * iron) * band, (.265 + .012 * iron) * band, (.248 - .03 * iron) * band * (1 - .15 * mark.algae)]
      r += (cool[0] - r) * rock; g += (cool[1] - g) * rock; b += (cool[2] - b) * rock
    }
    if (y < beach.level - .3) { const s = Math.min(1, (beach.level - .3 - y) / 2); r *= 1 - .25 * s; g *= 1 - .2 * s; b *= 1 - .15 * s }
    color[3 * k] = r; color[3 * k + 1] = g; color[3 * k + 2] = b
  }
  const index = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let n = 0
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1
    // Alternate the diagonal so long strips do not show a bias.
    if ((i + j) & 1) { index[n++] = a; index[n++] = c; index[n++] = b; index[n++] = b; index[n++] = c; index[n++] = d }
    else { index[n++] = a; index[n++] = c; index[n++] = d; index[n++] = a; index[n++] = d; index[n++] = b }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(position, 3))
  geometry.setAttribute('color', new T.BufferAttribute(color, 3))
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geometry.setIndex(new T.BufferAttribute(index, 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

// The sea stands at one height, so its marks do too: dark algae up to the
// reach of the common swash, above it a pale broken crust of salt.
function shoreMarks(x, y, z, level) {
  const ragged = .1 * (noise(71, x * 3.1 + 40, z * 3.1 + 40) - .5) + .07 * (noise(72, x * 11 + 40, (z + y) * 11 + 40) - .5)
  const h = y - level + ragged
  return { algae: 1 - smooth(.05, .15, h), salt: smooth(.1, .17, h) * (1 - smooth(.17, .3, h)) * smooth(.36, .62, noise(73, x * 7 + 40, (z - y) * 7 + 40)) }
}

// The same radius function shapes the solver's bed, so water and stone agree.
// The skin is shared with the river boulders.
function pebbles(beach) {
  const position = [], normal = [], color = [], uv = [], index = []
  for (const s of beach.stones) {
    const g = grid(s.r > .23 ? 20 : s.r > .1 ? 14 : s.r > .045 ? 8 : 4), count = g.dirs.length
    const p = new Float32Array(3 * count), n = new Float32Array(3 * count), up = new Float32Array(count)
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw)
    // Turn the skin under each stone, or all would carry the same patches.
    const spin = 6.283 * lattice(s.shape, 3, 1), lean = .5 * (lattice(s.shape, 5, 1) - .5)
    const cs = Math.cos(spin), ss = Math.sin(spin), cl = Math.cos(lean), sl = Math.sin(lean)
    g.dirs.forEach(([x, y, z], i) => {
      const dy = y * cl - z * sl, e = y * sl + z * cl, dx = x * cs + e * ss, dz = e * cs - x * ss
      const r = stoneRadius(s, dx, dy, dz), lx = dx * s.rx * r, lz = dz * s.rz * r
      p[3 * i] = s.x + lx * c - lz * sn; p[3 * i + 1] = s.y + dy * s.ry * r; p[3 * i + 2] = s.z + lx * sn + lz * c
      up[i] = dy
    })
    for (let t = 0; t < g.welded.length; t += 3) {
      const [a, b, d] = [3 * g.welded[t], 3 * g.welded[t + 1], 3 * g.welded[t + 2]]
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2]
      const q = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      for (const v of [a, b, d]) for (let k = 0; k < 3; k++) n[v + k] += q[k]
    }
    const first = position.length / 3, warm = lattice(s.shape, 7, 1)
    // Basalt stays cool, the paler stones lean to ochre.
    const tint = [s.tone[0] * (1 + .07 * warm), s.tone[1], s.tone[2] * (1.07 - .12 * warm)]
    g.vertex.forEach((v, k) => {
      const l = 1 / (Math.hypot(n[3 * v], n[3 * v + 1], n[3 * v + 2]) || 1), ny = n[3 * v + 1] * l
      const x = p[3 * v], y = p[3 * v + 1], z = p[3 * v + 2], mark = shoreMarks(x, y, z, beach.level)
      const shade = (1.15 + .45 * smooth(-.1, .7, up[v])) * (.3 + .7 * smooth(-.6, .1, ny)), dark = 1 - .62 * mark.algae
      position.push(x, y, z)
      normal.push(n[3 * v] * l, ny, n[3 * v + 2] * l)
      for (let i = 0; i < 3; i++) {
        const base = (.02 + 1.04 * tint[i]) * shade * dark * [1, 1 + .06 * mark.algae, 1 - .22 * mark.algae][i]
        color.push(base + ([.92, .9, .84][i] * shade * .5 - base) * .55 * mark.salt)
      }
      uv.push(g.uv[2 * k], g.uv[2 * k + 1])
    })
    for (const k of g.indices) index.push(first + k)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geometry.setIndex(index)
  geometry.computeBoundingSphere()
  return geometry
}

// Small open boat: lofted hull sections, a thwart and a low console.
function boatGeometry(length, beam, depth) {
  const rings = 18, around = 14
  const position = [], index = []
  for (let i = 0; i <= rings; i++) {
    const s = i / rings, x = (s - .5) * length
    const taper = Math.sin(Math.PI * Math.min(1, s * 1.08 + .02)) ** .6
    const bow = s > .8 ? (s - .8) / .2 : 0
    const halfBeam = beam * .5 * taper * (1 - .65 * bow * bow)
    const sheer = depth * (1 + .35 * bow * bow)
    for (let j = 0; j <= around; j++) {
      const a = Math.PI * j / around
      const y = -Math.sin(a) * depth * (1 - .3 * bow) + sheer * .55
      position.push(x, y, Math.cos(a) * halfBeam)
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) {
    const a = i * (around + 1) + j, b = a + around + 1
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const hull = new T.BufferGeometry()
  hull.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  hull.setIndex(index)
  hull.computeVertexNormals()
  return hull
}

export function scenery(scene, beach, { seed, sun, sunlight, intensity, hemiSky, hemiGround, ambient }) {
  const group = new T.Group()
  group.name = 'Swash cove'
  scene.add(group)
  const grain = grainTextures(seed)
  const sand = new T.MeshStandardMaterial({ vertexColors: true, map: grain.map, normalMap: grain.normalMap, roughness: .94, metalness: 0 })
  sand.normalScale.set(.55, .55)
  const ground = new T.Mesh(terrain(beach, seed), sand)
  ground.receiveShadow = true
  ground.castShadow = true
  ground.name = 'Cove terrain'
  group.add(ground)
  const skin = stoneSkin({ side: 240 })
  const stoneMaterial = new T.MeshStandardMaterial({ vertexColors: true, ...skin, normalScale: new T.Vector2(.8, .8), roughness: .76, metalness: 0 })
  const stones = new T.Mesh(pebbles(beach), stoneMaterial)
  stones.castShadow = stones.receiveShadow = true
  stones.name = 'Pebbles'
  group.add(stones)
  // Moored boats far out in the bay, muted.
  const hullWhite = new T.MeshStandardMaterial({ color: new T.Color(.5, .5, .49), roughness: .55, side: T.DoubleSide })
  const hullDark = new T.MeshStandardMaterial({ color: new T.Color(.11, .125, .14), roughness: .6, side: T.DoubleSide })
  const deck = new T.MeshStandardMaterial({ color: new T.Color(.3, .29, .27), roughness: .8 })
  const boats = []
  for (const [x, z, yaw, len, mat] of [[-8.5, -27, .5, 4.4, hullWhite], [9.5, -41, -.3, 5.2, hullDark], [-21, -63, .9, 6, hullWhite]]) {
    const boat = new T.Group()
    const hull = new T.Mesh(boatGeometry(len, len * .36, len * .13), mat)
    hull.castShadow = true
    boat.add(hull)
    const seat = new T.Mesh(new T.BoxGeometry(len * .32, len * .05, len * .3), deck)
    seat.position.set(-len * .05, len * .07, 0)
    boat.add(seat)
    const helm = new T.Mesh(new T.BoxGeometry(len * .14, len * .13, len * .12), mat === hullWhite ? hullDark : hullWhite)
    helm.position.set(len * .12, len * .12, 0)
    boat.add(helm)
    boat.position.set(x, 0, z)
    boat.rotation.y = yaw
    boat.userData = { x, z, yaw, length: len }
    group.add(boat)
    boats.push(boat)
  }
  // Distant island ridge for depth layering.
  const ridgeShape = []
  const ridge = new T.BufferGeometry()
  const cols = 120, pos = []
  for (let i = 0; i <= cols; i++) {
    const x = -700 + 900 * i / cols
    const hgt = Math.max(0, 34 * fbm(seed + 61, i * .07, 2, 4) - 9) * Math.sin(Math.PI * i / cols) ** .5
    ridgeShape.push(hgt)
    pos.push(x, -3, -420 - 40 * Math.sin(i * .05), x, hgt, -420 - 40 * Math.sin(i * .05) + 18)
  }
  const ridx = []
  for (let i = 0; i < cols; i++) ridx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3)
  ridge.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  ridge.setIndex(ridx)
  ridge.computeVertexNormals()
  const island = new T.Mesh(ridge, new T.MeshStandardMaterial({ color: new T.Color(.2, .205, .21), roughness: 1, side: T.DoubleSide }))
  group.add(island)
  // Light shared with the water pass.
  const direction = new T.Vector3(...sun).normalize()
  const light = new T.DirectionalLight(new T.Color(...sunlight), intensity)
  light.position.copy(direction).multiplyScalar(30).add(new T.Vector3(0, 0, 1))
  light.target.position.set(0, 0, 1)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  const cam = light.shadow.camera
  cam.left = -6.5; cam.right = 6.5; cam.top = 6.5; cam.bottom = -6.5; cam.near = 5; cam.far = 60
  light.shadow.bias = -.000045
  light.shadow.normalBias = .003
  light.shadow.autoUpdate = false
  light.shadow.needsUpdate = true
  group.add(light, light.target)
  const hemi = new T.HemisphereLight(new T.Color(...hemiSky), new T.Color(...hemiGround), ambient)
  group.add(hemi)
  function dispose() {
    group.removeFromParent()
    group.traverse(o => {
      o.geometry?.dispose()
      if (o.material) o.material.dispose()
    })
    skin.map.dispose()
    skin.normalMap.dispose()
    grain.map.dispose()
    grain.normalMap.dispose()
    light.shadow.map?.dispose?.()
  }
  return { group, ground, stones, boats, light, dispose }
}
