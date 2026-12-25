// A grey industrial work boat (own design): lofted hull with flare and raked
// stem, low aft working deck with bulwark, forecastle with a two-tier house
// and bridge, mast, a knuckle-free crane and a stern A-frame. Body frame:
// +X bow, +Y up, +Z starboard, origin at the design waterline amidships.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export { boatForm } from './form.js'

function loftHull(form) {
  const { plan, keel, sheer, breadth, rake } = form
  const stations = 112, girth = 52
  const xs = []
  for (let i = 0; i <= stations; i++) {
    const s = i / stations
    xs.push(-plan.half + plan.length * (1 - (1 - s) ** 1.35))
  }
  const positions = [], colors = [], index = []
  const boot = new T.Color(0x383c41), plate = new T.Color(0x555d64), top = new T.Color(0x687078)
  const rows = []
  for (const sign of [-1, 1]) {
    const ring = []
    for (const x0 of xs) {
      const yk = keel(x0), yt = sheer(x0)
      const col = []
      for (let g = 0; g <= girth; g++) {
        const s = g / girth
        // Dense near the keel turn, the waterline and the sheer.
        const y = s < 0.45 ? yk + (0 - yk) * (1 - Math.cos(Math.PI * s / 0.9)) : (yt) * ((s - 0.45) / 0.55) ** 1.1
        const x = x0 + (y > 0 ? rake(x0) * (y / yt) : 0)
        const z = sign * Math.max(0.02, breadth(x0, y))
        col.push(positions.length / 3)
        positions.push(x, y, z)
        const c = y < 0.28 ? boot : y > yt - 1.1 ? top : plate
        const panel = .95 + .05*Math.sin(29*x0+sign*3) - .087*Math.max(0,Math.sin(13*x0-y*.024))**7
        const runoff = panel*(.95+.05*Math.cos(g*6.8+sign*x0))
        colors.push(c.r*runoff, c.g*runoff, c.b*runoff)
      }
      ring.push(col)
    }
    rows.push(ring)
  }
  // Shell faces, outward for both sides.
  for (const [k, ring] of rows.entries()) {
    const starboard = k === 1
    for (let i = 0; i < ring.length - 1; i++) for (let g = 0; g < girth; g++) {
      const a = ring[i][g], b = ring[i + 1][g], c = ring[i][g + 1], d = ring[i + 1][g + 1]
      if (starboard) index.push(a, b, c, c, b, d)
      else index.push(a, c, b, c, d, b)
    }
  }
  // Keel seam and stem: join port and starboard.
  const port = rows[0], star = rows[1]
  for (let i = 0; i < port.length - 1; i++) index.push(port[i][0], port[i + 1][0], star[i][0], star[i][0], port[i + 1][0], star[i + 1][0])
  const last = port.length - 1
  for (let g = 0; g < girth; g++) {
    const a = port[last][g], b = star[last][g], c = port[last][g + 1], d = star[last][g + 1]
    index.push(a, c, b, b, c, d)
  }
  // Transom: fan from the centre.
  const centre = positions.length / 3
  positions.push(-plan.half, (keel(-plan.half) + sheer(-plan.half)) / 2, 0)
  colors.push(plate.r, plate.g, plate.b)
  for (let g = 0; g < girth; g++) {
    index.push(centre, port[0][g + 1], port[0][g])
    index.push(centre, star[0][g], star[0][g + 1])
  }
  index.push(centre, port[0][0], star[0][0])
  index.push(centre, star[0][girth], port[0][girth])
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

// Flat deck between the inner bulwark lines from x0 to x1 at height y.
function deckPlate(form, x0, x1, y, inset = 0.32) {
  const n = 40, positions = [], index = []
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n
    const b = Math.max(0.05, form.breadth(x, y) - inset)
    const xr = x + form.rake(x) * (y / form.sheer(x))
    positions.push(xr, y, -b, xr, y, b)
    if (i) { const a = (i - 1) * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function buildBoat(form, stations) {
  const group = new T.Group()
  group.name = 'Work boat'
  const mat = {
    hull: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.22, side: T.DoubleSide }),
    deck: new T.MeshStandardMaterial({ color: 0x5a5c5d, roughness: 0.86, metalness: 0.08 }),
    house: new T.MeshStandardMaterial({ color: 0xb2b6b8, roughness: 0.55, metalness: 0.08 }),
    trim: new T.MeshStandardMaterial({ color: 0x8b9094, roughness: 0.5, metalness: 0.3 }),
    glass: new T.MeshStandardMaterial({ color: 0x354956, roughness: .17, metalness: .16, emissive: 0x18272e }),
    cargo: new T.MeshStandardMaterial({ color: 0x6c6965, roughness: 0.8, metalness: 0.15 }),
    dark: new T.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.7, metalness: 0.25 })
  }
  const parts = Object.fromEntries(Object.keys(mat).map(k => [k, []]))
  const put = (key, geometry, x, y, z, rx = 0, ry = 0, rz = 0) => {
    geometry.rotateX(rx); geometry.rotateY(ry); geometry.rotateZ(rz)
    geometry.translate(x, y, z)
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name)
    parts[key].push(geometry.index ? geometry.toNonIndexed() : geometry)
  }
  const box = (key, sx, sy, sz, x, y, z, rx, ry, rz) => put(key, new T.BoxGeometry(sx, sy, sz), x, y, z, rx, ry, rz)
  const tube = (key, r, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 10) => put(key, new T.CylinderGeometry(r, r, h, seg), x, y, z, rx, ry, rz)
  // Segment between two points as a thin box (rails, booms, wires).
  const bar = (key, a, b, w, h = w) => {
    const d = new T.Vector3().subVectors(b, a), len = d.length()
    const g = new T.BoxGeometry(len, h, w)
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), d.normalize())
    g.applyQuaternion(q)
    const m = a.clone().add(b).multiplyScalar(0.5)
    put(key, g, m.x, m.y, m.z)
  }

  const hull = new T.Mesh(loftHull(form), mat.hull)
  hull.castShadow = hull.receiveShadow = true
  group.add(hull)
  const {color,position}=hull.geometry.attributes
  const base=color.array.slice()
  color.setUsage(T.DynamicDrawUsage)
  const slot = new Uint16Array(position.count), next = new Uint16Array(position.count)
  const blend = new Float32Array(position.count)
  if (stations) for(let i=0;i<position.count;i++){
    let best=Infinity,second=Infinity
    for(let k=0;k<stations.length;k++){
      const d=(position.getX(i)-stations[k].x)**2+(position.getZ(i)-stations[k].z)**2
      if(d<best){second=best;next[i]=slot[i];best=d;slot[i]=k}
      else if(d<second){second=d;next[i]=k}
    }
    const a=stations[slot[i]],b=stations[next[i]],dx=b.x-a.x,dz=b.z-a.z
    blend[i]=T.MathUtils.clamp(((position.getX(i)-a.x)*dx+(position.getZ(i)-a.z)*dz)/Math.max(1e-6,dx*dx+dz*dz),0,1)
  }
  function wet(line) {
    for(let i=0;i<position.count;i++){
      const gap=T.MathUtils.lerp(line[slot[i]],line[next[i]],blend[i])-position.getY(i)
      const wetFraction=T.MathUtils.smoothstep(gap,-.27,.1)
      const q=1-.55*wetFraction
      color.setXYZ(i,base[3*i]*q,base[3*i+1]*q,base[3*i+2]*(q+.044*wetFraction))
    }
    color.needsUpdate=true
  }

  const step = form.step, half = form.plan.half
  put('deck', deckPlate(form, -half + 0.05, step, 1.9), 0, 0, 0)
  put('deck', deckPlate(form, step - 0.3, half - 0.8, 4.4, 0.45), 0, 0, 0)
  // Forecastle front bulkhead toward the working deck.
  const bs = form.breadth(step, 3) - 0.3
  box('house', 0.3, 2.55, bs * 2, step - 0.15, 3.15, 0)

  // Two-tier house and bridge on the forecastle.
  box('house', 9.2, 2.7, 8.2, 10.2, 5.75, 0)
  box('house', 7.0, 2.5, 8.8, 10.4, 8.35, 0)
  box('trim', 7.8, 0.22, 9.6, 10.5, 9.7, 0)
  box('house', 1.4, 0.35, 11.0, 9.2, 7.2, 0)
  // Window bands: lower house, wraparound bridge glazing.
  for (let i = 0; i < 6; i++) {
    box('glass', 0.85, 0.7, 0.06, 6.6 + i * 1.42, 6.0, -4.13)
    box('glass', 0.85, 0.7, 0.06, 6.6 + i * 1.42, 6.0, 4.13)
  }
  box('glass', 6.2, 0.95, 0.06, 10.4, 8.75, -4.43)
  box('glass', 6.2, 0.95, 0.06, 10.4, 8.75, 4.43)
  box('glass', 0.06, 1.0, 8.0, 13.93, 8.75, 0, 0, 0, -0.18)
  box('glass', 0.06, 0.6, 7.0, 14.83, 5.95, 0)
  // The aft face is visible from the beam camera.
  box('glass', .07, .97, 8.15, 6.87, 8.75, 0)
  box('trim',7.9,.13,9.82,10.48,9.52,0)
  for(const s of [-1,1]) {
    box('dark',8.9,.2,.17,10.25,7.1,s*4.29)
    for(let i=0;i<6;i++) box('trim',.097,1.08,.14,7.79+i*1.05,8.75,s*4.46)
    for(let i=0;i<4;i++) box('trim',.1,1.12,.125,6.83,8.75,s*(.57+i*1.07))
    for(let i=0;i<4;i++) box('glass',.11,.7,.84,5.63,6.01,s*(.52+i*.97))
    box('trim',.15,2.4,1.03,5.56,5.58,s*2.85)
    box('glass',.17,.54,.52,5.51,6.01,s*2.85)
    for (let i=0;i<5;i++) {
      const x=-16.6+i*4.64
      const bz=form.breadth(x,2.41)
      box('dark',.16,1.38,.14,x,2.07,s*(bz+.025))
      box('dark',.58,.22,.11,x+1.6,2.22,s*(bz+.037))
      box('trim',.052,1.42,.09,x-.18,2.09,s*(bz+.048))
    }
    for (let i=0;i<19;i++) box('trim',.065,2.56,.075,-12.34+i*.311,3.20,2.3+s*1.212)
    for(let i=0;i<8;i++) box('dark',.78,.057,.083,6.15,7.24+i*.22,s*2.1)
    box('trim',.055,3.12,.065,5.51,5.58,s*.43)
  }
  for(let i=0;i<9;i++)box('trim',.075,.054,.92,5.45,4.52+i*.296,0)
  // Mast, yard and radar bar.
  tube('trim', 0.16, 6.2, 11.0, 12.9, 0)
  box('trim', 0.12, 0.12, 3.4, 11.0, 14.6, 0)
  box('dark', 0.5, 0.18, 3.0, 11.6, 12.0, 0)
  box('trim', 0.5, 0.9, 0.5, 8.0, 10.25, 2.6)
  tube('house',.41,.63,9.4,10.24,-3.15)
  tube('dark',.45,.12,9.4,10.58,-3.15)
  for (const s of [-1,1]) {
    tube('dark',.038,1.44,11,15,s*1.32)
    tube('trim',.11,.32,11,14.82,s*1.39)
    bar('trim',new T.Vector3(10,9.9,s*1.94),new T.Vector3(11,13.4,0),.052)
  }
  // Exhaust casing aft of the house.
  box('house', 1.4, 2.4, 1.0, 6.2, 8.1, 2.6)
  box('dark', 1.2, 0.25, 0.8, 6.2, 9.4, 2.6)

  // Crane on the port side of the working deck, boom aft.
  const pedestal = new T.Vector3(...form.crane.pedestal)
  tube('trim', 0.72, 2.9, pedestal.x, pedestal.y + 1.45, pedestal.z, 0, 0, 0, 16)
  box('trim', 2.4, 1.6, 1.9, pedestal.x - 0.2, pedestal.y + 3.6, pedestal.z)
  box('glass', 0.06, 0.7, 1.1, pedestal.x + 1.0, pedestal.y + 3.8, pedestal.z)
  const pivot = new T.Vector3(...form.crane.pivot)
  const tip = new T.Vector3(...form.crane.tip)
  bar('trim', pivot, tip, 0.62, 0.78)
  bar('trim', new T.Vector3(pivot.x + 0.6, pivot.y - 1.2, pivot.z), pivot.clone().lerp(tip, 0.42), 0.32)
  bar('dark',pivot.clone().add(new T.Vector3(.05,.91,0)),tip.clone().add(new T.Vector3(0,.15,0)),.064)
  bar('dark',pivot.clone().add(new T.Vector3(-.2,-1.9,0)),tip.clone().lerp(pivot,.5),.17)
  tube('dark', 0.38, 0.5, tip.x, tip.y, tip.z, Math.PI / 2)

  // Stern A-frame.
  for (const s of [-1, 1]) bar('trim', new T.Vector3(-half + 1.1, 1.9, s * 3.6), new T.Vector3(-half + 0.2, 7.6, s * 2.3), 0.42)
  box('trim', 0.5, 0.5, 5.3, -half + 0.2, 7.6, 0)

  // Working deck: cargo, hatches, bollards and a winch.
  box('cargo', 6.06, 2.59, 2.44, -9.5, 1.9 + 1.3, 2.3)
  box('dark', 4.0, 1.6, 2.2, -2.6, 1.9 + 0.8, 2.7)
  box('cargo', 3.0, 1.1, 2.0, -14.2, 1.9 + 0.55, -2.4)
  box('dark', 2.2, 1.4, 3.2, -0.2, 1.9 + 0.7, 0.6)
  box('deck', 8.0, 0.18, 3.4, -5.8, 1.99, -1.6)
  for (const x of [-16.6, -6, 2]) for (const s of [-1, 1]) tube('dark', 0.18, 0.6, x, 2.2, s * 4.5)

  // Railings on the forecastle and around the bridge roof, bulwark cap aft.
  const rail = (y, x0, x1, inset, height = 1.05, posts = 1.6) => {
    for (const s of [-1, 1]) {
      const n = Math.max(2, Math.round((x1 - x0) / posts))
      let prev = null
      for (let i = 0; i <= n; i++) {
        const x = x0 + (x1 - x0) * i / n
        const z = s * (form.breadth(x, y) - inset)
        const xr = x + form.rake(x) * (y / form.sheer(x))
        const p = new T.Vector3(xr, y, z)
        bar('trim', p, p.clone().add(new T.Vector3(0, height, 0)), 0.06)
        const t = p.clone().add(new T.Vector3(0, height, 0))
        const mid = p.clone().add(new T.Vector3(0, height * 0.5, 0))
        if (prev) { bar('trim', prev[0], t, 0.055); bar('trim', prev[1], mid, 0.045) }
        prev = [t, mid]
      }
    }
  }
  rail(4.4, step + .4, half - 1.5, .15, 2.01, 1.3)
  rail(2.94,-half+.51,step-1.6,.06,.80,1.7)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const x = -half + 0.3 + i * (step - 0.6 + half) / 25
      const z = s * (form.breadth(x, 2.95) - 0.06)
      bar('trim', new T.Vector3(x - 0.75, 2.97, z), new T.Vector3(x + 0.75, 2.97, z), 0.22, 0.08)
    }
  }
  for (const s of [-1, 1]) {
    bar('trim', new T.Vector3(7.0, 9.85, s * 4.7), new T.Vector3(14.1, 9.85, s * 4.7), 0.05)
    for (let i = 0; i <= 5; i++) bar('trim', new T.Vector3(7.0 + i * 1.42, 9.8, s * 4.7), new T.Vector3(7.0 + i * 1.42, 10.8, s * 4.7), 0.05)
    bar('trim', new T.Vector3(7.0, 10.8, s * 4.7), new T.Vector3(14.1, 10.8, s * 4.7), 0.05)
  }

  for (const [key, list] of Object.entries(parts)) {
    if (!list.length) continue
    const geometry = mergeGeometries(list, false)
    for (const g of list) g.dispose()
    geometry.computeVertexNormals()
    const mesh = new T.Mesh(geometry, mat[key])
    mesh.castShadow = mesh.receiveShadow = true
    mesh.name = 'Work boat ' + key
    group.add(mesh)
  }
  group.matrixAutoUpdate = false

  // Hook block on a wire that hangs from the jib tip in world vertical.
  const wire = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1, 6), mat.dark)
  const block = new T.Mesh(new T.BoxGeometry(0.5, 0.7, 0.4), mat.dark)
  wire.castShadow = block.castShadow = true
  wire.name = 'Crane wire'; block.name = 'Hook block'

  function dispose() {
    group.traverse(o => { if (o.isMesh) o.geometry.dispose() })
    wire.geometry.dispose(); block.geometry.dispose()
    for (const m of Object.values(mat)) m.dispose()
  }
  return { group, tip, wet, wire, block, dispose }
}
