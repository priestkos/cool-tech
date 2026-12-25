import {
  Color, DirectionalLight, Float32BufferAttribute, HemisphereLight, Mesh, MeshStandardMaterial,
  PlaneGeometry, InstancedMesh, InstancedBufferAttribute, Object3D, Vector2, FogExp2, DataTexture,
  LinearFilter, RedFormat
} from 'three'
import { aquaticPlants } from './plants.js'
import { createRapids } from '../src/rapids.js'
import { createSpillway, createCascade } from '../src/plunge.js'
import { riparian } from './riparian.js'
import { boulder, plainContour, stoneSkin } from './boulder.js'
import * as hydrology from '../src/reach.js'
import { currentMap, stoneCurrent, sampleCurrent, shoreField, shoreStages, basinChart } from '../src/index.js'
import { stoneHead } from '../src/stone-head.js'
import { mineral } from './mineral.js'
import { eveningSun, farShore, horizon } from './horizon.js'
import { unfold } from './unfold.js'
import { random, ridge, smooth, turn } from './seed.js'

// Small static occluders still have contact in the shade. Only one
// channel, one upload, no extra pass or per-frame CPU work.
function occlusion(size) {
  const n = 1024, data = new Uint8Array(n*n).fill(255)
  const map = new DataTexture(data,n,n,RedFormat)
  map.channel = 1
  map.magFilter = map.minFilter = LinearFilter
  map.needsUpdate = true
  return { map, add(x,z,r) {
    const u = n * (0.5 + x/size), v = n * (0.5 + z/size), w = r*n/size
    for (let j = Math.max(0,Math.floor(v-w)); j < Math.min(n,v+w); j++) {
      for (let i = Math.max(0,Math.floor(u-w)); i < Math.min(n,u+w); i++) {
        const d = ((i+0.5-u)**2 + (j+0.5-v)**2)/(w*w)
        data[j*n+i] = Math.min(data[j*n+i], 255 * (0.12 + 0.88*smooth(0.1,1,d)))
      }
    }
  } }
}

// Bank study (W02): a gentle gravel bar on the outer bank with two shallow
// hollows and a steep cut bank behind it. Local coordinate s is the
// distance from the channel centre line; heights in metres.
export const barHollows = [
  { s: 1.5, z: -0.36, rs: 0.22, rz: 0.17, depth: 0.07 },
  { s: 1.74, z: 0.38, rs: 0.27, rz: 0.19, depth: 0.065 }
]
export const barLevels = [-0.075, -0.05, -0.025, 0, 0.025, 0.05, 0.075]
function gravelBar(s, z, x) {
  const along = smooth(-1.35, -0.95, z) * (1 - smooth(1.0, 1.4, z))
  const across = smooth(0.42, 0.8, s) * (1 - smooth(1.98, 2.85, s))
  const weight = along * across
  if (weight <= 0) return { weight: 0, height: 0 }
  let h = -0.1 + 0.15 * (s - 0.8) / 1.2 + 0.014 * (ridge(x * 7.3, z * 7.3) - 0.5) + 0.006 * (ridge(x * 23, z * 23) - 0.5)
  for (const p of barHollows) {
    // Each pocket has a scoured inlet, a gravel spur and a shallow
    // side basin. The mesh and the drainage flood use this same surface.
    const flip = p.z < 0 ? -1 : 1
    const a = (s - p.s) / p.rs, b = flip * (z - p.z) / p.rz
    if (Math.abs(a)>2.8 || Math.abs(b)>2.8) continue
    const u = a + .17*Math.sin(3.9*b + 1.4*a) + .21*(ridge(16*x,15*z)-.5)
    const v = b + .24*Math.sin(3.2*a - .64*b) + .28*(ridge(15*z,23*x)-.5)
    const cup = Math.exp(-1.68*(u*u+v*v))
    const inlet = Math.exp(-4.4*((a-.49)**2 + (b+.56)**2))
    const spur = Math.exp(-7.8*((a-.52)**2 + (b-.08)**2))
    h -= p.depth * (cup + .65*inlet - .24*spur)
  }
  return { weight, height: h }
}

export function creek(scene, mode = 'creek', seed = 6138, shedding = true, { bar = false, clearing = null, neutral = false, discharge='normal',ford=false,dusk=null } = {}) {
  const rain = mode === 'rain', lake = mode === 'lake', falls = mode === 'falls', fast = mode === 'rapids' || falls
  const study = bar && mode === 'creek'
  const rand = random(seed)
  const { map } = horizon(scene, lake || dusk ? 'evening' : neutral ? 'slate' : rain ? 'rain' : 'pool', rain ? 0.82 : 1, dusk ?? undefined)
  const direction = dusk ?? (lake ? eveningSun : [-0.29, 0.79, -0.54])
  const sun = new DirectionalLight(lake ? 0xff8f78 : neutral ? 0xffe6c2 : 0xffe4b0, rain ? 1.1 : lake ? 4.65 : 4.7)
  sun.position.fromArray(direction).multiplyScalar(lake ? 26 : 13)
  sun.castShadow = !rain
  const extent = lake ? 12 : 6
  Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.2, far: 53 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.004
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  scene.fog = new FogExp2(lake ? 0x8e5796 : rain ? 0x86a9b4 : 0xb9ccd4, lake ? 0.021 : rain ? 0.06 : 0.034)
  if(neutral&&!lake)scene.fog.color.setHex(rain ? 0x8aa6b6 : 0xa6c6dc)
  scene.add(sun, new HemisphereLight(lake ? 0x9a84ea : rain ? 0xa9cbe4 : neutral ? 0xaccbf0 : 0xa8d4ff, lake ? 0x6f5272 : neutral ? 0x9a8670 : 0x8c8064, rain ? 1.75 : lake ? 1.5 : 1.04))
  if(dusk){
    // Low side light over a violet sky. The shade stays blue.
    sun.color.setHex(0xff9a5e);sun.intensity=6.2
    scene.fog.color.setHex(0x9a6aa8);scene.fog.density=.02
    scene.traverse(o=>{if(o.isHemisphereLight){o.color.setHex(0x9fb4f0);o.groundColor.setHex(0x6a5a78);o.intensity=1.35}})
  }
  if(lake){
    // A broad pink return from the open water keeps the near bank readable
    // against the sun and draws a warm rim on leaves and stones.
    const rim=new DirectionalLight(0xff8ea6,1.25)
    rim.position.set(-9,2.6,-3.4)
    scene.add(rim)
  }
  const center = z => -0.56 * Math.sin(z * 0.91) + 0.95 * smooth(3,8,-z)
  const spill=falls?createSpillway({seed,centre:center(-1.62),flow:discharge}):null
  const shelf = z => falls ? 0.86 * (1-smooth(-1.78,-1.36,z)) : 0
  function natural(x, z) {
    const bend = Math.abs(x - center(z))
    const b = lake ? smooth(4.5, 6.7, Math.hypot(bend,z*0.32) + 0.83*ridge(x,z)) :
      smooth(1.05, 2.67, bend + 0.53 * ridge(x,z))
    const close = smooth(lake ? 14 : 11, lake ? 19 : 15,Math.abs(z))
    const surface=shelf(z) + (lake ? -0.78 : -0.46) + (lake ? 1.47 : 1.04) * b + 0.31 * ridge(x * 1.4, z * 1.4) +
      close*(lake ? .1 : 1.6) + smooth(lake ? 6 : 3,12,bend)*ridge(x*0.23,z*0.18)*(lake ? 1.33 : 2.3)
    if(!spill||z < -3.1||z>1.3)return surface
    const d=z-spill.lipZ(x),section=spill.crest(x)
    const sill=section+.14*b-.23*smooth(.0,.73,-d)
    const scour=-.55+.24*ridge(2*x,3*z)-.29*Math.exp(-((d-.77)**2)*2.1)
    const h=sill+(scour-sill)*smooth(.0,.238,d+.049*(ridge(x*7,z*11)-.53))
    const blend=smooth(-3.1,-2.14,z)*(1-smooth(-.52,1.3,z))*(1-smooth(1.33,2.1,bend))
    return surface+(h-surface)*blend
  }
  function bed(x, z) {
    const h = natural(x, z)
    if (!study) return h
    const g = gravelBar(x - center(z), z, x)
    return g.weight > 0 ? h + (g.height - h) * g.weight : h
  }
  function light(x, z) {
    if (lake || rain) return 0.84
    const gap = 0.15 * Math.cos(x * 1.4 - z * 1.84) + 0.18 * Math.sin(x * 2.33 + z * 1.13)
    return smooth(0.34, 0.64, ridge(2 * x, 2 * z) + gap + 0.48 * (ridge(x * 9, z * 9) - 0.5))
  }
  const aoSize = lake ? 16 : 9, ao = occlusion(aoSize)
  const spanX = lake ? 46 : 24, spanZ = lake ? 46 : 36
  const geometry = new PlaneGeometry(spanX, spanZ, 224, 288).rotateX(-Math.PI / 2)
  // Height of the rendered coarse floor, piecewise linear on its own
  // triangles. The analytic bed has 9 cm detail that the 20 cm grid omits.
  function floorAt(x, z) {
    const sx = spanX / 224, sz = spanZ / 288
    const fx = Math.min(223.999, Math.max(0, (x + spanX / 2) / sx)), fz = Math.min(287.999, Math.max(0, (z + spanZ / 2) / sz))
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j
    const x0 = -spanX / 2 + i * sx, z0 = -spanZ / 2 + j * sz
    const a = bed(x0, z0), b = bed(x0, z0 + sz), c = bed(x0 + sx, z0 + sz), d = bed(x0 + sx, z0)
    // PlaneGeometry splits each quad into (a, b, d) and (b, c, d).
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v)
  }
  // The study bar needs ~1.5 cm triangles to hold its hollows; the coarse
  // floor is lowered underneath and a dense patch carries the exact bed.
  const patch = study ? { minX: -0.25, maxX: 3.1, minZ: -1.45, maxZ: 1.5, inset: 0.16 } : null
  const under = (x, z) => patch && x > patch.minX + patch.inset && x < patch.maxX - patch.inset &&
    z > patch.minZ + patch.inset && z < patch.maxZ - patch.inset
  function surface(geometry, lift, lower) {
    const { position, uv } = geometry.attributes, tint = [], uv1 = []
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), h = bed(x, z)
      position.setY(i, h + lift - (lower && under(x, z) ? 0.12 : 0))
      uv.setXY(i, x / 1.42, z / 1.42)
      uv1.push(x/aoSize + 0.5,z/aoSize + 0.5)
      // A baked dark strip marks the fixed waterline of the ordinary scene.
      // With a moving level the shore memory darkens the ground instead.
      const v = (0.12 + 0.79 * light(x,z)) * (0.32 + 0.62 * ridge(x*3,z*3)) *
        (study ? 0.86 : 0.5 + 0.5*smooth(0,0.11,Math.abs(h-0.014)))
      const b = smooth(-0.13, 0.31, h)
      if(lake){
        // Away from the near banks the ground greens over, then darkens
        // under the far wood. No bare earth wall at the end of the water.
        const far=smooth(6.4,9.5,Math.hypot(x*.86,z)),wet=.5*v
        const near=neutral?[v*(.85-.32*b),v*(.84-.32*b),v*(.83-.31*b)]:[v*(.78-.56*b),v*(.7-.46*b),v*(.52-.4*b)]
        tint.push(near[0]+(wet*.20-near[0])*far,near[1]+(wet*.27-near[1])*far,near[2]+(wet*.24-near[2])*far)
      } else if(neutral){
        const l = (.85 - .32 * b) * v + .036+(falls?.095*Math.exp(-((z+1.6)**2)/.21):0)
        tint.push(l, l * .992, l * .97)
      } else tint.push(v * (0.9 - 0.67 * b), v * (0.67 - 0.48 * b), v * (0.66 - 0.55 * b))
    }
    // The study's two grids share one plain chart.
    if (!study) uv.copyArray(unfold(position, 225, 289, 1.42))
    geometry.computeVertexNormals()
    geometry.setAttribute('color', new Float32BufferAttribute(tint,3))
    geometry.setAttribute('uv1', new Float32BufferAttribute(uv1,2))
    return geometry
  }
  surface(geometry, 0, true)
  const ground = new MeshStandardMaterial({
    ...mineral(true,neutral), vertexColors: true, roughness: 0.91, normalScale: new Vector2(0.42,0.42), aoMap: ao.map
  })
  const floor = new Mesh(geometry, ground)
  floor.receiveShadow = true
  scene.add(floor)
  if (patch) {
    const w = patch.maxX - patch.minX, d = patch.maxZ - patch.minZ
    const fine = new PlaneGeometry(w, d, Math.round(w / 0.015), Math.round(d / 0.015)).rotateX(-Math.PI / 2)
      .translate((patch.minX + patch.maxX) / 2, 0, (patch.minZ + patch.maxZ) / 2)
    const bar = new Mesh(surface(fine, 0.003, false), ground)
    bar.receiveShadow = true
    scene.add(bar)
  }
  // Matt, dry stone. The water pass adds the dark wet band at the waterline.
  const material = new MeshStandardMaterial({ ...stoneSkin({moss:!neutral}), vertexColors: true,
    normalScale: new Vector2(0.8,0.8), roughness: rain ? 0.5 : falls ? 0.64 : 0.78 })
  const stone = new Object3D(), pigment = new Color(), obstacles = [], cuts = [], piles = [], boulders = []
  let batches
  const accents = falls ? [[-.92,-.22,.92],[2.02,-1.3,0.8],[-.27,-1.82,.73],[.51,.91,.67]] : fast ? [[-0.64,-0.23,1.08],[0.84,-1.34,1.35],[-0.22,-2.43,1.22],[0.42,0.62,0.91],
    [0.26,-3.49,1.27],[-0.92,-3.1,1.39]] : [[-0.85,-0.49,0.88],[0.86,-1.65,1.12],[-0.27,-3.05,1.33]]
  for (let i = 0; i < 13; i++) {
    const large = i < 7, count = large ? 17 : 316
    const form = boulder({ index: i, id: 'bank-' + i, seed: i + 367, rock: i % 2 ? 'granite' : 'limestone',
      kind: large ? (i % 3 ? 'boulder' : 'pebble') : 'pebble', lod: large ? 'mid' : 'far',
      weathering: 0.46, age: 0.74, transport: large ? 0.69 : 0.81, worn: large ? 1 : 0.55,
      // Some crowns carry moss, some only a flank. Pebbles roll too often.
      mossy: large ? [0.9,0.84,1,0.74,0.88,0.6,0.82][i] : 0, broken: i === 1 ? 1 : 0 })
    const { positions, indices } = form.section, tiers = large ? [[0.85,12],[0,8]] : [[0.14,3],[0,2]]
    // Three groups of pebbles share a form and a draw call. The water never
    // reads them.
    const shared = !large && i !== 7 && i !== 10
    if (!shared) batches = tiers.map(() => ({ matrices: [], colours: [] }))
    for (let j = 0; j < count; j++) {
      let z = rand() * 10.1 - 7
      let x = large ? (rand() > 0.5 ? 1 : -1) * ((lake ? 4.58 : 1.26) + 1.31 * rand()) + center(z) : rand() * 5.4 - 2.7
      if (lake && !large) x += 3.17
      let size = large ? 0.24 + 1.02 * rand() ** 2 : 0.027 + 0.22 * rand() ** 4
      const accent = j === 0 && !lake && i < accents.length
      if (accent) [x,z,size] = accents[i]
      let h = accent ? shelf(z)-0.125 : bed(x,z) - size*(large ? 0.092 : 0.016)
      // On a slope the downhill side would hang in the air. Stones clear of
      // the waterline settle into it; those the current meets stay put.
      if (!accent && h - shelf(z) > size*0.5) {
        const e = 0.3*size, fall = Math.hypot(bed(x+e,z)-bed(x-e,z),bed(x,z+e)-bed(x,z-e))/(2*e)
        h = Math.max(shelf(z) + size*0.5, h - size*Math.min(0.2,0.2*fall))
      }
      // The study keeps its gravel bar free of boulders (same random draws).
      const s = x - center(z)
      const cleared = (study && large && s > 0.55 && s < 2.25 && z > -1.25 && z < 1.3) ||
        (falls && !accent && Math.abs(z-spill.lipZ(x))<.32 && Math.abs(x-spill.centre)<2.13)
      stone.position.set(x,h,z)
      stone.rotation.set(0.48 * (rand()-0.5), rand()*turn, 0.57 * (rand()-0.5))
      stone.scale.set(size,size*(0.62+0.5*rand()),size*(0.58+0.67*rand()))
      stone.updateMatrix()
      const batch = batches[tiers.findIndex(t => size >= t[0])]
      const warmth = rand()-0.5, v = (0.15+0.64*rand()) * (0.25+0.68*light(x,z)) * (accent ? 0.75 : 1)
      const tone = neutral ? pigment.setRGB(v*(.96+.06*warmth),v,v*(1.025-.1*warmth)) :
        pigment.setRGB(v*(0.97+0.43*warmth),v*0.92,v*(0.85-0.55*warmth))
      if (cleared) continue
      batch.matrices.push(...stone.matrix.elements)
      batch.colours.push(tone.r,tone.g,tone.b)
      ao.add(x,z,size*0.77)
      const block = { x, y: h, z, size, wet: false }
      if (large) boulders.push(block)
      if (large && size > 0.28) cuts.push({ positions, indices, matrix: stone.matrix.elements.slice(), h, size, z })
      if (large && size > 0.28 && Math.abs(h-shelf(z)) < size*0.5) {
        const obstacle = plainContour(hydrology.stoneSection(positions, indices, stone.matrix.elements,shelf(z)))
        if (obstacle?.radius > 0.058) { obstacles.push(obstacle); block.wet = true }
      }
    }
    if (large || i === 9 || i === 12) batches.forEach((batch, k) => piles.push({ ...batch, form, pebble: !large, n: tiers[k][1], floor: k && !large ? -0.1 : -1 }))
  }
  // Two boulders cannot share a place. Where the draw put one halfway into
  // another, the base of the one behind came out below as a pale patch. The
  // lower one goes. Stones that part the water all stay.
  const doubled = (a, pebble) => !a.wet && boulders.some(b => (pebble || b.y > a.y) && Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z) < 0.31*b.size + 0.14*a.size)
  const crowded = new Set(boulders.filter(a => doubled(a)).map(a => a.x))
  for (let i = cuts.length; i--;) if (crowded.has(cuts[i].matrix[12])) cuts.splice(i, 1)
  for (const { matrices: m, colours: c, form, n, floor, pebble } of piles) {
    const kept = [], tint = []
    for (let i = 0; i < c.length/3; i++) {
      const [x,y,z] = m.slice(16*i + 12,16*i + 15), size = Math.hypot(m[16*i],m[16*i + 1],m[16*i + 2])
      if (pebble ? doubled({ x, y, z, size }, true) : crowded.has(x)) continue
      kept.push(...m.slice(16*i,16*i + 16))
      tint.push(...c.slice(3*i,3*i + 3))
    }
    if (!tint.length) continue
    // Fine meshes only where a silhouette can fill the view. Only the smallest
    // lose their buried base: on the steep bank that of a larger one can show.
    const mesh = new InstancedMesh(form.geometry(n, floor), material, tint.length/3)
    mesh.instanceMatrix.array.set(kept)
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(tint),3)
    mesh.receiveShadow = mesh.castShadow = true
    scene.add(mesh)
  }
  // The study keeps the bar itself open; the cut bank behind keeps its plants.
  // An optics study keeps its test basin free of plants (per scene rectangle).
  const open = clearing?.[mode] ?? null
  const clear = study ? (x, z) => { const s = x - center(z); return s > 0.3 && s < 2.3 && z > -1.5 && z < 1.55 } :
    open ? (x, z) => x > open.minX && x < open.maxX && z > open.minZ && z < open.maxZ : null
  if (lake) farShore(scene,bed)
  else if (!neutral) farShore(scene,bed,{woods:true,veil:rain ? [.238,.397,.456] : null,half:[11.8,17.8]})
  if (!neutral) riparian(scene,{bed,light,center,lake,seed,clear})
  const floaters=neutral ? null : aquaticPlants(scene,{seed,lake,center,bed,light,shelf,clear})
  const reach = lake ? null : hydrology.bakeReach({
    sections: [-8, 5].map(s => ({ s, halfWidth: 3.5, depth: 0.5 })),
    depthAt: (s, x) => shelf(s)-bed(x,s), obstacles, columns: 129, maxStep: 0.048, speed: fast ? 0.77 : 0.31
  })
  const basin = lake && basinChart({minX:-8,maxX:8,minZ:-19,maxZ:19,depthAt:(x,z)=>-bed(x,z),cell:0.18,recovery:9})
  const wind = [0,0]
  let row=0
  let field = currentMap({
    minX: lake ? -8 : -3.5, maxX: lake ? 8 : 3.5, minZ: lake ? -19 : -8, maxZ: lake ? 19 : 5,
    width: lake ? 128 : reach.columns, height: lake ? 256 : reach.rows,
    sample(x,z,v) {
      if (lake) {
        basin.sample(x,z,wind)
        v.depth = -bed(x,z)
        v.z = 0.054 * wind[1]
      } else {
        // A reach samples cell centres on locally refined stations.
        // Resample those positions to the uniform, edge-aligned map.
        while(row+2<reach.rows && z>reach.station[row+1])row++
        const t=(z-reach.station[row])/(reach.station[row+1]-reach.station[row])
        const u=Math.min(reach.columns-1,Math.max(0,(x+3.5)*reach.columns/7-.5))
        const col=Math.min(reach.columns-2,Math.floor(u)), a=u-col
        const i=row*reach.columns+col,j=i+reach.columns
        const interpolate=data=>(1-t)*((1-a)*data[i]+a*data[i+1])+t*((1-a)*data[j]+a*data[j+1])
        v.depth=interpolate(reach.depth)
        v.x=interpolate(reach.across)
        v.z=interpolate(reach.along)
        v.foam = interpolate(reach.foam) * (fast ? 0.78 : rain ? 0.16 : 0.32) + smooth(1.34,2.4,v.z)*(fast ? 0.15 : 0.02)
      }
      v.sun = light(x,z)
      if(ford)v.mobility=smooth(-1.04,-.35,x)*(.76+.22*ridge(x*2,z*3))
    }
  })
  const shoreGrid={
    minX:lake?-7:-3.5,maxX:lake?7:3.5,minZ:lake?-11:-8,maxZ:lake?7:5,
    width:lake?512:344,height:lake?672:640,bed,
    velocity:(x,z,v)=>sampleCurrent(field,x,z,v)
  }
  // Level-dependent stone sections: the same boulders cut at each stage.
  const sectionsAt = level => level === 0 ? obstacles : cuts.filter(c => Math.abs(c.h - shelf(c.z) - level) < c.size*0.5)
    .map(c => plainContour(hydrology.stoneSection(c.positions, c.indices, c.matrix, shelf(c.z) + level))).filter(o => o?.radius > 0.058)
  const bank=falls ? null : study ? shoreStages({...shoreGrid,levels:barLevels,obstacles:sectionsAt,level:0}) :
    shoreField({...shoreGrid,obstacles})
  // Rounded shoulders let go of the water more gently than broken corners.
  if(mode==='creek')field=stoneCurrent({field,bank,obstacles:obstacles.map(o=>({...o,resistance:.75})),shedding,depthAt:(x,z)=>-bed(x,z),steep:.045})
  // The sheet bakes its own level. The shading still needs to know where a
  // stone is wet and which share of its edge carries foam.
  if(mode==='rapids')field.head=stoneHead({field,bank,obstacles,depthAt:(x,z)=>-bed(x,z)})
  const sheet = falls ? createCascade({spill,bed,center}) : fast ? createRapids({field,bed,center,flow:1.12,obstacles,columns:176,rows:320,calm:.85,bow:1.1,lap:.02}) : null
  const emitters = sheet?.emitters??[]
  // No droplets in the rapids: a few lone pixels hopping beside a stone read
  // as dead pixels. The torn crest carries the white water.
  const evening=dusk?{horizon:[.6,.42,.66],sunlight:[1,.5,.3],tint:[.006,.07,.105],intensity:1.7,directShare:.6}:null
  return { bed, ground: patch ? null : floorAt, center, light, lake, seed, emitters, track:sheet?.track, floaters,
    drops:dusk?{sky:[.74,.42,.6],deep:[.05,.085,.17]}:null, settings: {
    bank, foamDrift:mode==='creek'?2150:0, scattering:lake?.61:1.04, shoreFoam:lake?1.04:1.10,runup:lake?1.2:.81,
    wetSand: false, horizon:lake ? [.70,.36,.62] : [0.82,1.07,1.23],
    sheet, sheetOnly: fast,
    environment: map, field, sun: direction, wind: lake ? 0.57 : mode==='rapids' ? .34 : fast ? 0.54 : rain ? 0.25 : 0.19,
    flow: fast ? 1.12 : lake ? 1 : 0.92, density: lake ? 1.15 : rain ? 1.52 : 0.82, caustics: rain ? 0 : lake ? 1.8 : mode==='rapids' ? .8 : 1.32,
    tint: lake ? [0.013,0.068,0.1] : rain ? [0.005,0.083,0.076] : [0.004,0.092,0.084], haze: lake ? 0.006 : 0.006,
    rain: rain ? 0.84 : 0, intensity: rain ? 0.09 : lake ? 3.2 : 1,
    // Estimated share of direct sun in the opaque radiance of open ground.
    directShare: rain ? 0.1 : lake ? 0.55 : 0.75,
    sunlight: lake ? [1,.42,.27] : neutral ? [1,.9,.76] : [1,0.88,0.66],
    ...evening
  } }
}
