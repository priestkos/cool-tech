// Renderer-free simulation of the R01 study. Thin adapter around
// createShipSimulation that adds the crane hook pendulum and study proof.
import { createShipSimulation, TICK } from '../../src/offshore/vessel.js'
import { boatForm } from './form.js'

export { TICK }
export const SPIN = 6            // seconds simulated before t = 0
export const SPEED = 2.6         // ship speed through the water, m/s (about 5 kn)
export const HEADING = Math.PI   // bow toward world -X
export const WIND = 12.5         // true wind, m/s, blowing with the wind sea

export function createOffshoreSim({ seed = 6138, scale = 1, sea, look } = {}) {
  const form = boatForm()
  const seaScale = scale >= 0.5 && scale <= 1.4 ? scale : 1
  const sim = createShipSimulation({
    form, seed, sea, scale: seaScale, speed: SPEED, wind: WIND, heading: HEADING, spin: SPIN,
    hull: {rollDrag: 1.8}, ...look
  })

  const pendulum = { x: 0, z: 0, vx: 0, vz: 0, tip: [0, 0, 0], last: null, lastV: null }
  const craneTip = form.crane.tip
  const wire = form.crane.wire
  const lastBuf = [0, 0, 0], lastVBuf = [0, 0]

  // Hook pendulum driven by the jib tip acceleration on each fixed tick.
  sim.onTick(event => {
    if (event === 'reset') {
      Object.assign(pendulum, { x: 0, z: 0, vx: 0, vz: 0, last: null, lastV: null })
      return
    }
    const tip = sim.hull.point(craneTip[0], craneTip[1], craneTip[2], pendulum.tip)
    if (pendulum.last) {
      const vx = (tip[0] - pendulum.last[0]) / TICK
      const vz = (tip[2] - pendulum.last[2]) / TICK
      if (pendulum.lastV) {
        const ax = (vx - pendulum.lastV[0]) / TICK
        const az = (vz - pendulum.lastV[1]) / TICK
        const w2 = 9.81 / wire
        pendulum.vx += (-w2 * pendulum.x - ax - 0.25 * pendulum.vx) * TICK
        pendulum.vz += (-w2 * pendulum.z - az - 0.25 * pendulum.vz) * TICK
        pendulum.x = Math.max(-2, Math.min(2, pendulum.x + pendulum.vx * TICK))
        pendulum.z = Math.max(-2, Math.min(2, pendulum.z + pendulum.vz * TICK))
      }
      lastVBuf[0] = vx; lastVBuf[1] = vz
      pendulum.lastV = lastVBuf
    }
    lastBuf[0] = tip[0]; lastBuf[1] = tip[1]; lastBuf[2] = tip[2]
    pendulum.last = lastBuf
  })

  function proof() {
    const c = sim.contact.data
    const totals = sim.field.totals()
    const deg = v => Math.round(v * 180 / Math.PI * 1000) / 1000
    return {
      study: 'offshore',
      value: Math.round(c.flux * 1e6) / 1e6,
      unit: 'm²/s',
      quantity: 'Eintauchfluss Σ|w_Wasser − w_Rumpf|·Δs entlang der Wasserlinie',
      impact: Math.round(c.impactFlux * 1e4) / 1e4,
      peakImpact: Math.round(c.peak * 1e4) / 1e4,
      foamArea: Math.round(totals.foamArea * 100) / 100,
      airArea: Math.round(totals.airArea * 100) / 100,
      heave: Math.round(sim.hull.state.y * 1e4) / 1e4,
      roll: deg(sim.hull.state.roll), pitch: deg(sim.hull.state.pitch),
      spray: sim.spray.live, seaScale: sim.sea.scale
    }
  }

  const checkpoint=sim.checkpoint
  function save() {
    const restore=checkpoint()
    const saved={...pendulum,tip:pendulum.tip.slice(),last:pendulum.last?.slice(),lastV:pendulum.lastV?.slice()}
    return ()=>{
      restore()
      const tip=pendulum.tip
      for(let i=0;i<3;i++){
        tip[i]=saved.tip[i]
        if(saved.last)lastBuf[i]=saved.last[i]
        if(i<2&&saved.lastV)lastVBuf[i]=saved.lastV[i]
      }
      Object.assign(pendulum,saved,{tip,last:saved.last?lastBuf:null,lastV:saved.lastV?lastVBuf:null})
    }
  }
  return Object.assign(sim, { pendulum, proof, checkpoint:save })
}
