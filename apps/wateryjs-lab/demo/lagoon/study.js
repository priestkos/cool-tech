import { createLagoon } from '../../src/lagoon/lagoon.js'
import { createSite } from './site.js'
import { sunBelow } from '../../src/lagoon/optics.js'
import { createRig, lagoonViews } from './rig.js'

// R04 · Lagune unter Wasser. The host owns the loop, the overlay and the
// renderer; this study owns the scene content and renders every frame.
export async function build({ r, scene, camera, params, seed, fixed, inputs, invalidate, quality = {level:1} }) {
  const site = createSite(seed)
  const sun=[-.546,.822,.23]
  const water = await createLagoon({
    renderer: r, seed, backend: params.get('fft') ?? 'auto', sun,
    sea: { swell: {scale: .85}, ripple: {length: 4.12, scale: .82, shortest: .13, longest: 1.85}, speed: .18 },
    caustics: { depths: [.88,1.54,2.07], margin: 20, texels: quality.level===2?1024:768, samples: 4 },
    level: site.level, bed: site.bed, stones: site.shadows, land: site.land
  })
  const sand = water.groundMaterial('sand'), stone = water.groundMaterial('stone')
  const meshes = site.meshes(sand, stone)
  for (const mesh of meshes) scene.add(mesh)
  water.setReceivers(meshes.slice(1))
  // Light meter: the sunlit crown of the foreground stone.
  const receiver = site.receiver(meshes[1])
  const rig = createRig({ height: site.height, stones: site.shadows })
  let last = -Infinity, clock = null

  // The other views have no vegetation payload. Reuse the same sand and
  // stone receivers when switching cameras, including the meter sample.
  const abort = new AbortController()
  const beds=new Map()
  let foliage, shaded, active=null, disposed=false
  const layout=view=>view==='meadow'||view==='garden'?view:view==='coral'||view==='glide'?'reef':null
  function setDetail(entry){
    const bed=entry?.bed
    if(!bed)return
    bed.setQuality(quality.level)
    if(quality.level!==2||entry!==beds.get('garden'))return
    // Keep the normal shell until the close-up arrives. Switching away
    // during the fetch never changes the active sand or camera.
    return entry.detail??=entry.pack(abort.signal,'corals').then(data=>{
      if(!disposed)bed.addCorals(data,
        detailMap=>water.groundMaterial('foliage',{bedSlope:true,detailMap}),
        sunBelow(sun).water,
        occlusionMap=>water.groundMaterial('sand',{vertexColors:true,occlusionMap}))
    }).catch(error=>{
      if(!disposed){
        entry.detail=null
        console.warn('Using standard coral detail',error)
      }
    }).finally(()=>{if(!disposed)invalidate()})
  }
  function loadBed(name) {
    const entry={}
    beds.set(name,entry)
    entry.ready=import('./meadow.js').then(async ({meadowPack,createMeadow})=>{
      const packed=await meadowPack(abort.signal,name)
      if(disposed)return
      const garden=name==='garden'
      const material=garden?water.groundMaterial('foliage',{bedSlope:true}):(foliage??=water.groundMaterial('foliage'))
      shaded??=water.groundMaterial('sand',{vertexColors:true})
      entry.bed=createMeadow(packed,site,meshes[0],material,shaded,{bare:sand,reef:name==='reef',garden})
      scene.add(entry.bed.group)
      entry.pack=meadowPack
      await setDetail(entry)
    }).catch(error=>{entry.error=error}).finally(()=>{if(!disposed)invalidate()})
    return entry
  }
  const startup=layout(params.get('view'))
  if(startup){
    const entry=loadBed(startup)
    await entry.ready
    if(entry.error){dispose();throw entry.error}
  }
  function draw(t, dt, view) {
    if (!Number.isFinite(t)) throw new RangeError('Expected finite seconds')
    if (!Object.hasOwn(lagoonViews, view)) view = 'reef'
    // A step back in time replays from a clean state.
    if (t < last) rig.rewind()
    const now = performance.now(), wall = clock === null ? 0 : (now - clock) / 1000
    clock = now
    const moving = rig.apply(camera, view, t, dt, inputs, wall)
    const name=layout(view)
    const selection=name?(beds.get(name)??loadBed(name)):null
    if(selection?.error)throw selection.error
    const next=selection?.bed??null
    if(next!==active){
      active?.update(camera,false)
      active=next
      setDetail(selection)
      water.setCanopy(active?.cover??null)
    }
    active?.update(camera,true)
    water.render(scene, camera, t)
    last = t
    if (moving && !fixed) invalidate()
  }
  function proof() {
    if (!Number.isFinite(water.time)) water.update(0)
    const e = water.irradiance(receiver.x, receiver.y, receiver.z, receiver.normal)
    return { study: 'lagoon', value: e.irradiance, unit: 'W/m²', focus: e.focus, depth: e.depth, receiver: 'stone crown' }
  }
  function reset() {
    rig.reset()
    last = -Infinity
  }
  function dispose() {
    if (disposed) return
    disposed = true
    abort.abort()
    for(const entry of beds.values())entry.bed?.dispose()
    beds.clear()
    for (const mesh of meshes) {
      scene.remove(mesh)
      mesh.geometry.dispose()
    }
    water.dispose()
  }
  return {
    water, draw, proof, reset, dispose,
    setQuality(){for(const entry of beds.values())if(entry.bed===active)setDetail(entry)},
    resize() { invalidate() },
    hint: 'WASD to swim · E / Q to rise or dive · Drag to look',
    receiver, site, rig,
    get meadow() { return beds.get('meadow')?.bed },
    get reef() { return beds.get('reef')?.bed },
    get garden() { return beds.get('garden')?.bed }
  }
}
