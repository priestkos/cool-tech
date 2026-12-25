import * as T from 'three'
import { createCascadeIce } from '../src/index.js'

// Flow, standing time, flow, frost, hold, melt. One film clock drives two
// others: the seconds of the water and the freeze level. Both are closed
// forms, so every still of the film can be opened directly.
const clamp = x => Math.min(1, Math.max(0, x))
const ease = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u) }
// Integral of ease() over time.
const eased = (a, b, t) => { const u = clamp((t - a) / (b - a)); return (b - a) * (u * u * u - .5 * u ** 4) + Math.max(0, t - b) }
// The film opens on drops that already hang in the evening sun.
const beats = { wake: [7.6, 9], freeze: [10.4, 21], melt: [25, 33.5], end: 36 }
const opening = 4.3
/** Towards the low sun, from the side and a little behind the fall. */
export const frostSun = [.912, .407, -.05]

export async function frostStudy(scene, water, { renderer, camera, site, params, ...context }) {
  const sheet = site.settings.sheet, still = params.get('freeze')
  const fixed = still === null ? null : clamp(Number(still) || 0)
  const speed = params.has('speed') ? Math.max(0, Number(params.get('speed')) || 0) : null
  const begin = performance.now()
  // Stills wait for the ice. The film needs it only after ten seconds.
  let ice = null, built = 0, gone = false, warm = false, frames = 0, running
  const runs = new Promise(done => { running = done })
  const film = fixed === null && !params.has('frame')
  const ready = createCascadeIce({ renderer, cascade: sheet, seed: 6138 }).then(async made => {
    if (film) {
      // Everything the frost needs is compiled while the first drops hang.
      await runs
      if (!gone) await water.compile(made.object, scene, camera)
      if (!gone) await sheet.compileFrost(renderer, camera)
    }
    if (gone) return made.dispose()
    ice = made; built = performance.now() - begin
    scene.add(ice.object)
    // Upload now, while time stands, not at the first frost.
    warm = film
  })
  if (!film) await ready
  else ready.catch(console.error)
  const suns = [], dusted = []
  scene.traverse(o => {
    if (o.isDirectionalLight && o.castShadow) suns.push(o)
    const g = o.geometry
    if (!o.isMesh || !g?.attributes.color || !g.attributes.normal || !o.material.vertexColors || dusted.some(d => d.attribute === g.attributes.color)) return
    // Frost settles on what looks up. White above one lifts the dark maps.
    const { position, normal } = g.attributes, mask = new Float32Array(position.count)
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), grain = Math.sin(23 * x + 9 * z) * Math.sin(17 * z - 11 * x)
      mask[i] = ease(.42, .86, normal.getY(i) + .13 * grain)
    }
    dusted.push({ attribute: g.attributes.color, base: g.attributes.color.array.slice(), mask })
  })
  let dust = 0, level = 0
  function frost(freeze) {
    const step = Math.round(40 * ease(.25, 1, freeze)) / 40
    if (step === dust) return
    dust = step
    for (const { attribute, base, mask } of dusted) {
      const a = attribute.array, w = attribute.itemSize
      for (let i = 0; i < mask.length; i++) {
        const m = .8 * ease(1 - 1.25 * step, 1.35 - 1.25 * step, mask[i]) * Math.min(1, mask[i] * 3), k = w * i
        a[k] = base[k] + (1.2 - base[k]) * m; a[k + 1] = base[k + 1] + (1.3 - base[k + 1]) * m; a[k + 2] = base[k + 2] + (1.5 - base[k + 2]) * m
      }
      attribute.needsUpdate = true
    }
  }
  // Half way between a steady front and one that eases at both ends.
  const run = (a, b, t) => .5 * (clamp((t - a) / (b - a)) + ease(a, b, t))
  const at = t => fixed ?? run(...beats.freeze, t) * (1 - run(...beats.melt, t))
  const time = t => speed !== null ? t * speed : fixed !== null ? t : opening + .02 * t + .98 * eased(...beats.wake, t)
  const stands = t => 1 - ease(...beats.wake, t)
  const eye = new T.Vector3(), look = new T.Vector3()
  const poses = {
    front: t => { eye.set(-.5 + .1 * Math.sin(.23 * t), 1.02, 1.75); look.set(.3, .4, -1.2) },
    // Low over the pool beside the fall, against the sun and the dark bank.
    arc: t => { const u = ease(0, beats.wake[1], t); eye.set(-1.28 + .62 * u, .13 + .1 * u, -.5 + .42 * u); look.set(.95, .46 - .04 * u, -1.12 - .12 * u) },
    foot: t => { eye.set(-.62 + .12 * Math.sin(.3 * t), .3, -.12); look.set(.5, .24, -1.25) },
    lip: t => { eye.set(-1.0, 1.32, -.5 + .06 * Math.sin(.3 * t)); look.set(.6, .66, -1.7) }
  }
  const from = new T.Vector3(), aim = new T.Vector3()
  function fly(t) {
    // From the hanging drops out for the frost, close in on the frozen foot.
    const keys = [[poses.front, 0], [poses.arc, 1 - ease(8.4, 12.5, t)], [poses.foot, ease(18.5, 23.5, t) * (1 - ease(27, 31.5, t))]]
    from.set(0, 0, 0); aim.set(0, 0, 0)
    let rest = 1
    for (const [pose, w] of keys.reverse()) { pose(t); const share = pose === poses.front ? rest : rest * w; from.addScaledVector(eye, share); aim.addScaledVector(look, share); rest -= share }
    eye.copy(from); look.copy(aim)
  }
  return {
    time, clip: fixed === null ? { start: 0, end: beats.end } : null,
    pose(view, t, camera, target) {
      if (params.get('view') === null && fixed !== null) poses.front(t)
      else if (Object.hasOwn(poses, view) && typeof poses[view] === 'function') poses[view](t)
      else if (!view || view === 'film') fly(t)
      else return false
      if (camera.aspect < .85) eye.y += .14
      if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix() }
      camera.position.copy(eye); target.copy(look); camera.lookAt(look)
      return true
    },
    update(t) {
      if (++frames === 2) running()
      const freeze = warm ? .011 : at(t), thaw = fixed === null ? ease(beats.melt[0] - .6, beats.melt[0] + .8, t) : 0
      if (ice?.set({ freeze, wet: thaw, seconds: time(t) })) {
        renderer.shadowMap.needsUpdate = true
        for (const sun of suns) sun.shadow.needsUpdate = true
      }
      level = freeze
      warm = false
      frost(freeze)
      const cloud = context.cloud
      if (cloud) cloud.opacity = fixed !== null ? 1 : .55 + .45 * stands(t)
    },
    proof: () => ({ study: 'frost', freeze: level, built, outlet: sheet.stats?.outlet }),
    dispose() { gone = true; frost(0); ice?.set({ freeze: 0 }); ice?.dispose() }
  }
}
