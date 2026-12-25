import * as T from 'three'
import { createBeach } from '../../src/swash/beach.js'
import { createWaveTrain, createOffshore } from '../../src/swash/waves.js'
import { createSwash, createSwashSimulation } from '../../src/swash/solver.js'
import { createSplash, createShoreSplash } from '../../src/splash.js'
import { createSwashWater } from '../../src/swash/water.js'
import { scenery } from './scenery.js'

// R03 · Strand, Auflauf und Rückzug. Land-side views onto a small cove:
// swash tongue over a real sand bed, foam carried forth and back, wet
// margin, puddles and runnel drainage. All motion from one solver clock.

const light = {
  sun: [-.93, .475, -.118], sunlight: [1, .89, .70], intensity: 5,
  hemiSky: [.46, .66, .9], hemiGround: [.46, .39, .29], ambient: .73, turbidity: .42, horizon: [.44, .66, .80], zenith: [.07, .27, .54]
}
// Orbit shots: eye and target in metres.
const noon = { sun: [-.714, .41, .57], intensity: 4.25, turbidity: .25, ripples: 1.05, caustics: 1.36, causticScale: 1.39 }
const shots = {
  cove: { eye: [-1.97, 1.72, 2.99], target: [.26, .035, .66], drift: .04 },
  macro: { eye: [-.32, 1.65, 2.45], target: [.05, .09, 1.52], drift: .025 },
  reef: { eye: [1.32, 4.65, -7.08], target: [.17, -.12, -3.48], drift: .055 },
  profile: { eye: [-2.64, .48, 1.73], target: [.25, .085, .9], drift: .02 }
}

export async function build({ r, scene, camera, params, seed, fixed, inputs, invalidate, quality = {level:1} }) {
  const beach = createBeach({ seed })
  const train = createWaveTrain({ seed, anchor: 6.0, depth: .4 })
  const swash = await createSwashSimulation({ renderer: r, backend: params.get('solver') ?? 'auto', beach, waves: train })
  const offshore = createOffshore({ train, profile: z => beach.profileAt(0, z) - beach.level, edge: swash.minZ })
  const world = scenery(scene, beach, { seed, ...light })
  const water = await createSwashWater({ renderer: r, swash, offshore, stones: beach.stones, ...light })
  // A coarse CPU twin of the same waves finds the impacts. The visible
  // solver stays on the device and is never read back.
  const splash = params.get('spray') === '0' ? null : await createSplash({ renderer: r, seed, level: beach.level - .4, sun: light.sun,
    diffuse: light.sunlight.map(v => v * 1.9), ambient: [.78, .79, .8], budget: 6000,
    source: createShoreSplash(createSwash({ beach, waves: train, cell: .14, rate: 60 })) })
  await water.setSplash(splash)
  camera.near = .03
  camera.far = 900
  camera.updateProjectionMatrix()
  const orbit = { yaw: 0, pitch: 0, zoom: 1, view: null }
  const eye = new T.Vector3(), target = new T.Vector3(), offset = new T.Vector3()
  let last = 0

  function aim(t, dt, view) {
    const shot = shots[view] ?? shots.cove
    if (orbit.view !== view) Object.assign(orbit, { yaw: 0, pitch: 0, zoom: 1, view })
    const keys = inputs.keys
    const step = Math.min(.1, Math.max(0, dt))
    if (keys.has('ArrowLeft')) orbit.yaw += .8 * step
    if (keys.has('ArrowRight')) orbit.yaw -= .8 * step
    if (keys.has('ArrowUp')) orbit.pitch += .5 * step
    if (keys.has('ArrowDown')) orbit.pitch -= .5 * step
    if (keys.has('Equal') || keys.has('NumpadAdd')) orbit.zoom *= Math.exp(-.9 * step)
    if (keys.has('Minus') || keys.has('NumpadSubtract')) orbit.zoom *= Math.exp(.9 * step)
    orbit.zoom = Math.min(2.6, Math.max(.4, orbit.zoom))
    target.fromArray(shot.target)
    offset.fromArray(shot.eye).sub(target)
    let radius = offset.length()
    let azimuth = Math.atan2(offset.x, offset.z), elevation = Math.asin(offset.y / radius)
    // Slow hand-held drift; the host's drag and wheel add on top.
    azimuth += shot.drift * Math.sin(t * .11 + .4) + (inputs.yaw || 0) + orbit.yaw
    elevation += .4 * shot.drift * Math.sin(t * .083) + (inputs.pitch || 0) * .6 + orbit.pitch
    const portrait = Math.max(0, 1 - camera.aspect)
    radius *= (inputs.zoom || 1) * orbit.zoom * (1 + .85 * portrait)
    elevation = Math.min(1.45, Math.max(.02, elevation + .1 * portrait))
    eye.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      .multiplyScalar(radius).add(target)
    const floor = beach.bed(eye.x, eye.z) + .06
    if (eye.y < floor) eye.y = floor
    if (Number.isFinite(inputs.height)) eye.y = Math.max(floor, inputs.height)
    camera.position.copy(eye)
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }

  function float(clock) {
    for (const boat of world.boats) {
      const { x, z, yaw, length } = boat.userData
      const ax = Math.cos(yaw) * length * .4, az = -Math.sin(yaw) * length * .4
      const bow = offshore.heightAt(x + ax, z + az, clock), stern = offshore.heightAt(x - ax, z - az, clock)
      const port = offshore.heightAt(x - az * .4, z + ax * .4, clock), star = offshore.heightAt(x + az * .4, z - ax * .4, clock)
      boat.position.y = beach.level + .25 * (bow + stern + port + star) - length * .02
      boat.rotation.set(Math.atan2(star - port, length * .32) * .8, yaw, Math.atan2(bow - stern, length * .8) * .8, 'YXZ')
    }
  }

  const abort=new AbortController()
  let reef, loading, failure, rebuildReef, disposed=false
  async function loadReef(){
    const {meadowPack,createShallows}=await import('./reef.js')
    const packed=await meadowPack(abort.signal,'reef')
    if(disposed)return
    let close
    rebuildReef=level=>{
      if((level===2)===close)return
      const visible=reef?.group.visible
      reef?.dispose()
      close=level===2
      reef=createShallows(packed,beach,world.ground,close)
      scene.add(reef.group)
      if(visible)reef.show(true)
    }
    rebuildReef(quality.level)
  }
  if(params.get('view')==='reef'){
    try{await loadReef()}catch(error){dispose();throw error}
  }
  function draw(t, dt, view) {
    if (!Number.isFinite(t)) throw new RangeError('Expected finite time')
    if(view==='reef'&&!reef){
      if(failure)throw failure
      loading??=loadReef().catch(error=>{failure=error}).finally(()=>{if(!disposed)invalidate()})
    }
    const show=view==='reef'
    if(reef&&reef.group.visible!==show){
      reef.show(show)
      const key=show?noon:{...light,ripples:1,caustics:1,causticScale:0}
      const {sun,intensity,turbidity,ripples,caustics,causticScale}=key
      world.light.position.fromArray(sun).normalize().multiplyScalar(30).add(world.light.target.position)
      world.light.intensity=intensity
      world.light.shadow.needsUpdate=true
      water.set({sun,intensity,turbidity,ripples,caustics,causticScale})
    }
    // The solver restarts from its warm state on any backward jump.
    swash.advance(Math.max(0, t))
    last = t
    aim(t, dt, view)
    if(show)reef?.update?.(camera)
    float(swash.displayClock - 2 * (swash.glide ?? 0))
    water.render(scene, camera, t)
  }

  async function proof() {
    const measure = await swash.measure()
    return {
      study: 'swash', value: Math.round(measure.front * 1e4) / 1e4, unit: 'm',
      quantity: 'Auflaufzunge: Wasserfront vor der Ruhewasserlinie (Mittel über 6 m Strand)',
      wetArea: measure.wetArea, volume: measure.volume, foamArea: measure.foamArea, reach: measure.reach,
      speed: measure.speed, time: measure.time
    }
  }

  function reset() {
    swash.reset()
    last = 0
  }

  function dispose() {
    if(disposed)return
    disposed=true
    abort.abort()
    reef?.dispose()
    water.dispose()
    splash?.dispose()
    swash.dispose?.()
    world.dispose()
  }

  return {
    water, draw, proof, dispose, reset,
    setQuality(level){rebuildReef?.(level)},
    resize() { invalidate?.() },
    hint: 'Drag or use arrows to look · Scroll to zoom',
    get reef() { return reef },
    get time() { return last }
  }
}
