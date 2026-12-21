import { Vector3 } from "three";

// The Studio converter stores five points across a curved ribbon per sample.
// Close the sides of each lock so MToon's back-face pass can trace both edges.
// Uniform B-spline with extrapolated endpoints to keep the original tips.
function sample(path, k, f) {
  return path[k].map((b, j) => {
    const c = path[k + 1][j];
    const a = path[k - 1]?.[j] ?? b.clone().multiplyScalar(2).sub(c);
    const d = path[k + 2]?.[j] ?? c.clone().multiplyScalar(2).sub(b);
    return a
      .clone()
      .multiplyScalar((1 - f) ** 3)
      .addScaledVector(b, 4 - 6 * f * f + 3 * f ** 3)
      .addScaledVector(c, 1 + 3 * f + 3 * f * f - 3 * f ** 3)
      .addScaledVector(d, f ** 3)
      .multiplyScalar(1 / 6);
  });
}
export function buildLocks(source, tex, mobile = false, retro = false) {
  if (retro) mobile = false; // The PS2 guide reconstruction reads the full eight-point profile.
  const sides = mobile ? 6 : 8;
  const profile = Array.from({ length: sides }, (_, i) => {
    const angle = (i * 2 * Math.PI) / sides;
    return [-Math.cos(angle), Math.sin(angle)];
  });

  const rows = source.length / 15;
  const strokes = [];
  let n = 0,
    indexCount = 0;
  let start = 0;
  for (let i = 0; i < rows; i++) {
    if (tex[10 * i + 1] !== 1) continue;
    // V runs from 0 to 1 independently for each brush stroke.
    const path = [];
    for (let r = start; r <= i; r++) {
      const point = (k) => new Vector3().fromArray(source, 15 * r + 3 * k);
      const center = point(0).lerp(point(4), 0.5);
      const wide = point(4).sub(center),
        high = point(2).sub(center);
      // Duplicate brush samples can collapse the whole frame.
      if (wide.lengthSq() < 1e-12 || high.lengthSq() < 1e-12) continue;
      path.push([center, wide, high]);
    }
    start = i + 1;
    if (path.length < 2) continue;
    // Add one narrower overlapping lock to strokes wider than 54 mm.
    const layers =
      !mobile && path.some(([, width]) => width.length() > 0.027) ? 2 : 1;
    const steps = mobile ? 1 : path.length <= 10 ? 3 : 2;
    const end = (path.length - 1) * steps;
    strokes.push({ path, layers, steps, end });
    n += layers * (end + 1) * sides;
    indexCount += layers * 6 * (sides * end + sides - 2);
  }
  if (start !== rows || !n) throw Error("Invalid Studio hair ribbon");
  const pos = new Float32Array(n * 3),
    normal = new Float32Array(n * 3),
    uv = new Float32Array(n * 2);
  const index =
    n >= 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  let base = 0,
    cursor = 0;
  function triangle(a, b, c) {
    index[cursor++] = a;
    index[cursor++] = b;
    index[cursor++] = c;
  }
  const v = new Vector3();
  for (const { path, layers, steps, end } of strokes) {
    for (let layer = 0; layer < layers; layer++) {
      for (let k = 0; k <= end; k++, base += sides) {
        const seg = Math.min(Math.floor(k / steps), path.length - 2);
        const [center, wide, high] = sample(path, seg, k / steps - seg);
        const t = k / end;
        // Keep the frame directions independent of the taper for smooth ink at the tips.
        const x = wide.clone().normalize(),
          y = high.clone().normalize();
        wide.multiplyScalar(
          0.69 * (1 - 0.6 * t ** 2) * (1 - 0.82 * Math.exp(-14 * t)),
        );
        if (layer) {
          center
            .addScaledVector(wide, 0.34 + 0.28 * t)
            .addScaledVector(high, 0.64);
          wide.multiplyScalar(0.34);
          high.multiplyScalar(0.44);
        }
        high.multiplyScalar(
          0.86 * (1 - 0.23 * t ** 2) * (1 - 0.18 * Math.exp(-16 * t)),
        );
        for (const [j, [u, h]] of profile.entries()) {
          const i = base + j;
          v.copy(center)
            .addScaledVector(wide, u)
            .addScaledVector(high, h > 0 ? h : h * 0.45)
            .toArray(pos, 3 * i);
          v.copy(x)
            .multiplyScalar(u * 1.25)
            .addScaledVector(y, h)
            .normalize()
            .toArray(normal, 3 * i);
          uv[2 * i] = (u + 1) * 0.5;
          uv[2 * i + 1] = t;
          if (t < 1) {
            const next = base + ((j + 1) % sides);
            triangle(i, next, i + sides);
            triangle(next, next + sides, i + sides);
          }
          // Cap the root and tip with opposite winding.
          if (j > 0 && j < sides - 1) {
            if (t === 0) triangle(base, i + 1, i);
            if (t === 1) triangle(base, i, i + 1);
          }
        }
      }
    }
  }
  const result = { pos, normal, uv, index };
  return retro ? cutLocks(result, 1.393) : result;
}

const V = (...args) => new Vector3(...args);
// The standard eight-point cross sections preserve the original guide frame.
function cutLocks({ pos, normal, uv, index }, eyeY) {
  const P = [],
    N = [],
    U = [],
    I = [];
  const source = (i) => V().fromArray(pos, i * 3);
  let begin = 0;
  const guides = [];
  for (let i = 0; i < pos.length / 3; i += 8) {
    if (uv[i * 2 + 1] !== 1) continue;
    const line = [];
    for (let j = begin; j <= i; j += 8) {
      const m = source(j).lerp(source(j + 4), 0.5),
        w = source(j + 4).sub(m),
        h = source(j + 2).sub(m);
      line.push({ m, w, h });
    }
    guides.push(line);
    begin = i + 8;
  }
  let prior;
  for (const [k, line] of guides.entries()) {
    const steps = line.length - 1,
      root = line[0].m,
      tip = line.at(-1).m,
      middle = line[Math.floor(steps / 2)],
      w = middle.w.length();
    const last = prior;
    prior = line;
    if (
      last &&
      last.length === line.length &&
      last.at(-1).m.distanceTo(tip) < 0.0025 &&
      last[0].m.distanceTo(root) < 0.017 &&
      w < 0.5 * last[Math.floor(steps / 2)].w.length()
    )
      continue;
    const bang = tip.y > eyeY - 0.008 && tip.y < eyeY + 0.047 && tip.z > 0.026,
      braid = steps <= 9,
      loop = root.distanceTo(tip) < 0.012;
    if (!braid && w < 0.004 && steps > 10 && !loop && guides.length > 14)
      continue;
    const count = braid ? 3 : loop ? 8 : bang ? 5 : tip.y < 1 ? 8 : 6;
    const profile = [
      [-1, -0.1],
      [-0.74, 0.83],
      [0.62, 1.0],
      [1, 0.05],
      [0, -0.47],
    ];
    const sides = profile.length;
    for (let s = 0; s <= count; s++) {
      const t = s / count,
        row = Math.round(t * steps),
        { m, w, h } = line[row];
      const width = w
        .clone()
        .multiplyScalar((bang ? 1.36 : braid ? 1.16 : 1.24) * (1 + 0.23 * t));
      const thick = h.clone().multiplyScalar(bang ? 1.08 : 1.18);
      if (s === count && !braid && !loop) {
        width.copy(line[steps - 2].w).multiplyScalar(bang ? 1.27 : 0.95);
        thick.copy(line[steps - 2].h).multiplyScalar(0.62);
      }
      const side = width.clone().normalize(),
        up = thick.clone().normalize(),
        base = P.length / 3;
      for (let j = 0; j < sides; j++) {
        const [x, z] = profile[j];
        const v = m.clone().addScaledVector(width, x).addScaledVector(thick, z);
        if (bang)
          v.y +=
            t *
            t *
            (0.003 + 0.003 * Math.sin(k * 32.7) + 0.002 * x * Math.cos(k * 5));
        const n = up
          .clone()
          .multiplyScalar(z)
          .addScaledVector(side, x * 0.47)
          .normalize();
        P.push(...v.toArray());
        N.push(...n.toArray());
        U.push(0.5 + 0.485 * x, t);
        const next = base + ((j + 1) % sides);
        if (s < count)
          I.push(
            base + j,
            next,
            base + j + sides,
            next,
            next + sides,
            base + j + sides,
          );
        if (j > 0 && j < sides - 1) {
          if (s === 0) I.push(base, base + j + 1, base + j);
          if (s === count) I.push(base, base + j, base + j + 1);
        }
      }
    }
  }
  if (!P.length) return { pos, normal, uv, index };
  return {
    pos: new Float32Array(P),
    normal: new Float32Array(N),
    uv: new Float32Array(U),
    index: P.length / 3 >= 65535 ? new Uint32Array(I) : new Uint16Array(I),
  };
}
