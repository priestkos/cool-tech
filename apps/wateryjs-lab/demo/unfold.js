// Lay a height grid out flat for its ground texture. Seen from above, a
// steep bank gets hardly any texture along its slope and shows long streaks.
// The symmetric root of the surface metric is the stretch a patch of ground
// needs, without turning it. No flat chart has it everywhere, so take the one
// closest to it. Runs once at startup; the shader and its cost stay the same.
export function unfold(position, columns, rows, scale) {
  const n = columns * rows, u = new Float32Array(n), v = new Float32Array(n)
  const dx = position.getX(1) - position.getX(0), dz = position.getZ(columns) - position.getZ(0)
  const ax = new Float32Array(n), az = new Float32Array(n), b = new Float32Array(n)
  const y = (i, j) => position.getY(Math.max(0, Math.min(rows - 1, j)) * columns + Math.max(0, Math.min(columns - 1, i)))
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < columns; i++, k++) {
    const hx = (y(i + 1, j) - y(i - 1, j)) / (2 * dx), hz = (y(i, j + 1) - y(i, j - 1)) / (2 * dz)
    const s = hx * hx + hz * hz, w = 1 / (1 + Math.sqrt(1 + s))
    ax[k] = w * hx * hx; az[k] = w * hz * hz; b[k] = w * hx * hz
  }
  // Solve for the offset from the plain top view, whose gradient is the
  // stretch minus one. Over-relaxed sweeps settle the metres that matter.
  function solve(out, gx, gz) {
    const wx = 1 / (dx * dx), wz = 1 / (dz * dz)
    for (let pass = 0; pass < 70; pass++) for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < columns; i++, k++) {
      let sum = 0, weight = 0
      if (i) { sum += wx * (out[k - 1] + .5 * dx * (gx[k - 1] + gx[k])); weight += wx }
      if (i < columns - 1) { sum += wx * (out[k + 1] - .5 * dx * (gx[k + 1] + gx[k])); weight += wx }
      if (j) { sum += wz * (out[k - columns] + .5 * dz * (gz[k - columns] + gz[k])); weight += wz }
      if (j < rows - 1) { sum += wz * (out[k + columns] - .5 * dz * (gz[k + columns] + gz[k])); weight += wz }
      out[k] += 1.85 * (sum / weight - out[k])
    }
  }
  solve(u, ax, b); solve(v, b, az)
  const uv = new Float32Array(2 * n)
  for (let k = 0; k < n; k++) {
    uv[2 * k] = (position.getX(k) + u[k]) / scale
    uv[2 * k + 1] = (position.getZ(k) + v[k]) / scale
  }
  return uv
}
