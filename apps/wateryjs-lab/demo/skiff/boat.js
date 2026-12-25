// An original open outboard skiff in neutral greys, built from the analytic
// hull form so the mesh, buoyancy, dry-interior mask and shadow agree.
// Group origin = centre of gravity; child `frame` = hull frame (z = −s).
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const grey = (l, warm = 0) => new T.Color(l * (1 + 0.03 * warm), l, l * (1 - 0.04 * warm))

function skin(hull, inset, flip) {
  const ns = 56, nk = 7, nt = 7
  const rows = []
  for (let i = 0; i <= ns; i++) {
    // Denser stations toward the bow where the entry turns quickly.
    const a = i / ns, s = -hull.half + hull.length * (1 - Math.pow(1 - a, 1.35)) * 0.9995
    const b = Math.max(hull.breadth(s) - inset, 0.0005), c = hull.chine(s), k = hull.keel(s) + inset * 1.2, h = hull.sheer(s)
    const cx = Math.max(c.x - inset, 0.0004), cy = Math.max(c.y + inset * 0.6, k + 0.002)
    const line = []
    for (let j = 0; j <= nk; j++) { const f = j / nk; line.push([cx * f, k + (cy - k) * Math.pow(f, 1.08)]) }
    for (let j = 1; j <= nt; j++) { const f = j / nt; line.push([cx + (b - cx) * f + 0.012 * Math.sin(Math.PI * f), cy + (h - cy) * f]) }
    rows.push({ s, line })
  }
  const pos = [], idx = []
  const w = rows[0].line.length
  for (const side of [-1, 1]) {
    const base = pos.length / 3
    for (const { s, line } of rows) for (const [x, y] of line) pos.push(side * x, y, -s)
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) {
      const a = base + i * w + j, b = a + 1, c = a + w, d = c + 1
      const tri = side > 0 !== flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]
      idx.push(...tri)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function transomPanel(hull, inset = 0) {
  const s = -hull.half + 0.002, shape = new T.Shape()
  const b = hull.breadth(s), c = hull.chine(s), k = hull.keel(s), h = hull.sheer(s)
  shape.moveTo(0, k); shape.lineTo(c.x, c.y); shape.lineTo(b, h); shape.lineTo(-b, h); shape.lineTo(-c.x, c.y); shape.lineTo(0, k)
  const g = new T.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false })
  g.translate(0, 0, -s - 0.035 + inset)
  return g
}

function railCurve(hull, side, lift = 0, inset = 0) {
  const pts = []
  for (let i = 0; i <= 40; i++) {
    const s = -hull.half + 0.01 + (hull.length - 0.06) * i / 40
    pts.push(new T.Vector3(side * Math.max(hull.breadth(s) - inset, 0.004), hull.sheer(s) + lift, -s))
  }
  return new T.CatmullRomCurve3(pts)
}

function mergeBucket(geometries) {
  if (geometries.length === 1) return geometries[0]
  // Preserve vertex sharing on the dense hull skin. The few unindexed
  // cap triangles get a sequential index when joining an indexed part.
  const indexed = geometries.some(g => g.index)
  const uv = geometries.some(g => g.attributes.uv)
  for (const g of geometries) {
    const n = g.attributes.position.count
    if (indexed && !g.index) g.setIndex(Array.from({length:n}, (_,i) => i))
    if (uv && !g.attributes.uv) g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2))
  }
  const merged = mergeGeometries(geometries)
  for (const g of geometries) g.dispose()
  if (!merged) throw new Error('Failed to merge boat geometries')
  return merged
}

export function buildBoat(hull) {
  const group = new T.Group(), frame = new T.Group()
  group.name = 'Skiff'
  frame.position.z = hull.centre
  group.add(frame)
  const outer = new T.MeshStandardMaterial({ color: grey(0.63, 0.2), roughness: 0.48, metalness: 0.1 })
  const inner = new T.MeshStandardMaterial({ color: grey(0.5, 0.3), roughness: 0.62, metalness: 0.2, side: T.FrontSide })
  const wood = new T.MeshStandardMaterial({ color: grey(0.42, 1), roughness: 0.8, metalness: 0 })
  const boards = new T.MeshStandardMaterial({ color: grey(0.36, 0.9), roughness: 0.86, metalness: 0 })
  const rail = new T.MeshStandardMaterial({ color: grey(0.55), roughness: 0.42, metalness: 0.5 })
  const cowl = new T.MeshStandardMaterial({ color: grey(0.78, -0.2), roughness: 0.32, metalness: 0.1 })
  const dark = new T.MeshStandardMaterial({ color: grey(0.15), roughness: 0.5, metalness: 0.2 })
  // Collect submeshes by (rigid parent, exact material) to batch into one draw call each.
  const buckets = new Map()
  const add = (geometry, material, parent = frame) => {
    let byMat = buckets.get(parent)
    if (!byMat) buckets.set(parent, byMat = new Map())
    let list = byMat.get(material)
    if (!list) byMat.set(material, list = [])
    list.push(geometry)
  }
  add(skin(hull, 0, false), outer)
  add(skin(hull, 0.022, true), inner)
  add(transomPanel(hull), outer)
  for (const side of [-1, 1]) {
    add(new T.TubeGeometry(railCurve(hull, side, 0.004, 0.006), 80, 0.024, 8), rail)
    add(new T.TubeGeometry(railCurve(hull, side, -0.07, -0.012), 80, 0.012, 6), rail)
  }
  // Ribs along the inner skin.
  for (let i = 0; i < 9; i++) {
    const s = -hull.half + 0.35 + i * (hull.length * 0.78) / 8
    const pts = []
    const b = hull.breadth(s) - 0.03, c = hull.chine(s), k = hull.keel(s) + 0.03, h = hull.sheer(s) - 0.04
    for (const side of [-1, 1]) {
      const list = [[0, k], [side * (c.x - 0.02), c.y + 0.02], [side * b, h]]
      for (const [x, y] of side < 0 ? list.reverse() : list.slice(1)) pts.push(new T.Vector3(x, y, -s))
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'centripetal'), 24, 0.011, 5), inner)
  }
  // Floor boards between the chines.
  for (let n = -3; n <= 3; n++) {
    const x = n * 0.095
    const len = hull.length * 0.66
    const s0 = -hull.half + 0.25 + len / 2
    const y = Math.max(hull.keel(s0) + 0.055 + Math.abs(x) * 0.5, hull.chine(s0).y - 0.01)
    const g = new T.BoxGeometry(0.085, 0.018, len * (1 - Math.abs(n) * 0.06))
    g.translate(x, y, -s0)
    add(g, boards)
  }
  // Thwarts (bow seat, middle, stern) and their knees.
  const seats = [[1.25, 0.24], [0.15, 0.25], [-1.42, 0.3]]
  for (const [s, depth] of seats) {
    const b = hull.breadth(s) - 0.03, h = hull.sheer(s) - 0.13
    const g = new T.BoxGeometry(2 * b, 0.032, depth)
    g.translate(0, h, -s)
    add(g, wood)
    for (const side of [-1, 1]) {
      const k = new T.BoxGeometry(0.03, 0.11, depth * 0.7)
      k.translate(side * (b - 0.02), h - 0.06, -s)
      add(k, inner)
    }
  }
  // Bow deck cap.
  {
    const s0 = hull.half - 0.45, shape = new T.Shape()
    shape.moveTo(-hull.breadth(s0), 0)
    for (let i = 0; i <= 12; i++) { const s = s0 + 0.45 * i / 12; shape.lineTo(hull.breadth(s) * (i === 12 ? 0 : 1), s - s0) }
    for (let i = 12; i >= 0; i--) { const s = s0 + 0.45 * i / 12; shape.lineTo(-hull.breadth(s) * (i === 12 ? 0 : 1), s - s0) }
    const g = new T.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    g.translate(0, hull.sheer(s0) - 0.01, -s0)
    add(g, inner)
  }
  // Outboard motor on a transom bracket; `motor` turns about the steering axis.
  const sT = -hull.half, top = hull.sheer(sT)
  const bracket = new T.BoxGeometry(0.2, 0.16, 0.06)
  bracket.translate(0, top - 0.02, -sT + 0.05)
  add(bracket, dark)
  const motor = new T.Group()
  motor.position.set(0, top, -sT + 0.12)
  frame.add(motor)
  const head = new RoundedBoxGeometry(.365,.315,.515,4,.087)
  head.translate(0, .224, .114)
  add(head, cowl, motor)
  for(let i=0;i<3;i++) {
    const vent = new RoundedBoxGeometry(.23,.012,.026,1,.005)
    vent.translate(0,.15+i*.023,.364)
    add(vent,dark,motor)
  }
  const lower = new T.BoxGeometry(0.2, 0.12, 0.32)
  lower.translate(0, 0.08, 0.05)
  add(lower, cowl, motor)
  const band = new RoundedBoxGeometry(.36,.034,.502,2,.017)
  band.translate(0,.087,.113)
  add(band, dark, motor)
  // A lens-shaped leg, long enough to keep the propeller wet at every trim.
  const foil = new T.Shape()
  foil.moveTo(0, -.075)
  foil.quadraticCurveTo(.052, -.02, .034, .075)
  foil.lineTo(-.034, .075)
  foil.quadraticCurveTo(-.052, -.02, 0, -.075)
  const shaft = new T.ExtrudeGeometry(foil, { depth: 0.78, bevelEnabled: false, curveSegments: 6 })
  shaft.rotateX(Math.PI / 2)
  shaft.translate(0, 0.02, 0.04)
  add(shaft, dark, motor)
  const plate = new T.BoxGeometry(0.2, 0.012, 0.26)
  plate.translate(0, -0.66, 0.08)
  add(plate, dark, motor)
  const gear = new T.CapsuleGeometry(0.045, 0.2, 4, 10)
  gear.rotateX(Math.PI / 2)
  gear.translate(0, -0.79, 0.06)
  add(gear, dark, motor)
  const skeg = new T.BoxGeometry(0.014, 0.12, 0.12)
  skeg.translate(0, -0.88, 0.12)
  add(skeg, dark, motor)
  const prop = new T.Group()
  prop.position.set(0, -0.79, 0.2)
  motor.add(prop)
  for (let i = 0; i < 3; i++) {
    const blade = new T.BoxGeometry(0.06, 0.13, 0.008)
    blade.translate(0, 0.07, 0)
    blade.rotateZ(i * Math.PI * 2 / 3)
    blade.rotateY(0.45)
    add(blade, dark, prop)
  }
  const tiller = new T.CylinderGeometry(0.018, 0.022, 0.55, 8)
  tiller.rotateX(Math.PI / 2 - 0.18)
  tiller.translate(0, 0.16, -0.3)
  add(tiller, dark, motor)
  const grip = new T.CylinderGeometry(0.026, 0.026, 0.13, 10)
  grip.rotateX(Math.PI / 2 - 0.18)
  grip.translate(0, 0.21, -0.58)
  add(grip, dark, motor)
  for (const [parent, byMat] of buckets) {
    for (const [material, list] of byMat) {
      const m = new T.Mesh(mergeBucket(list), material)
      m.castShadow = m.receiveShadow = true
      parent.add(m)
    }
  }
  return { group, frame, motor, prop }
}
