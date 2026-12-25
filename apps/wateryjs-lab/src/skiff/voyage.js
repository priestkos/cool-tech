// Fixed-step voyage of one craft through waves while it writes its wake.
// Ticks are 1/rate s; a craft step is split into sub-steps. Asking for an
// earlier time resets and replays from t = 0, so any frame time maps to
// exactly one state. Renderer-free and DOM-free.
import { createCraft } from './craft.js'

export function createVoyage({ hull, waves, wake, ground = null, start = { x: 0, z: 0, heading: 0 }, helm, rate = 60, substeps = 4, onTick = null, ownWake = 1.2, maxSteps = 36000 } = {}) {
  if (typeof helm !== 'function') throw new TypeError('Expected a helm(time, craft) -> {throttle, steer}')
  if (onTick != null && typeof onTick !== 'function') throw new TypeError('Expected onTick function or null')
  if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(1 / rate)) throw new RangeError('Expected finite rate > 0')
  if (!Number.isInteger(substeps) || substeps < 1 || substeps > 256) throw new RangeError('Expected 1–256 substeps')
  if (!Number.isSafeInteger(maxSteps) || maxSteps < 1) throw new RangeError('Invalid maxSteps')
  if (!Number.isFinite(ownWake) || ownWake < 0) throw new RangeError('Expected finite ownWake >= 0')
  if (!start || typeof start !== 'object' || !Number.isFinite(start.x) || !Number.isFinite(start.z) || !Number.isFinite(start.heading)) {
    throw new RangeError('Expected finite start {x, z, heading}')
  }
  const { x: startX, z: startZ, heading: startHeading } = start
  const craft = createCraft({ hull, ground, water: (x, z, t) => waves.heightAt(x, z, t) + wake.heightAt(x, z, t, ownWake) })
  let tick = -1
  function reset() {
    craft.reset(startX, startZ, startHeading)
    wake.reset(startX, startZ)
    onTick?.reset?.(craft)
    tick = 0
  }
  reset()
  function stepTick(n) {
    const dt = 1 / rate, h = dt / substeps, time = n / rate
    const control = helm(time, craft)
    for (let i = 1; i <= substeps; i++) craft.step(h, time - dt + i * h, control)
    wake.emit(craft, hull, dt, time)
    wake.step(dt)
    wake.recenter(craft.state.x, craft.state.z)
    onTick?.(time, dt, craft)
  }
  /** Advance (or rewind and replay) to time t; rejects over-budget or unsafe times before mutating state. */
  function advance(t) {
    if (!Number.isFinite(t) || t < 0) throw new RangeError('Expected a time ≥ 0')
    const now = Math.floor(t * rate + 1e-6)
    if (!Number.isSafeInteger(now) || now < 0) throw new RangeError('Time exceeds safe tick range')
    const rewound = now < tick
    const ran = now - (rewound ? 0 : tick)
    if (ran > maxSteps) throw new RangeError(`Time advance requires ${ran} steps (max ${maxSteps})`)
    if (rewound) reset()
    while (tick < now) stepTick(++tick)
    return { ran, rewound }
  }
  return { craft, reset, advance, get time() { return tick / rate }, get tick() { return tick }, rate }
}
