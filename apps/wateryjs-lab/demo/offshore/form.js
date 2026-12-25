// Hull form of the R01 work boat (own design), shared by geometry, buoyancy,
// contact and the shader mask. Body frame: +X bow, +Y up, +Z starboard.
import { hullPlan } from '../../src/offshore/index.js'

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export function boatForm() {
  const plan = hullPlan({ length: 38, beam: 10.4, entrance: 0.36, fullness: 2.1, stern: 2.2 })
  const half = plan.half
  const draft = 2.6
  const keel = x => -draft + 1.95 * ss(half - 8, half, x) ** 1.4 + 1.15 * ss(-half + 6, -half, x)
  const step = 4.2
  const deck = x => x < step ? 1.9 : 4.4
  const sheer = x => 2.95 + 2.5 * ss(step - 1.4, step + 1.4, x) + 0.75 * ss(half - 10, half, x)
  // Side flare above the waterline: modest aft, strong in the entrance.
  const flare = x => 0.12 + 0.95 * ss(plan.startX - 6, half - 3, x) * (1 - 0.6 * ss(half - 2.5, half, x))
  const rake = x => 2.4 * ss(plan.startX, half, x) ** 2
  // Half-breadth at height y of station x, flare included.
  function breadth(x, y) {
    const b = plan.halfBreadth(x)
    if (y <= 0) {
      const yk = keel(x)
      const d = Math.min(1, Math.max(0, y / yk))
      const m = 2.4 + 4.6 * (1 - ss(plan.startX - 4, half, x))
      return b * Math.max(0, 1 - d ** m) ** (1 / m)
    }
    const top = sheer(x)
    return b + flare(x) * (y / top) ** 1.4 * (1.15 + 0.3 * ss(plan.startX, half, x))
  }
  // Crane: pedestal on the port side of the working deck, boom aft and up.
  const crane = { pedestal: [1.6, 1.9, -3.4] }
  crane.pivot = [crane.pedestal[0] - 0.6, crane.pedestal[1] + 4.2, crane.pedestal[2]]
  crane.tip = [crane.pivot[0] - 10.6, crane.pivot[1] + 8.4, crane.pivot[2] + 1.7]
  crane.wire = 5
  return { plan, draft, keel, deck, sheer, flare, rake, breadth, step, crane }
}
