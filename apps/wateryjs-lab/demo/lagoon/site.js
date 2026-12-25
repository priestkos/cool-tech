import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three'
import { cobbleShape } from '../../src/index.js'
import { landElevation } from '../../src/lagoon/inputs.js'

// The R04 site in metres, Y up, water level 0. A sand bank rises to the
// right of the default camera to 0.4 m below the surface; its crest runs
// diagonally away into the deeper, bluer lagoon. A low grey shore closes
// the horizon 110–300 m out. Stones are small, separate and half buried.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

function hash(i, j, seed) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function noise(x, z, seed) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (1 - b) * ((1 - a) * hash(i, j, seed) + a * hash(i + 1, j, seed)) + b * ((1 - a) * hash(i, j + 1, seed) + a * hash(i + 1, j + 1, seed))
}

export const land = Object.freeze({ base: .046, amplitudes: Object.freeze([.017, .011, .007, .004]), phases: Object.freeze([1.1, 4.0, 2.3, .7]), radius: 178 })

// Hand-placed, mutually separate stones: x, z, size (x, y, z), yaw, form.
const stoneLayout = [
  [.031, -.751, .152, .119, .13, .6, 0],
  [-1.2, -3.0, .1, .072, .085, 2.1, 1],
  [1.6, -3.7, .14, .1, .12, 4.2, 2],
  [-2.7, -6.4, .22, .14, .18, 1.3, 3],
  [2.49, -3.21, .415, .36, .362, 5.1, 1],
  [.85, -8.6, .25, .16, .2, .4, 2]
]

export function createSite(seed = 6138) {
  const s = seed % 100000
  const n = (x, z, k) => noise(x, z, s * 7 + k)
  function shoal(x, z) {
    const rx = x - 3.5, rz = z + 1
    const along = -.36 * rx - .933 * rz
    const across = -.933 * rx + .36 * rz + .01 * along * along - .25 * Math.sin(along * .32)
    const crest = -.505 - .05 * Math.max(along, 0) + .012 * Math.min(along, 0) + .06 * (n(x * .25, z * .25, 3) - .5)
    const floor = -1.95 - .125 * Math.max(0, -z - 3) - .125 * Math.max(0, -x - 2) + .14 * (n(x * .18, z * .18, 5) - .5)
    const width = across >= 0 ? 2.6 : 1.7
    const fall = 1 - Math.exp(-((across / width) ** 2))
    return crest + ((across >= 0 ? floor : -3.6) - crest) * fall
  }
  function height(x, z) {
    let y = shoal(x, z)
    // Megaripples on slope and floor, none on the crest itself.
    const phase = 2 * Math.PI / 1.35 * (.6 * x + .8 * z) + 2.2 * n(x * .4, z * .4, 7)
    y += .02 * Math.sin(phase) * clamp((-y - .55) / .5, 0, 1)
    y += .05 * (n(x * .6, z * .6, 9) - .5)
    const lagoon = -3 + .6 * (n(x * .03, z * .03, 13) - .5)
    y += (lagoon - y) * smooth(28, 70, Math.hypot(x, z + 6))
    const r = Math.hypot(x, z)
    if (r > 92) {
      const top = land.radius * landElevation(land, Math.atan2(x, z))
      const t = clamp((r - 104) / 74, 0, 1)
      const shore = -3 + (top + 3) * Math.pow(t, 1.35) + 1.6 * (n(x * .045, z * .045, 11) - .5) * t + .5 * (n(x * .2, z * .2, 15) - .5) * t
      y += (shore - y) * smooth(92, 108, r)
    }
    return y
  }
  function normal(x, z, out = new Vector3()) {
    const e = .04
    return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize()
  }
  // Dense near the camera, sparse on the distant shore.
  function terrainGeometry(count = 384, extent = 300, centre = [0, -4]) {
    const a = .05, map = u => extent * (a * u + (1 - a) * u * u * u)
    const position = new Float32Array(count * count * 3), normals = new Float32Array(count * count * 3), v = new Vector3()
    for (let j = 0, k = 0; j < count; j++) for (let i = 0; i < count; i++, k += 3) {
      const x = centre[0] + map(2 * i / (count - 1) - 1), z = centre[1] + map(2 * j / (count - 1) - 1)
      position[k] = x; position[k + 1] = height(x, z); position[k + 2] = z
      normal(x, z, v)
      normals[k] = v.x; normals[k + 1] = v.y; normals[k + 2] = v.z
    }
    const index = new Uint32Array((count - 1) * (count - 1) * 6)
    for (let j = 0, k = 0; j < count - 1; j++) for (let i = 0; i < count - 1; i++) {
      const p = i + j * count
      index[k++] = p; index[k++] = p + count; index[k++] = p + 1
      index[k++] = p + 1; index[k++] = p + count; index[k++] = p + count + 1
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(position, 3))
    g.setAttribute('normal', new BufferAttribute(normals, 3))
    g.setIndex(new BufferAttribute(index, 1))
    g.computeBoundingSphere()
    return g
  }
  const stones = stoneLayout.map(([x, z, sx, sy, sz, yaw, form]) => {
    // Rest on the lowest ground under the footprint, two thirds buried.
    let ground = Infinity
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 2 * Math.PI
      ground = Math.min(ground, height(x + Math.cos(a) * sx * .8, z + Math.sin(a) * sz * .8))
    }
    ground = Math.min(ground, height(x, z))
    const y = Math.max(ground + .22 * sy, height(x,z) - .17 * sy)
    return { x, y, z, size: [sx, sy, sz], yaw, form, shadow: { x, y: y + .35 * sy, z, radius: .82 * (sx + sz) / 2 } }
  })
  function meshes(sand, rock) {
    const list = [new Mesh(terrainGeometry(), sand)]
    list[0].name = 'Lagoon floor'
    const shapes = new Map()
    for (const stone of stones) {
      if (!shapes.has(stone.form)) shapes.set(stone.form, cobbleShape(stone.form))
      const mesh = new Mesh(shapes.get(stone.form), rock)
      mesh.position.set(stone.x, stone.y, stone.z)
      mesh.scale.set(...stone.size)
      mesh.rotation.y = stone.yaw
      mesh.name = 'Stone'
      list.push(mesh)
    }
    return list
  }
  // The receiver is a real surface point: the crown of the foreground stone.
  function receiver(mesh) {
    mesh.updateMatrixWorld(true)
    const p = mesh.geometry.attributes.position, nrm = mesh.geometry.attributes.normal
    let best = -1, top = -Infinity
    const v = new Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
      if (v.y > top) { top = v.y; best = i }
    }
    const point = new Vector3().fromBufferAttribute(p, best).applyMatrix4(mesh.matrixWorld)
    const normalW = new Vector3().fromBufferAttribute(nrm, best).transformDirection(mesh.matrixWorld)
    return { x: point.x, y: point.y, z: point.z, normal: [normalW.x, normalW.y, normalW.z] }
  }
  return {
    level: 0, height, normal, land, stones, meshes, receiver,
    shadows: stones.map(s => s.shadow),
    bed: { minX: -40, maxX: 40, minZ: -60, maxZ: 20, size: 512, deep: -3, height }
  }
}
