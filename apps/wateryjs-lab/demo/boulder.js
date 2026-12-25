import { BufferGeometry, DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { piece } from './land/piece.js'
import { random, sat, smooth, turn } from './seed.js'

// Water-worn stones. The fractured block of land/piece.js keeps its place and
// its outline; here it is tumbled: a spherical radius field takes the corners
// off, then a few large planes and one soft ledge give it a readable form.
// The skin is a direction field baked once on a cube atlas. All forms share
// it, so it costs one texture pair, never stretches and has no seams.

// Value noise, 0–1, on a 32³ lattice that repeats. The skin reads it about
// seven million times at load, so it avoids hashes and allocations.
const lattice = Float32Array.from({ length: 32768 }, random(977))
function value(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  let u = x - i, v = y - j, w = z - k
  u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w)
  const i0 = i & 31, i1 = (i + 1) & 31, j0 = (j & 31) << 5, j1 = ((j + 1) & 31) << 5, k0 = (k & 31) << 10, k1 = ((k + 1) & 31) << 10
  const a = lattice[i0 | j0 | k0], b = lattice[i0 | j1 | k0], c = lattice[i0 | j0 | k1], d = lattice[i0 | j1 | k1]
  const e = a + (lattice[i1 | j0 | k0] - a) * u, f = b + (lattice[i1 | j1 | k0] - b) * u
  const g = c + (lattice[i1 | j0 | k1] - c) * u, h = d + (lattice[i1 | j1 | k1] - d) * u
  const p = e + (f - e) * v
  return p + (g + (h - g) * v - p) * w
}
const unit = (x, y, z) => { const l = 1 / Math.sqrt(x * x + y * y + z * z); return [x * l, y * l, z * l] }

// Equal-angle cube chart: the cells keep nearly the same size everywhere.
function chart(face, u, v) {
  const a = Math.tan((u - 0.5) * Math.PI / 2), b = Math.tan((v - 0.5) * Math.PI / 2), s = face & 1 ? -1 : 1
  return face < 2 ? unit(s, b, -s * a) : face < 4 ? unit(a, s, -s * b) : unit(s * a, b, s)
}

// Every skin keeps a gutter of 1/40 of a side, so one set of UVs fits all sizes.
const edge = 1 / 42
const atlasUV = (face, u, v) => [(face % 3 + edge + u * (1 - 2 * edge)) / 3, ((face / 3 | 0) + edge + v * (1 - 2 * edge)) / 2]

function texture(data, width, height) {
  const map = new DataTexture(data, width, height)
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

/** Colour and relief of worn stone by direction. Moss grows on +Y only. */
export function stoneSkin({ moss = false, side = moss ? 400 : 320 } = {}) {
  // Moss needs the finer grid for its torn fringe. `side` is a multiple of 80.
  const gutter = side / 40, tileSize = side + 2 * gutter
  const width = 3 * tileSize, height = 2 * tileSize
  const colour = new Uint8Array(4 * width * height), normal = new Uint8Array(4 * width * height)
  const warm = moss ? 1.03 : 1.015, cool = moss ? 0.9 : 0.965
  const relief = new Float32Array(tileSize * tileSize)
  // The broad fields change slowly; every fourth texel is enough for them.
  const coarse = tileSize / 4 + 1, broad = new Float32Array(coarse * coarse * 5), row = new Float32Array(coarse * 5)
  const ramp = Float64Array.from({ length: tileSize }, (_, i) => Math.tan(((i + 0.5 - gutter) / side - 0.5) * Math.PI / 2))
  for (let face = 0; face < 6; face++) {
    for (let j = 0, o = 0; j < coarse; j++) for (let i = 0; i < coarse; i++, o += 5) {
      const [x, y, z] = chart(face, (4 * i + 0.5 - gutter) / side, (4 * j + 0.5 - gutter) / side)
      const a = value(1.7 * x + 5, 1.7 * y, 1.7 * z), b = value(3.9 * x, 3.9 * y + 9, 3.9 * z), c = value(8.3 * x, 8.3 * y, 8.3 * z + 4)
      broad[o] = 0.5 * a + 0.32 * b + 0.18 * c
      // Two sets of beds dip through the block and fade in and out.
      broad[o + 1] = 2.1 * (0.86 * y + 0.34 * x - 0.38 * z) + 0.42 * a + 0.13 * b
      broad[o + 2] = value(2.6 * x - 7, 2.6 * y, 2.6 * z)
      broad[o + 3] = 0.62 * value(4.6 * x, 4.6 * y, 4.6 * z - 8) + 0.38 * c
      broad[o + 4] = y + 0.16 * x + 1.15 * (broad[o] - 0.5) + 0.5 * (broad[o + 2] - 0.5)
    }
    const s = face & 1 ? -1 : 1, px = (face % 3) * tileSize, py = (face / 3 | 0) * tileSize
    for (let j = 0, i1 = 0; j < tileSize; j++) {
      const line = 5 * coarse * (j >> 2), fv = (j & 3) / 4, q = ramp[j]
      for (let k = 0; k < row.length; k++) row[k] = broad[line + k] + (broad[line + k + row.length] - broad[line + k]) * fv
      for (let i = 0; i < tileSize; i++, i1++) {
        const o = 5 * (i >> 2), fu = (i & 3) / 4
        const body = row[o] + (row[o + 5] - row[o]) * fu, dip = row[o + 1] + (row[o + 6] - row[o + 1]) * fu
        const part = row[o + 2] + (row[o + 7] - row[o + 2]) * fu, spread = row[o + 3] + (row[o + 8] - row[o + 3]) * fu
        const crown = row[o + 4] + (row[o + 9] - row[o + 4]) * fu
        const p = ramp[i], w = 1 / Math.sqrt(1 + p * p + q * q)
        const x = w * (face < 2 ? s : face < 4 ? p : s * p), y = w * (face > 1 && face < 4 ? s : q), z = w * (face < 2 ? -s * p : face < 4 ? -s * q : s)
        const m = value(19 * x, 19 * y, 19 * z), f = value(47 * x, 47 * y, 47 * z)
        const torn = 0.56 * (m - 0.5) + 0.36 * (f - 0.5)
        const bed = dip + 0.03 * (m - 0.5), off = bed - Math.round(bed)
        // Broad tones first, then bands of unequal width along the bedding.
        const band = value(6.2 * bed, 3.5, 0.5) - 0.5
        let l = (0.3 + 0.34 * smooth(0.3, 0.7, body) + 0.24 * band * part + 0.12 * (part - 0.5)) * (0.91 + 0.11 * m + 0.07 * f)
        let h = 0.2 * body + 0.012 * band + 0.011 * m + 0.0032 * f
        // A parting is a worn lip: steep above, running out below.
        if (off > -0.03 && off < 0.2 && part > 0.5) {
          const open = smooth(0.5, 0.68, part), lip = smooth(-0.024, 0.004, off) * (1 - smooth(0.004, 0.2, off))
          l *= 1 - 0.36 * open * lip * lip
          h -= 0.017 * open * lip
        }
        const across = Math.abs(1.3 * x - 0.5 * y + 0.9 * z + 0.2 * body + 0.012 * m - 0.3)
        if (across < 0.022) l += 0.1 * (1 - smooth(0.005, 0.022, across)) * smooth(0.38, 0.56, spread)
        const crust = spread + 0.2 * torn
        let rust = 0
        if (crust > 0.57 && y > -0.35) {
          const lichen = smooth(0.57, 0.62, crust) * smooth(-0.35, 0.3, y)
          l += (0.6 - l) * 0.5 * lichen
          h += 0.002 * lichen
          rust = lichen * smooth(0.62, 0.7, crust)
        }
        // Iron warms some beds; the heart of an old lichen turns ochre.
        const iron = 0.1 * (part - 0.5) + 0.1 * band * part + 0.09 * rust
        let r = l * (warm + 0.06 * (spread - 0.5) + iron), gr = l * (1 + 0.15 * iron), b = l * (cool - 1.1 * iron)
        if (moss) {
          // Thick cushions on the crown, a torn fringe below them, and a thin
          // olive bloom that ties the fringe to the stone.
          // Its noise is turned against the chart axes and stays well above
          // the texel size: aligned to both, the fringe broke into squares.
          const a = 0.8 * x + 0.36 * y - 0.48 * z, c = 0.6 * z + 0.8 * y, e = 0.6 * x - 0.48 * y + 0.64 * z
          const lobe = value(15 * a, 15 * c, 15 * e) - 0.5, tuft = value(38 * a, 38 * c, 38 * e)
          const bloom = smooth(0.2, 0.72, crown + 0.12 * lobe), grow = crown + 0.5 * lobe + 0.24 * (tuft - 0.5)
          r *= 1 - 0.24 * bloom; gr *= 1 - 0.1 * bloom; b *= 1 - 0.36 * bloom
          if (grow > 0.57) {
            const cover = smooth(0.57, 0.69, grow), g = value(70 * a, 70 * c, 70 * e)
            const deep = 0.56 + 0.34 * tuft + 0.16 * (g - 0.5) + 0.5 * (body - 0.5)
            r += (0.2 * deep - r) * cover; gr += (0.3 * deep - gr) * cover; b += (0.085 * deep - b) * cover
            h += (0.006 + 0.006 * tuft + 0.001 * g) * cover + 0.006 * smooth(0.5, 0.9, grow)
          }
        }
        const k = 4 * ((py + j) * width + px + i)
        colour[k] = 255 * sat(r); colour[k + 1] = 255 * sat(gr); colour[k + 2] = 255 * sat(b); colour[k + 3] = 255
        relief[i1] = h
      }
    }
    const t = tileSize, scale = side / 3.2
    for (let j = 0; j < t; j++) {
      const up = j ? -t : 0, down = j < t - 1 ? t : 0
      for (let i = 0, o = j * t, k = 4 * ((py + j) * width + px); i < t; i++, o++, k += 4) {
        const dx = (relief[i ? o - 1 : o] - relief[i < t - 1 ? o + 1 : o]) * scale, dy = (relief[o + up] - relief[o + down]) * scale
        const n = 127 / Math.sqrt(dx * dx + dy * dy + 1)
        normal[k] = 128 + dx * n; normal[k + 1] = 128 + dy * n; normal[k + 2] = 128 + n; normal[k + 3] = 255
      }
    }
  }
  return { map: texture(colour, width, height), normalMap: texture(normal, width, height) }
}

const grids = new Map()
// Six n × n charts over welded corners. `vertex` maps a chart point to its
// welded direction, so normals and sections see one closed surface.
export function grid(n) {
  if (grids.has(n)) return grids.get(n)
  const ids = new Map(), dirs = [], vertex = [], uv = [], indices = [], welded = []
  for (let face = 0; face < 6; face++) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const d = chart(face, i / n, j / n), key = d.map(v => Math.round(v * 1e5)).join()
    if (!ids.has(key)) ids.set(key, dirs.push(d) - 1)
    const k = vertex.push(ids.get(key)) - 1
    uv.push(...atlasUV(face, i / n, j / n))
    if (!i || !j) continue
    const a = k - n - 2, b = k - n - 1, c = k, e = k - 1
    // The short way round the corners of a chart keeps the triangles even.
    const t = (i * 2 > n) === (j * 2 > n) ? [a, b, e, b, c, e] : [a, b, c, a, c, e]
    indices.push(...t)
    welded.push(...t.map(v => vertex[v]))
  }
  const g = { dirs, vertex, uv, indices, welded }
  grids.set(n, g)
  return g
}

function reach(p, f, d) {
  // Distance to the fractured hull along d from the centre of the block.
  for (let t = 0; t < f.length; t += 3) {
    const a = 3 * f[t], b = 3 * f[t + 1], c = 3 * f[t + 2]
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx
    const det = ux * px + uy * py + uz * pz
    if (Math.abs(det) < 1e-12) continue
    const u = -(p[a] * px + p[a + 1] * py + p[a + 2] * pz) / det
    if (u < -1e-6 || u > 1.000001) continue
    const qx = -p[a + 1] * uz + p[a + 2] * uy, qy = -p[a + 2] * ux + p[a] * uz, qz = -p[a] * uy + p[a + 1] * ux
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det
    if (v < -1e-6 || u + v > 1.000001) continue
    const l = (vx * qx + vy * qy + vz * qz) / det
    if (l > 0) return l
  }
  return 0.4
}

const half = [0.5, 0.3, 0.4]
const coarseGrid = 8

/**
 * One tumbled form. `form(n)` returns a mesh with n cells per cube edge; every
 * n samples the same surface. `section` is the n = 8 mesh for the water.
 * `broken` cuts the planes and the ledge deeper, for a block that has split
 * and not yet rolled far.
 */
export function boulder({ index = 0, worn = 1, mossy = 0, broken = 0, ...spec }) {
  const { positions, indices } = piece(spec), rand = random(7919 * index + 211)
  // Ratio of the block to its ellipsoid, blurred until no facet is left.
  const g = grid(12), raw = g.dirs.map(d => {
    const e = 1 / Math.hypot(d[0] / half[0], d[1] / half[1], d[2] / half[2])
    return reach(positions, indices, d) / e
  })
  const links = g.dirs.map(() => new Set())
  for (let t = 0; t < g.welded.length; t += 3) for (let k = 0; k < 3; k++) {
    links[g.welded[t + k]].add(g.welded[t + (k + 1) % 3])
    links[g.welded[t + (k + 1) % 3]].add(g.welded[t + k])
  }
  let ratio = raw
  for (let pass = 0; pass < 9; pass++) ratio = ratio.map((r, i) => { let s = 0; for (const j of links[i]) s += ratio[j]; return 0.4 * r + 0.6 * s / links[i].size })
  const field = d => {
    // Bilinear lookup on the cube chart the direction falls into.
    const a = d.map(Math.abs), axis = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2
    const s = d[axis] < 0 ? -1 : 1, face = 2 * axis + (s < 0 ? 1 : 0), m = a[axis]
    const p = axis === 0 ? -s * d[2] / m : axis === 1 ? d[0] / m : s * d[0] / m
    const q = axis === 1 ? -s * d[2] / m : d[1] / m
    const u = 12 * sat(Math.atan(p) * 2 / Math.PI + 0.5), v = 12 * sat(Math.atan(q) * 2 / Math.PI + 0.5)
    const i = Math.min(11, Math.floor(u)), j = Math.min(11, Math.floor(v)), x = u - i, y = v - j
    const k = face * 169 + j * 13 + i, at = k => ratio[g.vertex[k]]
    return (at(k) * (1 - x) + at(k + 1) * x) * (1 - y) + (at(k + 13) * (1 - x) + at(k + 14) * x) * y
  }
  // Worn planes: one slants across the crown, the others flatten the flanks.
  const planes = []
  for (let k = 0, a = rand() * turn; k < 5; k++, a += turn * (0.2 + 0.12 * rand()))
    planes.push([...unit(Math.cos(a), k ? 0.1 + 0.6 * rand() : 1.1 + 0.6 * rand(), Math.sin(a)), (k ? 0.79 : 0.78) + 0.1 * rand() - 0.15 * broken * (k < 2)])
  const tilt = rand() * turn, dip = 0.16 + 0.2 * rand(), level = 0.28 + 0.24 * rand(), facing = rand() * turn
  const shift = 40 * rand()
  const shape = d => {
    const e = 1 / Math.hypot(d[0] / half[0], d[1] / half[1], d[2] / half[2])
    let r = field(d) * (1 + worn * (0.15 * (value(1.6 * d[0] + shift, 1.6 * d[1], 1.6 * d[2]) - 0.5) + 0.05 * (value(4.2 * d[0], 4.2 * d[1] + shift, 4.2 * d[2]) - 0.5)))
    const q = [d[0] * e / half[0], d[1] * e / half[1], d[2] * e / half[2]]
    for (const [x, y, z, o] of planes) {
      const s = r * (x * q[0] + y * q[1] + z * q[2]), soft = 0.055
      // Smooth minimum against the plane; the edge stays rounded.
      const over = s - o
      if (over > -soft) r -= worn * (over > soft ? over : (over + soft) ** 2 / (4 * soft)) * 0.9 * r / Math.max(s, 0.2)
    }
    // A bed has broken back on one flank and left a worn step.
    const bed = r * (q[1] + dip * (Math.cos(tilt) * q[0] + Math.sin(tilt) * q[2])) + 0.07 * (value(3 * d[0], 3 * d[1], 3 * d[2] + shift) - 0.5)
    const flank = smooth(0.05, 0.6, Math.cos(facing) * q[0] + Math.sin(facing) * q[2])
    const step = smooth(level - 0.04, level + 0.05, bed) * flank
    r *= 1 - worn * (0.055 + 0.06 * broken) * step
    return { radius: r * e, step }
  }
  // Tumbling wears stone away; give the waterline its former girth back.
  // The water was tuned to the area these blocks cut out of it.
  let before = 0, after = 0
  const slice = (cast, a) => {
    let r = 0.35
    for (let k = 0; k < 3; k++) { const l = Math.hypot(r, 0.13); r *= cast([r * Math.cos(a) / l, 0.13 / l, r * Math.sin(a) / l]) / l }
    return r * r
  }
  for (let k = 0; k < 32; k++) {
    before += slice(d => reach(positions, indices, d), k * turn / 32)
    after += slice(d => shape(d).radius, k * turn / 32)
  }
  const girth = Math.sqrt(before / after)
  // The atlas turns with the form. Moss sits at its +Y pole: `mossy` 1 puts it
  // on the crown, 0 hides it underneath, between them it creeps down one flank.
  const lean = (1 - mossy) * Math.PI, yaw = rand() * turn, [cy, sy, cl, sl] = [Math.cos(yaw), Math.sin(yaw), Math.cos(lean), Math.sin(lean)]
  const turned = ([x, y, z]) => { const Y = y * cl - z * sl, Z = y * sl + z * cl; return [x * cy + Z * sy, Y, Z * cy - x * sy] }
  function form(n) {
    const g = grid(n), count = g.dirs.length, p = new Float32Array(3 * count), shade = new Float32Array(count), normal = new Float32Array(3 * count)
    g.dirs.forEach((dir, i) => {
      const d = turned(dir), s = shape(d), r = s.radius * girth
      for (let k = 0; k < 3; k++) p[3 * i + k] = d[k] * r
      // Open sky above, the neighbours and the bed below. The foot of the step
      // keeps a little shade.
      shade[i] = (0.5 + 0.5 * smooth(-0.2, 0.12, p[3 * i + 1])) * (0.9 + 0.1 * smooth(0, 0.3, p[3 * i + 1])) * (1 - 0.24 * s.step * (1 - s.step))
    })
    for (let t = 0; t < g.welded.length; t += 3) {
      const a = 3 * g.welded[t], b = 3 * g.welded[t + 1], c = 3 * g.welded[t + 2]
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      for (const k of [a, b, c]) { normal[k] += nx; normal[k + 1] += ny; normal[k + 2] += nz }
    }
    for (let i = 0; i < normal.length; i += 3) { const l = 1 / Math.hypot(normal[i], normal[i + 1], normal[i + 2]); normal[i] *= l; normal[i + 1] *= l; normal[i + 2] *= l }
    // Hemisphere light has no shadow: an overhang would glow without this.
    for (let i = 0; i < count; i++) shade[i] *= 0.14 + 0.86 * smooth(-0.8, 0.02, normal[3 * i + 1])
    return { positions: p, indices: g.welded, normal, shade, grid: g }
  }
  return { section: form(coarseGrid), geometry(n, floor = -1) {
    const { positions: p, normal, shade, grid: g } = form(n), out = new BufferGeometry()
    const spread = (data, size) => { const a = new Float32Array(size * g.vertex.length); g.vertex.forEach((v, i) => { for (let k = 0; k < size; k++) a[size * i + k] = data[size * v + k] }); return a }
    const tint = new Float32Array(3 * g.vertex.length)
    g.vertex.forEach((v, i) => tint.fill(shade[v], 3 * i, 3 * i + 3))
    out.setAttribute('position', new Float32BufferAttribute(spread(p, 3), 3))
    out.setAttribute('normal', new Float32BufferAttribute(spread(normal, 3), 3))
    out.setAttribute('color', new Float32BufferAttribute(tint, 3))
    out.setAttribute('uv', new Float32BufferAttribute(g.uv, 2))
    // What lies below `floor` is buried and needs no triangles.
    const hidden = t => [0, 1, 2].every(k => p[3 * g.welded[t + k] + 1] < floor)
    out.setIndex(g.indices.filter((_, i) => !hidden(i - i % 3)))
    return out
  } }
}

/**
 * The same waterline with as few corners as 4 mm allow. The flow and shore
 * bakes measure every cell against every edge of it.
 */
export function plainContour(section, tolerance = 0.004) {
  if (!section?.contours) return section
  const contours = section.contours.map(ring => {
    const keep = new Set([0, ring.length >> 1])
    const split = (a, b) => {
      const p = ring[a], q = ring[b % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1
      let far = tolerance, at = -1
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs((ring[i][0] - p[0]) * dy - (ring[i][1] - p[1]) * dx) / l
        if (d > far) { far = d; at = i }
      }
      if (at < 0) return
      keep.add(at); split(a, at); split(at, b)
    }
    split(0, ring.length >> 1); split(ring.length >> 1, ring.length)
    return ring.filter((_, i) => keep.has(i))
  })
  return { ...section, contours }
}
