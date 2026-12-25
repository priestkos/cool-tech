import { Vector3 } from 'three'

// Engine adapter coupling one actor pose stream to one host-anchored ice edge.
// Detects real descending surface crossings, holds load through flex/gaps, and
// pipes exact-time fracture events into water interactions.
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const finite = Number.isFinite
const LIFT_MARGIN = 0.02
const WALK_OFF = 0.45

export function createIceContact(edge, interactions, { id = 'ice' } = {}) {
  if (
    !edge?.object?.isObject3D || typeof edge?.reset !== 'function' ||
    typeof edge?.query !== 'function' ||
    typeof edge?.load !== 'function' ||
    typeof edge?.release !== 'function' ||
    typeof edge?.update !== 'function' ||
    typeof edge?.events !== 'function' ||
    typeof interactions?.impact !== 'function' ||
    typeof id !== 'string' || !id
  ) throw new TypeError('Invalid ice contact adapter')

  const q = {}
  let lastT = -Infinity
  let hasPrev = false
  let prevX = 0, prevZ = 0, prevY = 0, prevTop = 0, prevCovered = false
  let pressed = false
  const local = new Vector3(), anchor = new Vector3()
  function dispatch(ev) {
    // Keep an anchor in the patch frame across parent transforms and
    // floating-origin changes between the initial load and release.
    edge.object.localToWorld(anchor.copy(local))
    interactions.impact({
      id: `${id}:${ev.version}:${ev.kind}`, kind: ev.kind, time: ev.at,
      x: anchor.x, y: anchor.y, z: anchor.z,
      strength: clamp(ev.force, 0, 4), inject: ev.kind === 'release'
    })
  }
  function reset() {
    lastT = -Infinity
    hasPrev = false
    pressed = false
    return edge.reset()
  }

  function track(pose, t) {
    if (!finite(t) || t < 0) throw new RangeError('Invalid contact time')
    if (t === lastT) return edge.update(t)
    const { x, z, lowerY, force = 1, roll = .47 } = pose ?? {}
    if (pose != null && (![x, z, lowerY, force, roll].every(finite) || force < 0 || roll < .28))
      throw new RangeError('Invalid contact pose')
    if (t < lastT) reset()
    const from = lastT
    lastT = t

    if (pose == null) {
      if (pressed) edge.release(t)
      pressed = hasPrev = false
      edge.update(t)
      edge.events(from, t, dispatch)
      return edge.state
    }

    edge.query(x, z, q, t)
    const breakable = q.covered && q.piece != null && q.piece !== 'plate'
    const top = q.covered ? q.top : null

    if (pressed) {
      // Keep load through ice flex and opening gaps; release only when raised
      // above the initial contact plane or walked well away from the contact.
      edge.object.localToWorld(anchor.copy(local))
      const raised = lowerY > anchor.y + LIFT_MARGIN || force === 0
      const far = Math.hypot(x - anchor.x, z - anchor.z) > WALK_OFF
      if (raised || far) {
        edge.release(t)
        pressed = false
      }
    } else if (hasPrev && breakable && force > 0 && t - from <= .25 &&
               Math.hypot(x - prevX, z - prevZ) <= WALK_OFF) {
      const refPrevTop = prevCovered ? prevTop : top
      const prevGap = prevY - refPrevTop
      const gap = lowerY - top
      // Detect real descending crossing of the moving surface via linear interpolation.
      if (prevGap > 0 && gap <= 0 && lowerY < prevY) {
        const u = clamp(prevGap / (prevGap - gap))
        const at = from + u * (t - from)
        const cx = prevX + u * (x - prevX)
        const cz = prevZ + u * (z - prevZ)
        const cy = refPrevTop + u * (top - refPrevTop)
        // A step can move from the strong plate to a weak fragment
        // within one tick. Only the piece at the crossing carries load.
        edge.query(cx, cz, q, t)
        if (q.covered && q.piece !== 'plate' && edge.load({ at, x:cx, z:cz, force, roll, held: true })) {
          pressed = true
          edge.object.worldToLocal(local.set(cx, cy, cz))
        }
      }
    }

    prevX = x
    prevZ = z
    prevY = lowerY
    prevTop = top ?? 0
    prevCovered = top != null
    hasPrev = true

    edge.events(from, t, dispatch)
    return edge.state
  }

  return { track, reset }
}
