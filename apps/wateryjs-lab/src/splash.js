import { DataTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter,
  LinearMipmapLinearFilter, Mesh, NormalBlending, PlaneGeometry, RGBAFormat, ShaderMaterial, UnsignedByteType, Vector4 } from 'three'

// Airborne water of an impact: torn sheets, drop clusters and mist. The
// water pass draws it after its own surface, against the same depth, so
// nothing is refracted through a film it is flying above.
//
// A source emits on fixed ticks and every flight has a closed form. The
// picture at time t therefore never depends on the frame rate, and a seek
// replays only the flights which can still be in the air.
// Metres, seconds, Y up.

const g = 9.81
export const splashKinds = { drops: 0, sheet: 1, mist: 2, beads: 3 }
// Linear drag (1/s) and the share of gravity acting on each kind.
const drag = [.85, 1.25, 3.1, .35], fall = [1, 1, .16, 1]
const gain = [1.7, 1.45, .8, 1.8]
const sat = x => Math.min(1, Math.max(0, x))

function hash(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15 | 0, 0xc2b2ae35)
  h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d)
  h = Math.imul(h ^ h >>> 12, 0x297a2d39)
  return (h ^ h >>> 15) >>> 0
}
function generator() {
  let s = 1
  const next = () => {
    s = s + 0x6d2b79f5 | 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  next.seed = v => { s = v | 0 }
  return next
}

// One tile, one kind per channel. Values are a threshold order rather than
// plain coverage: raising the threshold tears a sheet into strands.
export function splashTexture(seed = 1, n = 256) {
  const rnd = generator()
  rnd.seed(hash(seed, 77))
  const out = new Float32Array(n * n * 4)
  const lattice = Float32Array.from({ length: 4096 }, rnd)
  const value = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
    const at = (p, q) => lattice[(q & 63) * 64 + (p & 63)]
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  }
  function disc(channel, x, y, rx, ry, weight) {
    for (let j = Math.max(1, Math.floor(y - ry - 1)); j <= Math.min(n - 2, y + ry + 1); j++)
      for (let i = Math.max(1, Math.floor(x - rx - 1)); i <= Math.min(n - 2, x + rx + 1); i++) {
        const d = Math.hypot((i - x) / rx, (j - y) / ry)
        const k = 4 * (j * n + i) + channel
        // A soft rim over some 40% of the radius. Crisp flecks flicker.
        out[k] = Math.max(out[k], weight * sat((1 - d) * Math.min(1.5, Math.max(1, rx) * .8)))
      }
  }
  function scatter(channel, count, spread, small, large) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, r = Math.pow(rnd(), .62) * spread
      const size = small + (large - small) * rnd() ** 4
      disc(channel, n * (.5 + r * Math.cos(a)), n * (.5 + r * Math.sin(a)), size, size * (1 + .9 * rnd()), .5 + .5 * rnd())
    }
  }
  // Drops travel in families: short strings which thin out to the front.
  for (let i = 0; i < 15; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() ** .7 * .3, lean = (rnd() - .5) * 2.6, reach = .1 + .2 * rnd(), count = 6 + Math.floor(rnd() * 7)
    for (let j = 0; j < count; j++) {
      const f = j / count, size = (1.2 + 4.2 * rnd() ** 2) * (1 - .6 * f)
      disc(0, n * (.5 + r * Math.cos(a) + lean * reach * f + .03 * (rnd() - .5)), n * (.5 + r * Math.sin(a) + reach * (f - .5) * (1 - .25 * f)),
        size, size * (1.1 + .8 * rnd()), .55 + .45 * rnd())
    }
  }
  scatter(3, 46, .45, .9, 5.6)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = 4 * (j * n + i), x = 2 * (i + .5) / n - 1, y = 2 * (j + .5) / n - 1
    const warp = value(x * 2.3 + 9, y * 2.3 + 4) - .5
    const r = Math.hypot(x * 1.12, y) + .55 * warp
    // Strands run along the flight (Y), webbed by finer holes.
    const strand = 1 - Math.abs(2 * value(x * 7.5 + warp * 3 + 20, y * 1.7 + 31) - 1)
    const web = 1 - Math.abs(2 * value(x * 13 + 40, y * 6.2 + warp * 4) - 1)
    const grain = value(x * 29 + 3, y * 23 + 50)
    out[k + 1] = sat((1 - Math.max(Math.abs(x), Math.abs(y))) * 9 - .1) * sat(1.25 - 1.45 * r) * sat(.1 + .62 * strand + .34 * web + .3 * (grain - .5))
    const cloud = .5 * value(x * 2.1 + 5, y * 2.1 + 15) + .3 * value(x * 4.7 + 25, y * 4.7 + 8) + .2 * value(x * 11 + 2, y * 11 + 36)
    const puff = sat(1 - Math.hypot(x, y) - .18 * warp)
    out[k + 2] = puff * puff * (3 - 2 * puff) * sat(2.1 * cloud - .42)
  }
  return Uint8Array.from(out, v => Math.round(255 * sat(v)))
}

const fragment = /* glsl */`
varying vec2 vTile;varying vec2 vScreen;
varying vec4 vLight;varying vec4 vBody;
uniform sampler2D spTile;uniform highp sampler2D spDepth;uniform highp sampler2D spSurface;uniform vec4 spClip;
float spLinear(float d){d=spClip.z>.5?1.-d:d;return spClip.x/((1.-d)+d*(spClip.x/spClip.y));}
void main(){
  vec4 t=texture2D(spTile,vTile);
  float kind=vBody.y;
  float a=kind<.5?t.x:kind<1.5?t.y:kind<2.5?t.z:t.w;
  a=clamp((a-vBody.z)/(1.001-vBody.z)*vLight.w,0.,1.);
  float z=min(spLinear(textureLod(spDepth,vScreen,0.).x),spLinear(textureLod(spSurface,vScreen,0.).x));
  a*=clamp((z-vBody.x)/vBody.w,0.,1.);
  if(a<.003)discard;
  gl_FragColor=vec4(vLight.rgb*mix(vec3(.7,.76,.78),vec3(1.06),smoothstep(.1,.85,t.x*.2+a*(.45+.5*vTile.y))),a*.94);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const vertex = /* glsl */`
attribute vec4 spCentre;attribute vec4 spAxes;attribute vec4 spLight;attribute vec4 spBody;
varying vec2 vTile;varying vec2 vScreen;varying vec4 vLight;varying vec4 vBody;
void main(){
  vec2 p=spCentre.xy+position.x*spAxes.xy+position.y*spAxes.zw;
  vTile=uv;vScreen=p*.5+.5;vLight=spLight;vBody=spBody;
  gl_Position=vec4(p,0.,1.);
}`
const wgsl = /* wgsl */`fn splashShade(tileUV:vec2f,q:vec2f,light:vec4f,body:vec4f,clip:vec4f,
  tile:texture_2d<f32>,tileS:sampler,opaque:texture_depth_2d,water:texture_depth_2d)->vec4f{
  let t=textureSample(tile,tileS,tileUV);
  var a=select(select(select(t.w,t.z,body.y<2.5),t.y,body.y<1.5),t.x,body.y<.5);
  a=clamp((a-body.z)/(1.001-body.z)*light.w,0.,1.);
  let at=vec2f(q.x,1.-q.y);
  let wa=vec2i(textureDimensions(opaque));let wb=vec2i(textureDimensions(water));
  var d=vec2f(textureLoad(opaque,clamp(vec2i(at*vec2f(wa)),vec2i(0),wa-1),0),
    textureLoad(water,clamp(vec2i(at*vec2f(wb)),vec2i(0),wb-1),0));
  if(clip.z>.5){d=1.-d;}
  let z=clip.x/((1.-d)+d*(clip.x/clip.y));
  a*=clamp((min(z.x,z.y)-body.x)/body.w,0.,1.);
  return vec4f(light.rgb*mix(vec3f(.7,.76,.78),vec3f(1.06),smoothstep(.1,.85,t.x*.2+a*(.45+.5*tileUV.y))),a*.94);
}`

async function gpuMaterial(refs) {
  const [webgpu, { attribute, positionGeometry, texture, sampler, uniform, uv, varying, vec4, wgslFn }] =
    await Promise.all([import('three/webgpu'), import('three/tsl')])
  const centre = attribute('spCentre', 'vec4'), axes = attribute('spAxes', 'vec4')
  const p = centre.xy.add(axes.xy.mul(positionGeometry.x)).add(axes.zw.mul(positionGeometry.y))
  const nodes = ['spTile', 'spDepth', 'spSurface'].map(k => {
    const node = texture(refs[k].value)
    // Both depth inputs may start as one texture and diverge later.
    node.getUniformHash = () => node.uuid
    return { ref: refs[k], node }
  })
  const material = new webgpu.NodeMaterial()
  material.vertexNode = vec4(p, 0, 1)
  material.fragmentNode = wgslFn(wgsl)(uv(), varying(p.mul(.5).add(.5)), varying(attribute('spLight', 'vec4')), varying(attribute('spBody', 'vec4')),
    uniform(refs.spClip.value, 'vec4'), nodes[0].node, sampler(nodes[0].node), nodes[1].node, nodes[2].node)
  material.userData.sync = () => { for (const { ref, node } of nodes) node.value = ref.value }
  return material
}

/**
 * Splash layer for createWater().setSplash() and createSwashWater().setSplash().
 * `source` is {rate, history, reset?(), step(time, emit, random)}: one call
 * per tick, `history` the seconds to replay after a seek (Infinity: from 0).
 * emit(kind, x,y,z, vx,vy,vz, size, life, opacity=1, growth=0)
 */
export async function createSplash({ renderer, source, seed = 1, budget = 4096, sun = [-.47, .53, -.7],
  diffuse = [1, .95, .86], ambient = [.6, .67, .74], level = 0 } = {}) {
  if (!renderer?.isWebGPURenderer && !renderer?.isWebGLRenderer) throw new TypeError('Expected a Three.js renderer')
  if (!Number.isInteger(budget) || budget < 1 || budget > 16384) throw new RangeError('Invalid splash budget')
  if (typeof source?.step !== 'function' || !(source.rate > 0) || !(source.history > 0)) throw new TypeError('Expected a splash source')
  if (![...sun, ...diffuse, ...ambient, level].every(Number.isFinite)) throw new RangeError('Invalid splash light')
  const dt = 1 / source.rate, length = Math.hypot(...sun) || 1
  const [sx, sy, sz] = sun.map(v => v / length)
  // birth, x,y,z, vx,vy,vz, size, life, opacity, growth, kind, spin, tone
  const stride = 14, pool = new Float64Array(budget * stride)
  const random = generator()
  let cursor = 0, tick = null, live = 0, born = 0

  function clear() {
    for (let i = 0; i < budget; i++) pool[i * stride] = -Infinity
    cursor = 0; born = 0
  }
  clear()
  function emit(kind, x, y, z, vx, vy, vz, size, life, opacity = 1, growth = 0) {
    const k = cursor * stride
    pool[k] = born + random() * dt
    pool[k + 1] = x; pool[k + 2] = y; pool[k + 3] = z
    pool[k + 4] = vx; pool[k + 5] = vy; pool[k + 6] = vz
    pool[k + 7] = size; pool[k + 8] = life; pool[k + 9] = opacity; pool[k + 10] = growth
    pool[k + 11] = kind; pool[k + 12] = random() * 6.2832; pool[k + 13] = .84 + .24 * random()
    cursor = (cursor + 1) % budget
  }
  function update(t) {
    if (!Number.isFinite(t)) throw new RangeError('Expected finite splash time')
    const goal = Math.floor(t * source.rate + 1e-6)
    const span = Math.ceil(source.history * source.rate)
    if (tick === null || goal < tick || goal - tick > span) {
      clear()
      source.reset?.()
      tick = Number.isFinite(span) ? goal - span : Math.min(0, goal)
    }
    while (tick < goal) {
      born = tick * dt
      random.seed(hash(seed, tick))
      source.step(born, emit, random)
      tick++
    }
  }

  const geometry = new InstancedBufferGeometry()
  const quad = new PlaneGeometry(2, 2)
  geometry.index = quad.index
  for (const k of ['position', 'uv']) geometry.setAttribute(k, quad.attributes[k])
  const parts = ['spCentre', 'spAxes', 'spLight', 'spBody'].map(name => {
    const a = new InstancedBufferAttribute(new Float32Array(budget * 4), 4)
    a.setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, a)
    return a
  })
  geometry.instanceCount = 0
  const tile = new DataTexture(splashTexture(seed), 256, 256, RGBAFormat, UnsignedByteType)
  tile.magFilter = LinearFilter; tile.minFilter = LinearMipmapLinearFilter
  tile.generateMipmaps = true; tile.needsUpdate = true
  tile.name = 'WateryJS splash'
  const refs = { spTile: { value: tile }, spDepth: { value: null }, spSurface: { value: null }, spClip: { value: new Vector4() } }
  let object = null, disposed = false

  async function prepare(depth) {
    refs.spDepth.value = refs.spSurface.value = depth
    const material = renderer.isWebGPURenderer ? await gpuMaterial(refs) :
      new ShaderMaterial({ uniforms: refs, vertexShader: vertex, fragmentShader: fragment })
    Object.assign(material, { name: 'WateryJS splash', transparent: true, depthTest: false, depthWrite: false, blending: NormalBlending })
    object = new Mesh(geometry, material)
    object.name = 'WateryJS splash'
    object.frustumCulled = false
    object.renderOrder = 10
    object.visible = false
    if (material.userData.sync) object.onBeforeRender = material.userData.sync
    return object
  }

  /** Project all flights at time t. `surface` is the depth of a folded sheet, if any. */
  function frame(camera, t, depth, surface, height) {
    if (disposed) throw new Error('Splash has been disposed')
    update(t)
    refs.spDepth.value = depth
    refs.spSurface.value = surface ?? depth
    refs.spClip.value.set(camera.near, camera.far, camera.reversedDepth ? 1 : 0, 0)
    const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements
    const [centre, axes, light, body] = parts.map(a => a.array)
    const pixel = 2 / Math.max(1, height)
    let n = 0
    for (let i = 0; i < budget; i++) {
      const k = i * stride, age = t - pool[k], life = pool[k + 8]
      if (!(age >= 0 && age < life)) continue
      const kind = pool[k + 11], c = drag[kind], w = fall[kind] * g / c
      const e = Math.exp(-c * age), s = (1 - e) / c
      const vx = pool[k + 4] * e, vy = (pool[k + 5] + w) * e - w, vz = pool[k + 6] * e
      const x = pool[k + 1] + pool[k + 4] * s, y = pool[k + 2] + (pool[k + 5] + w) * s - w * age, z = pool[k + 3] + pool[k + 6] * s
      const size = pool[k + 7] + pool[k + 10] * s
      if (y < level - size) continue
      const dx = x - m[12], dy = y - m[13], dz = z - m[14]
      const depthZ = -(dx * m[8] + dy * m[9] + dz * m[10])
      if (depthZ < camera.near + .04) continue
      const cx = ((dx * m[0] + dy * m[1] + dz * m[2]) * p[0] - depthZ * p[8]) / depthZ
      const cy = ((dx * m[4] + dy * m[5] + dz * m[6]) * p[5] - depthZ * p[9]) / depthZ
      const ry = size * p[5] / depthZ
      if (Math.abs(cx) > 1 + 2 * ry || Math.abs(cy) > 1 + 2 * ry || ry < pixel) continue
      // Align with the flight on screen. The shutter stretches fast drops.
      let ux = vx * m[0] + vy * m[1] + vz * m[2], uy = vx * m[4] + vy * m[5] + vz * m[6], stretch = 1
      const speed = Math.hypot(ux, uy)
      if (kind === 2 || speed < .02) { ux = Math.sin(pool[k + 12] + .3 * age); uy = Math.cos(pool[k + 12] + .3 * age) }
      else {
        ux /= speed; uy /= speed
        stretch += Math.min(.9, speed * (kind === 1 ? .3 : .2))
      }
      const u = age / life
      // Open within a few hundredths. Sheets tear, drops thin out.
      const open = sat(age * (kind === 2 ? 9 : 30)), close = 1 - u * u * u
      // A cluster close to the eye would show its drops as large flecks.
      const near = kind === 2 ? sat((depthZ - .3) / 1.5) : sat((depthZ - .3) / (4 * size + .5)) * (1 - (kind === 1 ? ramp(.4, .9, ry) : ramp(.16, .4, ry)))
      const opacity = pool[k + 9] * open * close * near * gain[kind]
      if (opacity < .004) continue
      const o = 4 * n++, q = 1 / depthZ
      centre[o] = cx; centre[o + 1] = cy; centre[o + 2] = centre[o + 3] = 0
      const flip = pool[k + 12] > 3.14159 ? -1 : 1
      axes[o] = uy * size * q * p[0] * flip; axes[o + 1] = -ux * size * q * p[5] * flip
      axes[o + 2] = ux * size * stretch * q * p[0]; axes[o + 3] = uy * size * stretch * q * p[5]
      // Thin water forwards sunlight: bright against the sun.
      const far = Math.hypot(dx, dy, dz), mu = Math.max(0, (dx * sx + dy * sy + dz * sz) / far)
      const direct = .62 + (kind === 2 ? .85 : .6) * mu * mu * mu * mu, tone = pool[k + 13] * (.76 + .28 * sat(age * 3.2))
      for (let j = 0; j < 3; j++) light[o + j] = tone * (ambient[j] + diffuse[j] * direct)
      light[o + 3] = opacity
      body[o] = depthZ; body[o + 1] = kind
      body[o + 2] = kind === 1 ? .12 + .62 * u : kind === 2 ? 0 : .04 + .3 * u * u
      body[o + 3] = kind === 2 ? size * .9 : Math.max(.008, size * .3)
    }
    live = n
    geometry.instanceCount = n
    if (object) object.visible = n > 0
    if (n) for (const a of parts) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, 4 * n)
      a.needsUpdate = true
    }
  }
  function dispose() {
    if (disposed) return
    disposed = true
    object?.removeFromParent()
    object?.material.dispose()
    geometry.dispose(); quad.dispose(); tile.dispose()
  }
  return { prepare, frame, update, clear() { clear(); tick = null }, dispose, pool, stride,
    get object() { return object }, get count() { return live } }
}

const ramp = (a, b, x) => { const u = sat((x - a) / (b - a)); return u * u * (3 - 2 * u) }

/**
 * Splash of a plunging breaker. The falling lip ejects a second sheet from
 * the trough; before touchdown the wind strips drops off the crest. `zone`
 * is a createSurfZone(), whose arrival and energy drive both.
 */
export function createSurfSplash(zone, { width = 13, stations = 92, rate = 120, wind = 1, amount = 1 } = {}) {
  if (typeof zone?.impact !== 'function' || !(width > 0) || !Number.isInteger(stations) || stations < 1 || !(amount >= 0))
    throw new TypeError('Expected a surf zone')
  const lines = [], pitch = width / stations, dt = 1 / rate
  for (let i = 0; i < stations; i++) {
    const x = (i + .5) * pitch - width / 2
    lines.push({ line: zone.transect(x), old: {}, next: {}, taper: 1 - ramp(.36, .5, Math.abs(x) / width) })
  }
  function hits(s, t) {
    if (s.ready && t >= s.old.time && t < s.next.time) return
    const id = zone.previousAt(s.line, t)
    zone.impact(s.line, id, s.old)
    zone.impact(s.line, id + 1, s.next)
    s.ready = true
  }
  // All water of one impact leaves in the few plumes of the zone, bent by
  // one wind. Every flight is short: the curtain opens again at once and
  // shows the collapsing wave behind it.
  const jet = {}
  const plume = zone.plume ?? ((x, id, out) => { out.gain = sat(.4 + .6 * Math.sin(x * 2.1 + id * 4.1)) ** 2; out.side = 0; return out })
  function step(t, emit, rnd) {
    for (const s of lines) {
      hits(s, t)
      const { old, next } = s, age = t - old.time
      if (age < .16 && old.energy > .03) {
        const h = old.height, lift = -old.vy, { gain, side } = plume(old.x, old.id, jet)
        const pulse = ramp(-.01, .02, age) * (1 - ramp(.05, .16, age))
        let n = amount * s.taper * pitch * dt * pulse * (.03 + gain ** 1.5) * 3400 * Math.min(1.4, old.energy)
        for (n += rnd(); n >= 1; n--) {
          const r = rnd(), power = (.22 + 1.5 * gain ** .7) * (1 - .3 * side * side) * (1 - 2.2 * age)
          const x = old.x + (rnd() - .5) * pitch * 2, z = old.z + age * old.vz * .8 + (rnd() - .4) * .12 * h
          const y = zone.level + h * (.04 + .16 * rnd())
          const vy = lift * power * (.36 + .86 * rnd()), vz = old.vz * (.12 + .3 * rnd())
          const vx = old.vx * .5 + vy * (.5 * wind + .42 * side) + (rnd() - .5) * .8
          if (r < .56) emit(1, x, y, z, vx, vy, vz, h * (.18 + .24 * rnd()), .24 + .2 * rnd(), 1, .4)
          else if (r < .86) emit(0, x, y, z, vx * 1.1, vy * 1.22, vz, h * (.11 + .12 * rnd()), .28 + .24 * rnd(), .9, .24)
          else emit(2, x, y, z, vx, vy * 1.1, vz, h * (.24 + .24 * rnd()), .4 + .34 * rnd(), .26, .6)
        }
      }
      const before = t - next.time
      if (before > -.45 && next.energy > .03) {
        const h = next.height, { gain } = plume(next.x, next.id, jet)
        let n = amount * wind * s.taper * pitch * dt * ramp(-.45, -.2, before) * gain * 80
        for (n += rnd(); n >= 1; n--) {
          // Follow the overturning tip: ahead of the crest and falling.
          const q = sat(1 + before / Math.max(.05, next.duration))
          const z = s.line.breakAt + s.line.speed * before + h * (.3 + (1.02 * s.line.plunge) * ramp(.1, 1, q)) * (.5 + .5 * rnd())
          const y = zone.level + h * (1 - .46 * q * q * rnd())
          const x = next.x + (rnd() - .5) * pitch * 2
          if (rnd() < .45) emit(0, x, y, z, (rnd() - .3) * .5, .35 + .75 * rnd(), s.line.speed * (.35 + .4 * rnd()), h * (.07 + .08 * rnd()), .3 + .25 * rnd(), .7, .1)
          else emit(2, x, y, z, .3 * rnd(), .3 + .4 * rnd(), s.line.speed * .2 - .5 * wind, h * (.12 + .12 * rnd()), .4 + .4 * rnd(), .15, .4)
        }
      }
    }
  }
  return { rate, history: 2, step }
}

/**
 * Splash of a shallow bore. `probe` is a CPU createSwash() of any resolution
 * with the wave train of the visible water. Where its surface jumps against
 * a steep face the water is thrown up and back off the rock; the open
 * roller only spits low drops.
 */
export function createShoreSplash(probe, { face = .06, amount = 1 } = {}) {
  if (typeof probe?.advance !== 'function' || !probe.depth || !(amount >= 0)) throw new TypeError('Expected a CPU swash solver')
  const { nx, nz, cell, minX, minZ, level, rate, bed } = probe, area = cell * cell, dt = 1 / rate
  // Cells in front of a wall, with the direction the wall pushes back.
  const walls = [], wall = new Uint8Array(nx * nz)
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i, b = bed[k]
    if (b > level + .12) continue
    let ax = 0, az = 0, top = 0
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1]]) {
      const step = bed[k + di + dj * nx] - Math.max(b, level - .12)
      if (step > face) { ax -= di * step; az -= dj * step; top = Math.max(top, step) }
    }
    const l = Math.hypot(ax, az)
    if (l > 0) { walls.push({ k, i, j, x: ax / l, z: az / l, size: Math.min(1, top / .16) }); wall[k] = 1 }
  }
  const last = new Float64Array(nx * nz), smooth = new Float64Array(nx * nz)
  function reset() {
    probe.reset()
    last.set(probe.depth)
    smooth.fill(0)
  }
  function step(t, emit, rnd) {
    last.set(probe.depth)
    probe.advance(t + dt)
    const h = probe.depth, { foam, w } = probe
    const rise = k => (h[k] - last[k]) * rate
    for (const c of walls) {
      const { k } = c, r = rise(k)
      smooth[k] += (Math.max(0, r) - smooth[k]) * Math.min(1, dt * 22)
      const jump = smooth[k]
      if (jump < .1 || h[k] < .01) continue
      const strength = Math.min(1.3, jump) * c.size
      let n = amount * area * dt * 120000 * strength * strength
      const top = bed[k] + h[k]
      for (n += rnd(); n >= 1; n--) {
        const x = minX + (c.i + rnd()) * cell - c.x * cell * .35, z = minZ + (c.j + rnd()) * cell - c.z * cell * .35
        const up = Math.sqrt(strength) * (1.05 + 2.3 * rnd() * rnd()), out = up * (.1 + .4 * rnd()), side = (rnd() - .5) * up * .8
        const vx = c.x * out - c.z * side, vz = c.z * out + c.x * side, q = rnd()
        if (q < .26) emit(1, x, top, z, vx * .7, up, vz * .7, .04 + .06 * rnd(), .2 + .2 * rnd(), .95, .12)
        else if (q < .76) emit(0, x, top, z, vx, up * 1.1, vz, .03 + .06 * rnd(), .32 + .32 * rnd(), 1, .11)
        else if (q < .9) emit(3, x, top, z, vx * 1.5, up * 1.25, vz * 1.5, .022 + .03 * rnd(), .4 + .3 * rnd(), 1, .07)
        else emit(2, x, top, z, vx * .6, up, vz * .6, .05 + .06 * rnd(), .5 + .6 * rnd(), .24, .25)
      }
    }
    for (let j = 1; j < nz - 1; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, r = rise(k)
      if (r < .2 || wall[k] || h[k] < .015 || foam[k] < .2) continue
      const speed = Math.max(0, .5 * (w[k] + w[k + nx]))
      let n = amount * area * dt * 1150 * Math.min(1.2, r) * Math.min(1, foam[k])
      for (n += rnd(); n >= 1; n--) {
        const up = .35 + .85 * rnd() * rnd()
        emit(rnd() < .8 ? 0 : 3, minX + (i + rnd()) * cell, bed[k] + h[k], minZ + (j + rnd()) * cell,
          (rnd() - .5) * .5, up, speed * (.6 + .6 * rnd()), .022 + .04 * rnd(), .22 + .24 * rnd(), .9, .06)
      }
    }
  }
  return { rate, history: Infinity, reset, step, walls }
}
