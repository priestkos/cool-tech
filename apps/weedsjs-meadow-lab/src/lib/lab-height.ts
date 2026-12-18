/** Meadow ground height. Past a 19-unit radius the rim drops away. */
export const labHeight = (x: number, z: number): number =>
  0.19 * Math.sin(0.63 * x + 0.26 * z) +
  0.115 * Math.sin(z * 0.84) +
  0.06 * Math.cos(x * 1.1 - z * 0.6) -
  0.014 * Math.max(0, Math.hypot(x, z) - 19) ** 2
