import { createLeafRunoff } from '../../vendor/allweatherjs/src/runoff.js'

type Vec3 = { x: number; y: number; z: number }

/** Demo leaf used only for runoff readout — real createLeafRunoff simulation. */
export function createLabRunoffProbe() {
  const leaf = {
    area: 0.04,
    surface(u: number, v: number, out: Vec3) {
      out.x = (u - 0.5) * 0.35
      out.y = 0.02 + (0.5 - Math.abs(u - 0.5)) * 0.04
      out.z = (v - 0.5) * 0.22
    },
  }
  const sim = createLeafRunoff({
    leaves: [leaf],
    seed: 17,
    capacity: 32,
    groundAt: () => 0,
  } as Parameters<typeof createLeafRunoff>[0])
  return sim
}

export function runoffDropCount(sim: ReturnType<typeof createLeafRunoff>): number {
  return sim.count ?? sim.drops?.length ?? 0
}