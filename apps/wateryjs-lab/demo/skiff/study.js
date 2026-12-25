// R02 · Skiff: an outboard skiff idles in a clear stone channel, sets off
// at 1.5 s through a gentle bend and runs out onto a wide, darker lake,
// leaving a world-anchored wake (rings, foam islands, aeration).
import * as T from 'three'
import { createWaterSpray } from '../../src/index.js'
import { createSkiffWater, skyRadiance } from '../../src/skiff/index.js'
import { buildRidges, buildStones, buildTerrain, landSamples } from './terrain.js'
import { buildBoat } from './boat.js'
import { createSimulation } from './sim.js'

// Low hazy sun ahead and to the right: a long sun path across the lake.
const sun = new T.Vector3(.13,.239,-.96).normalize()
export const sky = {
  sun: sun.toArray(), sunColour: [1, .85, .62], intensity: 4.1, glow: 1.5,
  zenith: [.062, .15, .29], horizon: [.35,.53,.70], ambient: [.19,.25,.31], foamAmbient: 1.18,
  fog: [.275,.42,.56], density: .0047
}
// Emerald-olive fresh water: strong red and strong blue (dissolved organics)
// absorption per metre, a weak green-biased scattering for the deep channel.
export const optics = { absorb: [.378,.208,.346], scatter: [.0048,.017,.011], caustics: .84, refraction: .095 }

function skyDome() {
  const g = new T.SphereGeometry(470, 96, 48)
  const p = g.attributes.position, c = new Float32Array(p.count * 3), d = [0, 0, 0], out = [0, 0, 0]
  for (let i = 0; i < p.count; i++) {
    const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i))
    d[0] = p.getX(i) / l; d[1] = p.getY(i) / l; d[2] = p.getZ(i) / l
    skyRadiance(d, sky, out)
    c.set(out, i * 3)
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3))
  const dome = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }))
  dome.name = 'Skiff sky'
  dome.renderOrder = -10
  dome.frustumCulled = false
  const disc = new T.Mesh(new T.CircleGeometry(2.6, 32), new T.MeshBasicMaterial({ color: new T.Color(26, 22, 16), fog: false, depthWrite: false }))
  disc.position.copy(sun).multiplyScalar(455)
  disc.lookAt(0, 0, 0)
  disc.renderOrder = -9
  dome.add(disc)
  return dome
}

export async function build({ r, scene, camera, params, seed, fixed, inputs, invalidate, quality }) {
  const sim = createSimulation({ seed })
  r.toneMappingExposure = .92
  camera.fov = 43
  camera.updateProjectionMatrix()
  const { hull, waves, wake, rig, helm, voyage } = sim

  scene.fog = new T.FogExp2(new T.Color(...sky.fog), sky.density)
  scene.background = new T.Color(...sky.horizon)
  const dome = skyDome()
  scene.add(dome)
  scene.add(buildTerrain(seed), buildStones(seed), buildRidges(seed))
  const light = new T.DirectionalLight(new T.Color(...sky.sunColour), sky.intensity)
  light.castShadow = true
  light.shadow.mapSize.set(2048, 2048)
  Object.assign(light.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 260 })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.bias = -0.0004
  light.shadow.normalBias = 0.03
  scene.add(light, light.target)
  scene.add(new T.HemisphereLight(new T.Color(0.46, 0.62, 0.8), new T.Color(0.25, 0.24, 0.17), 1.05))
  const boat = buildBoat(hull)
  scene.add(boat.group)

  // Bow-shoulder spray from the existing bounded spray system, launched
  // from where the hull was when each droplet left the water.
  const launchPose={}
  function track(source, launch, out) {
    const p = sim.pose(launch,launchPose)
    if (!p || p.speed < 3.4) return null
    const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading), rx = Math.cos(p.heading), rz = -Math.sin(p.heading)
    const sl = hull.half*.33 - hull.centre
    const side = source.x * (hull.breadth(sl + hull.centre) + .115)
    out.x = p.x + fx * sl + rx * side
    out.z = p.z + fz * sl + rz * side
    out.y = waves.heightAt(out.x,out.z,launch) + .038
    const spraySpeed = p.speed*.22
    out.vx = fx*spraySpeed + rx*side*1.45
    out.vz = fz*spraySpeed + rz*side*1.45
    return out
  }
  track.cacheLaunch=true
  // A few thrown ribbons. The motor needs none: its water is one pale tongue
  // in the surface pass.
  const spray = createWaterSpray({ seed, budget: 64, track, families: true, pause: .3, blend: true,
    emitters: [-1,1].map(x=>({x,z:0,radius:.055,speed:1.83,size:.009})) })
  const buffer = new T.Vector2()
  scene.add(spray.object)

  const water = await createSkiffWater({ renderer: r, waves, hull, wake, land: landSamples(), optics, sky, mirror: quality?.level===2?.75:.5 })
  const pointer = { yaw: 0, pitch: 0, zoom: 1 }
  function draw(t, dt, view) {
    if (!Number.isFinite(t) || t < 0) t = 0
    helm.held.clear()
    if (!fixed) for (const k of inputs.keys) helm.held.add(k)
    // Keys only steer ticks that are new; a rewind replays the pure demo.
    helm.state.keysAfter = t < voyage.time - 1e-9 ? t : voyage.time
    if(voyage.advance(t).rewound)spray.clear()
    const c = voyage.craft.state
    const shown = sim.display(t), b = shown.boat
    boat.group.position.set(b.x, b.y, b.z)
    boat.group.rotation.set(b.pitch, b.heading, -b.roll, 'YXZ')
    boat.motor.rotation.y = -b.motor
    boat.prop.rotation.z = b.spin
    light.target.position.set(b.x, 0, b.z - 4)
    light.position.copy(light.target.position).addScaledVector(sun, 120)
    light.target.updateMatrixWorld()
    Object.assign(pointer, { yaw: inputs.yaw || 0, pitch: inputs.pitch || 0, zoom: inputs.zoom || 1 })
    rig.place(camera, view, pointer, camera.aspect, shown.rig)
    dome.position.copy(camera.position)
    spray.update(t, camera, r.getDrawingBufferSize(buffer).height)
    water.boat(boat.frame, Math.hypot(c.u, c.v), { load: Math.abs(c.thrust) / 1500, motor: b.motor, yaw: c.r, slip: c.v })
    water.render(scene, camera, t, spray.object)
  }
  function reset() { voyage.reset(); spray.clear(); helm.state.keysAfter = Infinity }
  function dispose() {
    water.dispose()
    spray.dispose()
    light.shadow.dispose()
    scene.traverse(o => { if(o.isInstancedMesh)o.dispose();o.geometry?.dispose?.(); if (o.material) for (const m of [].concat(o.material)) m.dispose() })
  }
  void params
  return { water, draw, proof: () => ({ ...sim.proof(), renderer: water.stats.renderer }), reset, dispose,
    hint: 'W / S throttle and brake · A / D steer · Drag to look', resize() {}, sim }
}
