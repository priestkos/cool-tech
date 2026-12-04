export type InkworksPhase = {
  name: string
  nick: string
  list?: string
  short?: string
  key?: string
  color: string
  text: string
}

export type PhaseMechanismLike = {
  cycle: number
  phases: InkworksPhase[]
  instances: { count: number; offset?: number[] }
  bounds?: (state: { mech: Record<string, unknown> }) => number[]
}

export const mod = (a: number, n: number) => ((a % n) + n) % n

export function defaultBounds(mech: PhaseMechanismLike, state: { mech: Record<string, unknown> } = { mech: {} }) {
  if (mech.bounds) return mech.bounds(state)
  return mech.phases.map((_, k) => (k * mech.cycle) / mech.phases.length)
}

export function phaseIndexAtPhi(phi: number, bounds: number[]): number {
  let k = 0
  for (let j = 0; j < bounds.length; j++) {
    if (phi >= bounds[j]) k = j
  }
  return k
}

export function phiForUnit(theta: number, offset: number, cycle: number) {
  return mod(theta - offset, cycle)
}

export function phaseForFocusedUnit(
  mech: PhaseMechanismLike,
  theta: number,
  focus: number,
  state: { mech: Record<string, unknown> } = { mech: {} },
) {
  const offset = mech.instances.offset?.[focus] ?? 0
  const phi = phiForUnit(theta, offset, mech.cycle)
  const bounds = defaultBounds(mech, state)
  const index = phaseIndexAtPhi(phi, bounds)
  return { index, phase: mech.phases[index], phi, bounds }
}