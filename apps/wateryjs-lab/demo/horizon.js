import {
  BackSide, BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  RepeatWrapping, SphereGeometry, SRGBColorSpace
} from 'three'
import { mix, noise, random, ridge, sat, smooth, turn } from './seed.js'

// Towards the evening sun of the lake. Sky, key light and sun path share it.
export const eveningSun = [-.165, .135, -.977]

// A small, procedural far-field probe. The world axis looking upriver
// points to the middle of the film, +Y to the top. Near objects have
// their own geometry and are reflected from the depth buffer.
function canvas(w, h) {
  const panel = document.createElement('canvas')
  panel.width = w
  panel.height = h
  return panel.getContext('2d', { alpha: false })
}

function mountain(ctx, width, x0, salt, level, height, tint, treeline, mist = tint) {
  const line = new Float32Array(width + 1)
  const roll = random(salt)
  // Air gathers at the foot. The last point repeats the first: no slit behind the viewer.
  const fill = ctx.createLinearGradient(0, width * (level - height * .95), 0, width * .25)
  fill.addColorStop(0, tint)
  fill.addColorStop(1, mist)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, width * 0.31)
  for (let x = 0; x <= width; x++) {
    const s = x / width * turn
    const u = 12 * Math.cos(s), v = 12 * Math.sin(s)
    const a = ridge(u * 0.18 + salt, v * 0.18 + salt)
    const b = ridge(u * 2.3 + salt, v * 2.3 + salt)
    const gap = Math.exp(-(((x / width - x0) * 13) ** 2))
    const y = width * (level - height * (a + b * 0.18 + 0.023 * roll()) + 0.018 * gap)
    line[x] = y
    ctx.lineTo(x, y)
  }
  ctx.lineTo(width, width * 0.31)
  ctx.fill()
  if (!treeline) return
  ctx.beginPath()
  for (let i = 0; i < width * 0.75; i++) {
    const x = Math.floor(roll() * width), y = line[x] + 2
    const h = (0.32 + roll() ** 2) * width * treeline, w = (0.09 + 0.19 * roll()) * h
    ctx.moveTo(x, y - h)
    for (let j = 1; j <= 7; j++) {
      const t = j / 7
      ctx.lineTo(x - t * w * (0.75 + 0.47 * roll()), y - h * (1 - t))
      ctx.lineTo(x - t * w * 0.32, y - h * (1 - t) - 0.071 * h)
    }
    for (let j = 7; j > 0; j--) {
      const t = j / 7
      ctx.lineTo(x + t * w * (0.75 + 0.47 * roll()), y - h * (1 - t))
      ctx.lineTo(x + t * w * 0.32, y - h * (1 - t) - 0.071 * h)
    }
    ctx.lineTo(x, y - h)
  }
  ctx.fill()
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
// Sky stops by elevation in degrees, towards the sun and away from it.
const duskSky = {
  warm: [[0, '#ff9d62'], [3, '#ff7f6c'], [8, '#ea6f98'], [16, '#b45fae'], [30, '#6a50a2'], [58, '#37337c'], [90, '#292a62']],
  cool: [[0, '#8f689c'], [5, '#a5699f'], [11, '#8d5ea4'], [20, '#674f98'], [34, '#484086'], [58, '#333176'], [90, '#292a62']],
  glow: '#ffc890', lit: '#ff7f86', shade: '#574088'
}
// A few long banks: azimuth from the sun and elevation in degrees, half
// length, half height, weight. Named clouds compose; a noise field only litters.
const banks = [[-25, 11, 24, 1.3, 1], [21, 15.2, 25, 1.9, 1], [-8, 22.5, 31, 2.5, 1], [47, 9.5, 19, 1.2, .9], [-58, 25, 28, 2.8, .9],
  [66, 20, 27, 2.6, 1], [-96, 13, 25, 1.9, .9], [112, 12, 28, 2.1, .9], [151, 24, 33, 3, .9], [-146, 18, 30, 2.5, .9],
  [38, 38, 36, 4, .6], [-100, 42, 40, 4.5, .6]]
// Periodic in x over eight cells, so the panorama closes behind the viewer.
const torn = (x, y) => .55 * noise(x, y, 7) + .27 * noise(2 * x, 2 * y, 15) + .12 * noise(4 * x, 4 * y, 31) + .06 * noise(8 * x, 8 * y, 63)

function dusk(ctx, width, sunX, sunY) {
  const rows = Math.round(width / 4), image = ctx.createImageData(width, rows), out = image.data
  const stops = side => duskSky[side].map(([e, c]) => [e, rgb(c)])
  const ramp = (list, e) => {
    let i = 1
    while (i < list.length - 1 && e > list[i][0]) i++
    const [a, p] = list[i - 1], [b, q] = list[i], t = smooth(a, b, e) * .5 + sat((e - a) / (b - a)) * .5
    return p.map((v, k) => mix(v, q[k], t))
  }
  const warm = stops('warm'), cool = stops('cool'), glow = rgb(duskSky.glow), lit = rgb(duskSky.lit), shade = rgb(duskSky.shade)
  const cover = (az, e) => {
    let sum = 0
    for (const [a, h, l, t, w] of banks) {
      const dx = ((az - a + 540) % 360 - 180) / l, dy = (e - h - 2.2 * dx * (dx > 0 ? .4 : -.2)) / t
      if (dx * dx > 1 || dy * dy > 5) continue
      // Flat underside, loose top.
      const body = (1 - dx * dx) * (1 - (dy < 0 ? dy * dy * 1.4 : dy * dy * .42))
      if (body > 0) sum = Math.max(sum, w * smooth(.1, .78, body + 1.5 * (torn(az / 45 + 4, e * .33 + a) - .52)) * smooth(0, .3, body))
    }
    return sum
  }
  // Clouds are wide: every second column is enough. The row just below tells
  // how much of the low light reaches an underside.
  const half = width / 2, cloud = new Float32Array(half * rows), lower = Math.round(.8 * rows / 90)
  for (let y = Math.floor(rows * 4 / 9); y < rows; y++) for (let x = 0; x < half; x++) {
    cloud[y * half + x] = cover(((2 * x + 1) / width - sunX) * 360, 90 - (y + .5) / rows * 90)
  }
  const density = (x, y) => {
    const i = x >> 1, j = (i + (x & 1 ? 1 : half - 1)) % half
    return .75 * cloud[y * half + i] + .25 * cloud[y * half + j]
  }
  for (let y = 0; y < rows; y++) {
    const e = 90 - (y + .5) / rows * 90, near = ramp(warm, e), far = ramp(cool, e)
    for (let x = 0; x < width; x++) {
      const az = ((x + .5) / width - sunX) * 360, d = Math.abs((az + 540) % 360 - 180)
      const side = smooth(125, 12, d), k = 4 * (y * width + x)
      const r2 = (d * d * .55 + (e - sunY) ** 2), halo = .6 * Math.exp(-r2 / 30) + .34 * Math.exp(-r2 / 260)
      const c = density(x, y)
      // The low sun lights the undersides: less cloud just below is brighter.
      const under = c ? sat(.42 + 1.3 * (c - density(x, Math.min(rows - 1, y + lower)))) : 0
      // One code value of ordered dither hides the steps of an 8-bit ramp.
      const grain = ((x * 5 + y * 3 & 7) + .5) / 8
      for (let j = 0; j < 3; j++) {
        let v = mix(far[j], near[j], side)
        v = mix(v, glow[j], halo)
        if (c) v = mix(v, mix(shade[j], mix(lit[j], glow[j], halo * .7), under * (.45 + .55 * side)), c * .9)
        out[k + j] = v + grain
      }
      out[k + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
}

// Distant hills under the dusk: smooth shoulders, misty at the foot.
function hills(ctx, width, salt, height, top, foot) {
  const level = width / 4, fill = ctx.createLinearGradient(0, level - height * width, 0, level)
  fill.addColorStop(0, top)
  fill.addColorStop(1, foot)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, width * .31)
  for (let x = 0; x <= width; x++) {
    const a = x / width * 8
    const h = .62 * noise(a + salt, salt, 7) + .27 * noise(2 * a + salt, salt, 15) + .08 * noise(8 * a, salt, 63) + .03 * noise(64 * a, salt, 511 & 255)
    ctx.lineTo(x, level - height * width * (.18 + .95 * h))
  }
  ctx.lineTo(width, width * .31)
  ctx.fill()
}

export function horizon(scene, style, intensity, sun = eveningSun) {
  const gold = style === 'evening', rain = style === 'rain'
  const width = 2048, height = width / 2
  const ctx = canvas(width, height)
  const world = ctx.createLinearGradient(0, 0, 0, height * 0.515)
  const colours = style==='haze' ? ['#2c68ab','#6ea6d6','#b7d5ea','#f0e8dc','#ccd7e1'] : style==='slate' ? ['#2c68ab','#6ea6d6','#b9d9e8','#f6e8d2','#c9d6d6'] :
    rain ? ['#2f536d','#5b8097','#8fb0bb','#cdd8cf','#8fa9a8'] :
    style === 'open' ? ['#1c66ae','#4f9dd8','#a4d6ee','#f3ecd6','#b9dfe2'] :
    ['#2a78ac','#73b3d8','#bfe2ec','#eff0d2','#bddcbc']
  for (const [i, stop] of [0, 0.54, 0.87, 0.95, 1].entries()) world.addColorStop(stop, colours[i])
  ctx.fillStyle = world
  ctx.fillRect(0, 0, width, height)
  const sunX = 0.485
  if (gold) {
    ctx.fillStyle = '#c98fae'
    ctx.fillRect(0, height / 2 - 2, width, height)
    const [x, y, z] = sun, u = .5 + Math.atan2(x, -z) / turn, e = Math.atan2(y, Math.hypot(x, z)) * 360 / turn
    dusk(ctx, width, u, e)
    ctx.fillStyle = '#fffbe8'
    ctx.beginPath()
    ctx.arc(width * u, height * (.5 - e / 180), .0026 * width, 0, turn)
    ctx.fill()
    hills(ctx, width, 3, .0125, '#b583b4', '#eaa7ac')
    hills(ctx, width, 6, .0075, '#8f6aa3', '#c98fae')
  } else if (style === 'slate') {
    mountain(ctx,width,sunX,37,.249,.077,'#9dbbd6',0,'#cfe0e6')
    mountain(ctx,width,sunX,66,.251,.056,'#7698b6',0,'#bcd5dc')
    mountain(ctx,width,sunX,2,.254,.041,'#5f8794',.0021,'#a9c8c6')
    mountain(ctx,width,sunX,7,.255,.03,'#3d6353',.0028,'#86aa92')
  } else if (style === 'haze') {
    // The same ridges as slate in clean air: distance turns them blue-grey, not green.
    mountain(ctx,width,sunX,37,.249,.077,'#a9c0d8',0,'#cfdce6')
    mountain(ctx,width,sunX,66,.251,.056,'#88a3bd',0,'#bccddb')
    mountain(ctx,width,sunX,2,.254,.041,'#6e8ba6',.0021,'#adc1d1')
    mountain(ctx,width,sunX,7,.255,.03,'#546f88',.0028,'#9ab0c2')
  } else if (style !== 'open') {
    // Bare ridges only: standing wood closes the view in front of them.
    mountain(ctx, width, sunX, 61, 0.25, 0.046, rain ? '#5d737a' : '#8ba6b3', 0, rain ? '#7f9aa3' : '#b3c8ce')
    mountain(ctx, width, sunX, 14, 0.252, 0.033, rain ? '#3f5557' : '#5f7d80', 0, rain ? '#6f8a91' : '#9db5b9')
  }
  const map = new CanvasTexture(ctx.canvas)
  map.wrapS = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  const dome = new SphereGeometry(150, 100, 54)
  // Three's sphere begins at -X. Advance its UVs so -Z has u = 0.5.
  const uv = dome.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1.25 - uv.getX(i))
  const material = new MeshBasicMaterial({ map, side: BackSide, depthWrite: false, fog: false })
  material.color.setScalar(intensity)
  const sky = new Mesh(dome, material)
  sky.renderOrder = -10
  scene.add(sky)
  return { map, sky }
}

// The far shore of the lake. Four rings of one alpha strip: reeds at the water,
// then woods in three hazy depths. Colour sits in the vertices, so the strip
// only holds filtered outlines and needs no antialiasing of its own.
const strip = { width: 2048, height: 1024, row: 256 }
function crown(ctx, rand, x, foot, h, kind) {
  ctx.beginPath()
  if (kind === 0) { // spruce
    const w = h * (.15 + .07 * rand())
    ctx.moveTo(x, foot - h)
    const steps = 9
    for (const side of [1, -1]) for (let i = 1; i <= steps; i++) {
      const t = (side > 0 ? i : steps + 1 - i) / steps, reach = side * w * t * (.72 + .45 * rand())
      const y = foot - h * (1 - t * .93)
      if (side > 0) { ctx.lineTo(x + reach, y); ctx.lineTo(x + reach * .5, y - h * .025) }
      else { ctx.lineTo(x + reach * .5, y - h * .025); ctx.lineTo(x + reach, y) }
    }
    ctx.closePath()
    ctx.rect(x - h * .012, foot - h * .1, h * .024, h * .12)
  } else { // broadleaf: one leaning mass of lobes with a ragged leaf edge
    const w = h * (kind === 1 ? .3 : .37) * (.85 + .3 * rand()), base = kind === 1 ? .16 : .1, lean = (rand() - .5) * .12 * h
    ctx.rect(x - h * .014, foot - h * .45, h * .028, h * .47)
    for (let i = 0; i < 34; i++) {
      const t = i / 33, y = base + (1 - base) * t, girth = Math.sqrt(Math.max(0, 1 - ((t - .36) / .66) ** 2))
      const cx = x + lean * t + (rand() * 2 - 1) * w * .72 * girth, r = h * (.05 + .06 * girth * rand() + .03)
      ctx.moveTo(cx + r * 1.1, foot - h * y + r)
      ctx.ellipse(cx, foot - h * y + r, r * 1.1, r * .95, 0, 0, turn)
      for (let j = 0; j < 4; j++) {
        const a = turn * rand(), px = cx + Math.cos(a) * r * 1.3, py = foot - h * y + r + Math.sin(a) * r * .9, q = h * (.012 + .016 * rand())
        ctx.moveTo(px + q, py)
        ctx.arc(px, py, q, 0, turn)
      }
    }
  }
  ctx.fill()
}
function outlines() {
  const { width, height, row } = strip, ctx = canvas(width, height), rand = random(419)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#fff'
  for (let k = 0; k < 4; k++) {
    const foot = row * (k + 1) - 14, tall = row - 34
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, row * k + 6, width, row - 12)
    ctx.clip()
    if (k === 0) { // reeds: leaning blades in tufts, some carrying a plume
      for (let i = 0; i < 1500; i++) {
        const x = width * rand(), tuft = noise(x / width * 32, 5, 31), h = tall * (.3 + .62 * tuft) * (.6 + .4 * rand())
        const lean = (rand() - .42) * h * .3, w = 1.6 + 2 * rand(), plume = rand() < .16
        for (const wrap of [0, -width, width]) {
          const u = x + wrap
          if (Math.abs(u - width / 2) > width / 2 + 99) continue
          ctx.beginPath()
          ctx.moveTo(u - w, foot)
          ctx.quadraticCurveTo(u, foot - h * .6, u + lean, foot - h)
          ctx.quadraticCurveTo(u + w, foot - h * .6, u + w, foot)
          if (plume) ctx.ellipse(u + lean, foot - h, 2.6, h * .09, .12, 0, turn)
          ctx.fill()
        }
      }
    }
    let x = k ? 0 : width
    while (x < width) {
      const a = x / width * 8
      const stand = noise(a * 2 + 3 * k, k + 7, 15), clump = .5 + .5 * smooth(.2, .75, stand)
      const h = tall * clump * (.6 + .4 * rand()), gap = k ? smooth(.3, .16, stand) : 0
      const kind = noise(a * 4, k * 3 + 1, 31) > .56 ? 0 : 1 + (rand() > .5)
      // Repeat at the join, then step by the crown's own width.
      if (!(gap > rand())) for (const wrap of [0, -width, width]) {
        if (Math.abs(x + wrap - width / 2) > width / 2 + row) continue
        const keep = random(Math.round(x * 16) + k)
        crown(ctx, keep, x + wrap, foot, h, kind)
      }
      x += h * (kind === 0 ? .13 + .16 * rand() : .24 + .3 * rand())
    }
    // Undergrowth ties the stems together.
    ctx.beginPath()
    ctx.moveTo(0, foot + 14)
    for (let i = 0; i <= width; i += 2) {
      const a = i / width * 8
      ctx.lineTo(i, foot - tall * (.06 + .13 * noise(a * 4, k + 2, 31) + .06 * noise(a * 32, k, 255)))
    }
    ctx.lineTo(width, foot + 14)
    ctx.fill()
    ctx.restore()
  }
  const map = new CanvasTexture(ctx.canvas)
  map.wrapS = RepeatWrapping
  return map
}
// The same strip closes the valley of the creek scenes: woods in three depths
// of daylight haze, standing on the slopes and across the end of the water.
const valley = [
  [34, 9.5, 3, .1, [.26, .35, .37], [.47, .58, .62]],
  [24, 7.2, 3, .47, [.105, .16, .15], [.34, .44, .46]],
  [15.5, 4.6, 2, .83, [.034, .058, .042], [.16, .21, .20]]
]
export function farShore(scene, bed, { woods = false, veil = null, half = [22.6, 22.6] } = {}) {
  const position = [], uv = [], color = [], index = [], columns = 240
  // radius, height, repeats, phase, crown and foot colours (linear light)
  const belts = woods ? valley : [
    [62, 10.5, 4, .1, [.33, .15, .34], [.70, .33, .42]],
    [41, 8.2, 4, .47, [.16, .075, .20], [.46, .21, .34]],
    [28, 6, 3, .83, [.062, .036, .098], [.22, .10, .20]],
    [0, 1.5, 7, .2, [.030, .030, .040], [.10, .055, .085]]
  ]
  // The reeds stand on the far waterline itself. Beside the basin, where the
  // camera comes close, real plants take over and the belt sinks away.
  const edge = a => {
    let r = 8
    while (r < 19 && bed(Math.sin(a) * r, -Math.cos(a) * r) < .1) r += .12
    return r
  }
  const toSun = Math.atan2(eveningSun[0], -eveningSun[2])
  for (const [n, [radius, height, repeats, phase, top, foot]] of belts.entries()) {
    const row = 3 - n, start = position.length / 3, reeds = n === 3
    for (let i = 0; i <= columns; i++) {
      const a = i / columns * turn, r = reeds ? edge(a) + .3 : radius, x = Math.sin(a) * r, z = -Math.cos(a) * r
      const limit = Math.min(1, half[0] / Math.abs(x), half[1] / Math.abs(z))
      const ground = reeds ? bed(x, z) - .12 : Math.max(.1, bed(x * limit, z * limit)) - .45
      // The wood steps down to let the sun through and rises to its right.
      const off = Math.atan2(Math.sin(a - toSun), Math.cos(a - toSun)) * 360 / turn
      const bump = (at, w) => Math.exp(-(((off - at) / w) ** 2))
      const rise = reeds ? smooth(10, 12.5, r) * (.55 + .75 * noise(a / turn * 32, 3, 31)) :
        woods ? .78 + .5 * noise(a / turn * 16, 5 + n, 15) : .86 - .42 * bump(0, 7) + .45 * bump(21, 8) + .22 * bump(-27, 9)
      const warm = woods ? 0 : bump(0, 34)
      for (const [t, low] of [[0, -2.5], [0, 0], [.24, 0], [1, 0]]) {
        position.push(x, ground + (reeds ? low * .1 : low) + height * rise * t, z)
        uv.push(a / turn * repeats + phase, 1 - (strip.row * (row + 1) - (low ? 4 : 12) - t * (strip.row - 20)) / strip.height)
        const mist = low || !t ? 1 : t < 1 ? .52 : 0
        for (let j = 0; j < 3; j++) {
          const c = mix(top[j], foot[j], mist) * (1 + [.75, .34, -.1][j] * warm)
          color.push(veil ? mix(.5 * c, veil[j], .5 + .4 * mist) : c)
        }
      }
      if (i < columns) for (let j = 0; j < 3; j++) {
        const p = start + i * 4 + j
        index.push(p, p + 4, p + 1, p + 1, p + 4, p + 5)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  geometry.setIndex(index)
  // Drawn far to near in one call. Depth lets the traced reflection find it.
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ alphaMap: outlines(), vertexColors: true, transparent: true,
    alphaTest: .04, side: DoubleSide, fog: false }))
  mesh.name = woods ? 'far wood' : 'far shore'
  mesh.renderOrder = -5
  mesh.frustumCulled = false
  scene.add(mesh)
  return mesh
}
