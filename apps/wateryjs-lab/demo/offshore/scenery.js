// Restrained distant scenery in warm and cool greys: two headland layers in
// the haze, a few separate sea stacks at the nearer foot (instanced, placed
// without overlap) and a far vessel. Earth-fixed objects move with the water
// in the ship frame and wrap far beyond the fog so long runs stay bounded.
import * as T from 'three'
import { hash01, mulberry32 } from '../../src/offshore/index.js'

function ridge(seed, x) {
  let h = 0, a = 1, f = 1 / 260
  for (let o = 0; o < 5; o++) {
    const i = Math.floor(x * f), u = x * f - i
    const s = u * u * (3 - 2 * u)
    h += a * (hash01(i, o, seed) * (1 - s) + hash01(i + 1, o, seed) * s)
    a *= 0.48; f *= 2.1
  }
  return h / 1.9
}

function headland({ width, depth, height, seed, cliff = 0.25 }) {
  const nx = 120, nz = 20
  const positions = [], index = []
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * width
    const v = j / nz                     // 0 at the sea side, 1 inland
    const ends = Math.sin(Math.PI * i / nx) ** 0.6
    const crest = height * (0.45 + 0.75 * ridge(seed, x + 4000)) * ends
    const rise = v < cliff ? (v / cliff) ** 0.55 : 1 - 0.25 * ((v - cliff) / (1 - cliff)) ** 2
    const y = -18 + (crest + 18) * Math.max(0, rise) * (0.85 + 0.15 * ridge(seed + 9, x * 3.1 + j * 40))
    positions.push(x, y, -v * depth)
    if (i && j) {
      const a = (j - 1) * (nx + 1) + i - 1, b = a + 1, c = a + nx + 1, d = c + 1
      index.push(a, b, c, b, d, c)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function stack(random) {
  const g = new T.IcosahedronGeometry(1, 2)
  const p = g.getAttribute('position')
  const k = random() * 10
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const n = 1 + 0.16 * Math.sin(3.1 * x + k) * Math.sin(2.7 * z - k) + 0.08 * Math.sin(7 * y + k)
    p.setXYZ(i, x * n, Math.max(-0.6, y) * n * 1.4, z * n * 0.85)
  }
  g.computeVertexNormals()
  return g
}

export function buildScenery(seed) {
  const group = new T.Group()
  group.name = 'Distant scenery'
  const warm = new T.MeshStandardMaterial({ color: 0x5f5b56, roughness: 0.96, metalness: 0 })
  const cool = new T.MeshStandardMaterial({ color: 0x555b60, roughness: 0.96, metalness: 0 })
  const items = []
  const near = new T.Mesh(headland({ width: 1500, depth: 420, height: 115, seed: seed + 1 }), warm)
  near.position.set(-700, 0, -1450)
  near.rotation.y = 0.12
  const far = new T.Mesh(headland({ width: 2600, depth: 600, height: 190, seed: seed + 2, cliff: 0.4 }), cool)
  far.position.set(400, 0, -2550)
  far.rotation.y = -0.05
  items.push(near, far)

  // Separate stacks at the foot of the near headland: no overlaps.
  const random = mulberry32(seed ^ 0x5717)
  const geometry = stack(random)
  const rocks = new T.InstancedMesh(geometry, warm, 7)
  const placed = []
  const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3()
  let n = 0
  for (let tries = 0; tries < 200 && n < 7; tries++) {
    const x = -1100 + random() * 800, z = -1370 + random() * 60, r = 6 + random() * 14
    if (placed.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * 1.5)) continue
    placed.push({ x, z, r })
    q.setFromAxisAngle(new T.Vector3(0, 1, 0), random() * 6.28)
    m.compose(p.set(x, r * 0.25, z), q, s.set(r, r * (0.8 + random() * 0.9), r))
    rocks.setMatrixAt(n++, m)
  }
  rocks.count = n
  items.push(rocks)

  // A far work vessel, hull and house only.
  const ship = new T.Group()
  const hull = new T.Mesh(new T.BoxGeometry(46, 5, 11), cool)
  hull.position.y = 1.5
  const house = new T.Mesh(new T.BoxGeometry(12, 7, 9), warm)
  house.position.set(12, 7.5, 0)
  ship.add(hull, house)
  ship.position.set(820, 0, -1250)
  ship.rotation.y = 0.4
  items.push(ship)
  for (const o of items) {
    o.userData.origin = o.position.x
    group.add(o)
  }

  // Earth-fixed: in the ship frame the scenery moves with the water flow.
  function update(seconds, flowX) {
    for (const o of items) {
      const x = o.userData.origin + flowX * seconds
      o.position.x = ((x + 4800) % 9600 + 9600) % 9600 - 4800
    }
  }
  function dispose() {
    for (const o of items) o.traverse(c => { if (c.isMesh) c.geometry.dispose() })
    warm.dispose(); cool.dispose()
  }
  return { group, update, dispose }
}
