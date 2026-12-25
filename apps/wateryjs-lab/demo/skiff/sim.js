// The skiff study without a renderer: hull, waves, wake, route, helm,
// camera follow and the fixed-step voyage. Shared by the page and tests.
import { createHullForm, createVoyage, createWake, createWaves, pursue, smoothstep } from '../../src/skiff/index.js'
import { ground } from './terrain.js'
import { createRoute } from './route.js'
import { createRig } from './rig.js'

export const start = { x: 0.8, z: 22, heading: 0 }
export const cruise = 0.84

/**
 * Scripted demo (idle, set off at 1.5 s, gentle bend, cruise) with W/S/A/D
 * taking over: W/S move the throttle lever (S brakes with reverse thrust at
 * zero lever), A/D steer while held. 4.5 s without keys hands back to the
 * helmsman, who re-acquires the route and ramps the throttle over 2.8 s.
 */
export function createHelm(route) {
  const held = new Set()
  const h = { manual: false, lever: 0, last: -1, resume: -1e9, from: 0, progress: 0, keysAfter: Infinity }
  const has = (...codes) => codes.some(c => held.has(c))
  function reset() { Object.assign(h, { manual: false, lever: 0, last: -1, resume: -1e9, from: 0, progress: 0 }) }
  function control(time, craft) {
    const c = craft.state, keys = time > h.keysAfter
    const up = keys && has('KeyW', 'ArrowUp'), down = keys && has('KeyS', 'ArrowDown')
    const left = keys && has('KeyA', 'ArrowLeft'), right = keys && has('KeyD', 'ArrowRight')
    const dt = 1 / 60
    if (up || down || left || right) {
      if (!h.manual) h.lever = Math.max(0, c.thrust / 1500)
      h.manual = true
      h.last = time
    }
    if (h.manual) {
      if (up) h.lever = Math.min(1, h.lever + 0.6 * dt)
      if (down) h.lever = Math.max(0, h.lever - 1.2 * dt)
      let throttle = h.lever
      if (down && h.lever === 0) throttle = c.u > 0.25 ? -0.8 : 0
      const steer = left ? 1 : right ? -1 : 0
      if (time - h.last > 4.5) {
        h.manual = false
        h.resume = time
        h.from = h.lever
        h.progress = route.nearestAll(c.x, c.z)
      }
      return { throttle, steer }
    }
    const go = smoothstep(1.5, 2.45, time)
    let throttle = (cruise + 0.12 * (1 - smoothstep(3.0, 5.5, time))) * go
    if (time - h.resume < 2.8) throttle = h.from + (throttle - h.from) * smoothstep(h.resume, h.resume + 2.8, time)
    const aim = pursue(c, route, h.progress, 9 + 0.9 * Math.max(0, c.u), {})
    h.progress = Math.max(h.progress, aim.progress)
    return { throttle, steer: aim.steer * smoothstep(1.6, 2.4, time) }
  }
  return { state: h, held, control, reset }
}

export function createSimulation({ seed = 6138 } = {}) {
  const hull = createHullForm()
  const waves = createWaves({ seed, wind: [-0.26, 0.966], slope: 0.107, count: 26, gust: .32,
    shelter: { origin: [0, 15], axis: [0, -1], from: -6, to: 42, calm: .53 } })
  const wake = createWake({ seed, calm: true })
  const route = createRoute()
  const rig = createRig({ ground })
  const helm = createHelm(route)
  // Pose history (spray launch points) at the tick rate, 4 s deep.
  const history = new Float32Array(240 * 8)
  let spin=0
  // Displayed pose: the last completed tick carried on by its own change.
  // Exact on a tick and without delay in between, at any display rate.
  const now=new Float64Array(12),was=new Float64Array(12),shown={boat:{},rig:{}}
  function record(c) {
    was.set(now)
    const r=rig.state
    now.set([c.x,c.y,c.z,c.pitch,c.heading,c.roll,c.motor,spin,r.x,r.z,r.heading,r.slow])
  }
  function display(time) {
    const f=Math.max(0,Math.min(1,time*60-voyage.tick))
    const at=k=>now[k]+(now[k]-was[k])*f
    const turn=k=>now[k]+Math.atan2(Math.sin(now[k]-was[k]),Math.cos(now[k]-was[k]))*f
    const b=shown.boat,r=shown.rig
    b.x=at(0);b.y=at(1);b.z=at(2);b.pitch=at(3);b.heading=turn(4);b.roll=at(5);b.motor=at(6);b.spin=turn(7)
    r.x=at(8);r.z=at(9);r.heading=turn(10);r.slow=turn(11)
    return shown
  }
  function onTick(time, dt, craft) {
    const c = craft.state, k = (Math.round(time * 60) % 240)*8
    spin=(spin+dt*c.thrust*.05)%(2*Math.PI)
    const a=Math.sin(c.heading), b=Math.cos(c.heading)
    history[k]=time; history[k+1]=c.x; history[k+2]=c.z
    history[k+3]=c.heading; history[k+4]=Math.hypot(c.u,c.v)
    history[k+5]=b*c.v-a*c.u; history[k+6]=-b*c.u-a*c.v; history[k+7]=c.r
    rig.tick(dt, craft)
    record(c)
  }
  onTick.reset = craft => { spin=0; history.fill(-1); rig.reset(craft); helm.reset(); record(craft.state); record(craft.state) }
  const voyage = createVoyage({ hull, waves, wake, ground, start, helm: helm.control, onTick })
  // Use only completed ticks. A drop born between ticks keeps the
  // same sub-frame launch position regardless of the display rate.
  function pose(time,out={}) {
    const tick=Math.floor(time*60+1e-6),o=(tick%240)*8,dt=time-tick/60
    if(time<0||Math.abs(history[o]-tick/60)>1e-3)return null
    out.x=history[o+1]+dt*history[o+5];out.z=history[o+2]+dt*history[o+6]
    out.heading=history[o+3]+dt*history[o+7];out.speed=history[o+4]
    return out
  }
  /** Physical measurement of the displayed field (see wake.measure). */
  function proof() {
    const c = voyage.craft.state
    const m = wake.measure(c.x, c.z, 6)
    return { study: 'skiff', value: +m.behind.toFixed(4), unit: 'm² foam cover left behind (> 6 m from the hull)',
      cover: +m.cover.toFixed(4), aeration: +m.air.toFixed(4), peak: +m.peak.toFixed(3), particles: m.particles,
      speed: +Math.hypot(c.u, c.v).toFixed(3), heading: +c.heading.toFixed(4), trim: +(c.pitch * 180 / Math.PI).toFixed(3),
      roll: +(c.roll * 180 / Math.PI).toFixed(3), heave: +c.y.toFixed(4), thrust: +c.thrust.toFixed(1), x: +c.x.toFixed(3), z: +c.z.toFixed(3),
      time: voyage.time, manual: helm.state.manual }
  }
  return { hull, waves, wake, route, rig, helm, voyage, pose, display, proof, get spin(){return spin} }
}
