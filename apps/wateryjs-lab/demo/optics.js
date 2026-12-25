import {
  BoxGeometry, BufferGeometry, CylinderGeometry, DataTexture, DoubleSide, Float32BufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping,
  SRGBColorSpace, Vector3
} from 'three'
import { airToWater, waterRefract } from '../src/index.js'

// Optics study (W03): from the air to the bed. A striped basin, a slanted
// post through the surface and a shadow blind above the water stand
// against the low evening sun of the lake (or the creek's high sun). The
// camera descends through the surface with roll, looks up from below and
// pans rapidly. Every input is a pure function of time; a rewind replays
// fixed 1/60 s ticks from calm water.
export const opticsPeriod = 12
const rate = 60
export const opticsStripe = .2

// Camera keys [t, height, yaw, pitch, roll] around the probe site of each
// scene. Heights are metres relative to the mean level.
export const opticsKeys = [
  [0, .3, -.12, -.46, 0], [1.5, .1, -.1, -.2, .12], [2.1, .012, -.08, -.07, .2],
  [3, -.06, -.08, -.07, .1], [3.8, -.14, -.1, -.16, 0], [5, -.2, -.08, .12, -.04],
  [6, -.25, -.06, .34, -.07], [6.6, -.25, -.06, .34, -.07], [7, -.26, .5, .3, -.02],
  [7.5, -.27, -.32, .42, .03], [8, -.28, -.06, .6, 0], [9, -.3, 0, 1.05, 0],
  [10.5, -.1, -.08, .2, 0], [12, .3, -.12, -.46, 0]
]
const sites = {
  lake: { x: 2.6, z: 2.0, scale: 1, share: .55,
    post: { x: 2.25, z: 1.25, tilt: [.5, 1, .08], length: 1.1, radius: .034 },
    basin: { minX: 1.72, maxX: 3.38, minZ: -.5, maxZ: 2.3, walls: true },
    blind: { x: 1.92, z: .55, bottom: .03, top: .16, width: .72 } },
  creek: { x: .08, z: 1.04, scale: .52, share: .75,
    post: { x: -.06, z: .42, tilt: [.45, 1, .06], length: .62, radius: .026 },
    basin: { minX: -.62, maxX: .78, minZ: -.75, maxZ: 1.2, walls: false },
    blind: { x: -.36, z: .02, bottom: .05, top: .17, width: .5 } }
}
/** Plant-free rectangles per scene so that nothing floats over the basin. */
export const opticsClearing = {
  lake: { minX: 1.3, maxX: 3.8, minZ: -.9, maxZ: 3.3 },
  creek: { minX: -.8, maxX: .95, minZ: -.9, maxZ: 1.6 }
}

function smooth(t) { return t * t * (3 - 2 * t) }
/** Camera pose at study time t: [height, yaw, pitch, roll], smooth between keys. */
export function opticsPose(t, out = [0, 0, 0, 0]) {
  const u = ((t % opticsPeriod) + opticsPeriod) % opticsPeriod
  let i = 0
  while (i < opticsKeys.length - 2 && opticsKeys[i + 1][0] <= u) i++
  const a = opticsKeys[i], b = opticsKeys[i + 1], f = smooth(Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))))
  for (let k = 0; k < 4; k++) out[k] = a[k + 1] + (b[k + 1] - a[k + 1]) * f
  return out
}

// Light and dark bands along u with one texel of linear transition.
function stripes() {
  const n = 64, data = new Uint8Array(n * 4 * 4)
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
    const k = 4 * (j * n + i), light = i < n / 2
    data.set(light ? [212, 206, 192, 255] : [34, 36, 40, 255], k)
  }
  const map = new DataTexture(data, n, 4)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}

// Floor of the basin draped 6 mm over the real bed. u runs along x, so the
// bands are straight lines along the view axis of the study camera: they
// stay resolved at grazing angles and show every refracted kink.
function floorGeometry(bed, { minX, maxX, minZ, maxZ }) {
  const g = new PlaneGeometry(maxX - minX, maxZ - minZ, Math.ceil((maxX - minX) / .02), Math.ceil((maxZ - minZ) / .02))
    .rotateX(-Math.PI / 2).translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2)
  const p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    p.setY(i, bed(x, z) + .006)
    uv.setXY(i, (x - minX) / opticsStripe, (z - minZ) / opticsStripe)
  }
  g.computeVertexNormals()
  return g
}

// A thin wall along z from below the bed to `top`, stripes along z.
function wallGeometry(bed, x, minZ, maxZ, top) {
  const n = Math.ceil((maxZ - minZ) / .02), position = [], uv = [], index = []
  for (let i = 0; i <= n; i++) {
    const z = minZ + (maxZ - minZ) * i / n, low = bed(x, z) - .04
    position.push(x, low, z, x, top, z)
    uv.push((z - minZ) / opticsStripe, 0, (z - minZ) / opticsStripe, 1)
    if (i) { const k = 2 * i; index.push(k - 2, k - 1, k, k - 1, k + 1, k) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Post with dark rings every 10 cm along its axis (base at the origin).
function postGeometry(radius, length) {
  const g = new CylinderGeometry(radius, radius, length, 28, Math.ceil(length / .005), false).translate(0, length / 2, 0)
  const p = g.attributes.position, colour = []
  for (let i = 0; i < p.count; i++) {
    const s = p.getY(i) / .1, band = s - Math.floor(s)
    const v = band < .2 ? .045 : .58
    colour.push(v, v * .97, v * .91)
  }
  g.setAttribute('color', new Float32BufferAttribute(colour, 3))
  return g
}

// A dive on the ordinary bed. Keep the tank, targets, blind and insets in
// the calibration view only. Both views use identical camera keyframes.
function transit(water,spot,lake,bed) {
  const pose = [], at = new Vector3(), forward = new Vector3(), light = {}
  const x = spot.post.x, z = spot.post.z, y = bed(x,z)
  let time = 0
  return {
    pose(view,t,camera,orbitTarget) {
      if (view && view !== 'transit') return false
      opticsPose(t,pose)
      const [h,yaw,pitch,roll] = pose
      const heading = yaw + (lake ? .28 : -.08)
      camera.position.set(spot.x, Math.max(h * spot.scale, bed(spot.x,spot.z)+.048), spot.z)
      forward.set(Math.sin(heading)*Math.cos(pitch), Math.sin(pitch), -Math.cos(heading)*Math.cos(pitch))
      at.copy(camera.position).add(forward)
      camera.up.set(0,1,0).applyAxisAngle(forward,roll*.45)
      camera.lookAt(at)
      camera.up.set(0,1,0)
      orbitTarget?.copy(at)
      return true
    },
    update(t) { if(t < time)water.clear();time=t;return t },
    proof() {
      water.sunlight(x,y,z,light,time)
      return { study:'optics', value:light.irradiance, unit:'relative sunlight at bed', receiver:[x,y,z],
        focus:light.focus, transmission:light.transmission, leg:light.leg }
    },
    dispose() { water.clear() }
  }
}

export function opticsStudy(scene, water, { renderer, site, inspect = false } = {}) {
  if (!site?.bed) throw new Error('Optics study needs a scene bed')
  const lake = !!site.lake, spot = sites[lake ? 'lake' : 'creek']
  // Drape on the rendered floor where known, else on the analytic bed.
  const bed = site.ground ?? site.bed
  if (!inspect) return transit(water,spot,lake,bed)
  const sun = scene.children.find(o => o.isDirectionalLight)
  const toSun = new Vector3().copy(sun.position).normalize()
  const meshes = [], resources = []
  const keep = (mesh, ...more) => { scene.add(mesh); meshes.push(mesh); resources.push(mesh.geometry, ...more); return mesh }
  const band = stripes()
  const tile = new MeshStandardMaterial({ map: band, roughness: .74, metalness: 0, side: DoubleSide })
  const floor = keep(new Mesh(floorGeometry(bed, spot.basin), tile), tile, band)
  floor.receiveShadow = true
  if (spot.basin.walls) for (const x of [spot.basin.minX, spot.basin.maxX]) {
    const wall = keep(new Mesh(wallGeometry(bed, x, spot.basin.minZ, spot.basin.maxZ, .075), tile))
    wall.receiveShadow = true
  }
  // Slanted post: the base is set 5 cm into the bed.
  const { post } = spot
  const axis = new Vector3(...post.tilt).normalize()
  const base = new Vector3(post.x, bed(post.x, post.z) - .05, post.z)
  const grey = new MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 })
  const pole = keep(new Mesh(postGeometry(post.radius, post.length), grey), grey)
  pole.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis))
  pole.position.copy(base)
  pole.receiveShadow = true
  // Shadow blind facing the sun on two thin legs.
  const { blind } = spot
  const black = new MeshStandardMaterial({ color: 0x111214, roughness: .9 })
  const height = blind.top - blind.bottom, middle = (blind.top + blind.bottom) / 2
  const board = keep(new Mesh(new BoxGeometry(blind.width, height, .014), black), black)
  const turn = Math.atan2(toSun.x, toSun.z)
  board.rotation.y = turn
  board.position.set(blind.x, middle, blind.z)
  const across = new Vector3(Math.cos(turn), 0, -Math.sin(turn))
  for (const side of [-.42, .42]) {
    const x = blind.x + across.x * side * blind.width, z = blind.z + across.z * side * blind.width
    const low = bed(x, z) - .03
    const leg = keep(new Mesh(new CylinderGeometry(.007, .007, middle - low, 8), black))
    leg.position.set(x, (middle + low) / 2, z)
  }
  // The blind and the post shade the scene through the water pass, with
  // the refracted entry below the surface; no straight shadow-map copy.
  const centre = base.clone().addScaledVector(axis, post.length / 2)
  const side = new Vector3().crossVectors(axis, toSun).normalize().multiplyScalar(post.radius)
  const shades = [
    { centre: [blind.x, middle, blind.z], u: across.clone().multiplyScalar(blind.width / 2).toArray(), v: [0, height / 2, 0] },
    { centre: centre.toArray(), u: axis.clone().multiplyScalar(post.length / 2).toArray(), v: side.toArray() }
  ]
  water.set({ shades, directShare: spot.share, inspect: inspect ? ['confidence', 'path', 'receiverId'] : null })
  // Waterline of the post: section of the axis with the mean level.
  const reach = -base.y / axis.y
  const contactAt = base.clone().addScaledVector(axis, reach)
  const contactRadius = post.radius * (1 + 1 / axis.y) / 2
  // Static captures see the new geometry: bed survey, air probe, shadows.
  site.settings.survey?.capture(scene)
  if (site.probe) site.probe.capture(scene, spot.x, 0, spot.z)
  if (renderer) renderer.shadowMap.needsUpdate = true
  if (sun) sun.shadow.needsUpdate = true

  // Receiver for the measurement: on the sun side of the post, mid-depth.
  const measureDepth = Math.min(.5 * (-bed(post.x, post.z)), .22)
  const along = (-measureDepth - base.y) / axis.y
  const receiver = base.clone().addScaledVector(axis, along)
  const outward = new Vector3(toSun.x, 0, toSun.z).normalize()
  outward.addScaledVector(axis, -outward.dot(axis)).normalize()
  receiver.addScaledVector(outward, post.radius + .01)

  const light = {}, q = {}, pose = [0, 0, 0, 0], ray = {}
  const eye = new Vector3(), forward = new Vector3(), up = new Vector3(), target = new Vector3()
  let tick, lens = null
  function inputs(t) {
    water.contact('post', { x: contactAt.x, z: contactAt.z, radius: contactRadius, depth: Math.min(3, -bed(contactAt.x, contactAt.z)) }, t)
  }
  function reset() {
    water.clear()
    tick = -1
  }
  // Ray against the post cylinder: nearest positive distance or Infinity.
  function hitPost(ox, oy, oz, dx, dy, dz) {
    const px = ox - base.x, py = oy - base.y, pz = oz - base.z
    const da = dx * axis.x + dy * axis.y + dz * axis.z, pa = px * axis.x + py * axis.y + pz * axis.z
    const ux = dx - da * axis.x, uy = dy - da * axis.y, uz = dz - da * axis.z
    const vx = px - pa * axis.x, vy = py - pa * axis.y, vz = pz - pa * axis.z
    const a = ux * ux + uy * uy + uz * uz, b = 2 * (ux * vx + uy * vy + uz * vz), c = vx * vx + vy * vy + vz * vz - post.radius ** 2
    const disc = b * b - 4 * a * c
    if (a < 1e-9 || disc < 0) return Infinity
    for (const s of [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)]) {
      const h = pa + s * da
      if (s > 1e-4 && h >= 0 && h <= post.length) return s
    }
    return Infinity
  }
  // March a ray to the first sign change of f, then bisect. Metres.
  function march(ox, oy, oz, dx, dy, dz, f, limit) {
    let last = 0, prev = f(ox, oy, oz)
    for (let s = .01; s <= limit; s += .01 + s * .02) {
      const now = f(ox + dx * s, oy + dy * s, oz + dz * s)
      if (Math.sign(now) !== Math.sign(prev)) {
        let lo = last, hi = s
        for (let k = 0; k < 24; k++) {
          const mid = (lo + hi) / 2
          if (Math.sign(f(ox + dx * mid, oy + dy * mid, oz + dz * mid)) === Math.sign(prev)) lo = mid
          else hi = mid
        }
        return (lo + hi) / 2
      }
      last = s; prev = now
    }
    return Infinity
  }
  // CPU survey of the central pixel: ordered air and water lengths through
  // the analytic surface (refraction or total internal reflection) to the
  // first receiver among bed, post and sky.
  function centreTransit(t) {
    const surface = (x, y, z) => y - water.heightAt(x, z, t)
    const ground = (x, y, z) => y - bed(x, z)
    let ox = eye.x, oy = eye.y, oz = eye.z, dx = forward.x, dy = forward.y, dz = forward.z
    const out = { air: 0, water: 0, receiver: 'sky', interface: 'none' }
    let wet = surface(ox, oy, oz) < 0
    for (let leg = 0; leg < 3; leg++) {
      const toSurface = march(ox, oy, oz, dx, dy, dz, surface, 6)
      const toPost = hitPost(ox, oy, oz, dx, dy, dz)
      const toBed = wet ? march(ox, oy, oz, dx, dy, dz, ground, 6) : Infinity
      const near = Math.min(toSurface, toPost, toBed)
      if (!Number.isFinite(near)) { out[wet ? 'water' : 'air'] += 6; out.receiver = wet ? 'column' : 'sky'; break }
      out[wet ? 'water' : 'air'] += near
      if (near === toPost) { out.receiver = 'post'; break }
      if (near === toBed) { out.receiver = 'bed'; break }
      ox += dx * near; oy += dy * near; oz += dz * near
      water.query(ox, oz, q, t)
      const sign = wet ? -1 : 1
      if (waterRefract(dx, dy, dz, q.nx * sign, q.ny * sign, q.nz * sign, wet ? 1 / airToWater : airToWater, ray)) {
        dx = ray.x; dy = ray.y; dz = ray.z; wet = !wet
        out.interface = wet ? 'refracted down' : 'window'
      } else {
        const d = 2 * (dx * q.nx + dy * q.ny + dz * q.nz)
        dx -= d * q.nx; dy -= d * q.ny; dz -= d * q.nz
        out.interface = 'total internal reflection'
      }
      ox += dx * .002; oy += dy * .002; oz += dz * .002
    }
    return out
  }
  return {
    shades, receiver,
    pose(view, t, camera, orbitTarget) {
      lens = camera
      if (view !== 'transit') return false
      opticsPose(t, pose)
      const [h, yaw, pitch, roll] = pose, s = spot.scale
      eye.set(spot.x, h * s, spot.z)
      forward.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
      target.copy(eye).add(forward)
      // Roll about the line of sight; lookAt reads camera.up once.
      up.set(0, 1, 0).applyAxisAngle(forward, roll)
      camera.position.copy(eye)
      camera.up.copy(up)
      camera.lookAt(target)
      camera.up.set(0, 1, 0)
      orbitTarget?.copy(target)
      return true
    },
    update(seconds) {
      const t = ((seconds % opticsPeriod) + opticsPeriod) % opticsPeriod
      const now = Math.floor(t * rate + 1e-6)
      if (tick === undefined || now < tick) reset()
      // Replay every missing tick so the history never depends on frame rate.
      for (let k = tick + 1; k < now; k++) {
        inputs(k / rate)
        water.advance(k / rate)
      }
      inputs(t)
      tick = now
      return t
    },
    proof() {
      const t = water.stats.time
      water.sunlight(receiver.x, receiver.y, receiver.z, light, t)
      // The central pixel of the camera that actually drew the frame.
      if (lens) { eye.copy(lens.position); lens.getWorldDirection(forward) }
      const path = centreTransit(t)
      return { study: 'optics', value: +light.irradiance.toFixed(5),
        unit: 'direct sun flux at the submerged post receiver relative to the dry unshaded sun (1)',
        receiver: receiver.toArray().map(v => +v.toFixed(3)),
        entry: [+light.entryX.toFixed(4), +light.entryZ.toFixed(4)], leg: +light.leg.toFixed(4),
        focus: +light.focus.toFixed(4), det: +light.det.toFixed(4), transmission: +light.transmission.toFixed(4),
        transmittance: +light.transmittance.toFixed(4), open: +light.open.toFixed(4), canopy: +light.canopy.toFixed(3),
        iterations: light.iterations, converged: light.converged, conditioned: light.conditioned,
        centre: { air: +path.air.toFixed(4), water: +path.water.toFixed(4), receiver: path.receiver, interface: path.interface },
        camera: eye.toArray().map(v => +v.toFixed(4)), optics: water.stats.optics }
    },
    dispose() {
      water.contact('post', null)
      water.set({ shades: null, inspect: null, directShare: site.settings.directShare ?? .6 })
      for (const m of meshes) m.removeFromParent()
      for (const r of new Set(resources)) r.dispose()
      water.clear()
    }
  }
}
