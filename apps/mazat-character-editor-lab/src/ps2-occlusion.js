import { packAvatar } from "./avatar.js";
import { stream } from "./fit.js";
import { decode } from "fast-png";
import { Vector3 } from "three";
// Integrate visibility from an evenly spaced set of directions. Coverage of
// the alpha-cut fabric matters here, especially around the collar and cuffs.
export function bakeOcclusion(model, imageAt) {
  const { doc, binary } = model,
    groups = new Map(),
    parts = [];
  for (let m of doc.meshes)
    for (const p of m.primitives) {
      const a = p.attributes,
        key = a.POSITION,
        name = doc.materials[p.material].name;
      if (!groups.has(key)) {
        const xyz = stream(model, key),
          n = xyz.length / 3;
        groups.set(key, {
          xyz,
          norm: stream(model, a.NORMAL),
          u: stream(model, a.TEXCOORD_0),
          projected: new Float32Array(xyz.length),
          sum: new Float32Array(n),
          den: new Float32Array(n),
          base: new Float32Array(n),
          refs: [],
        });
      }
      const group = groups.get(key);
      group.refs.push(p);
      const idx = stream(model, p.indices);
      const k = /_Face_\d+_SKIN/.test(name)
        ? 0.63
        : /Eye|FaceBrow|Mouth/.test(name)
          ? 0.19
          : /_Hair/.test(name)
            ? 0.58
            : 0.67;
      for (let v of idx) group.base[v] = k;
      if (!/Eye|FaceBrow|Mouth/.test(name)) {
        const png = /_CLOTH/.test(name) && imageAt(model, p.material);
        parts.push({ group, idx, mask: png ? decode(png) : null });
      }
    }
  const S = 1100,
    depth = new Float32Array(S * S);
  for (let dir = 0; dir < 52; dir++) {
    depth.fill(-10);
    const y = (dir + 0.5) / 26 - 1,
      a = dir * 2.39996322973,
      r = Math.sqrt(1 - y * y),
      f = new Vector3(Math.sin(a) * r, y, Math.cos(a) * r),
      right = new Vector3(Math.cos(a), 0, -Math.sin(a)),
      up = f.clone().cross(right);
    for (const { xyz, projected: t } of groups.values()) {
      for (let i = 0; i < t.length; i += 3) {
        const x = xyz[i],
          y = xyz[i + 1] - 0.82,
          z = xyz[i + 2];
        t[i] = 550 + (right.x * x + right.z * z) * 604;
        t[i + 1] = 550 + (up.x * x + up.y * y + up.z * z) * 604;
        t[i + 2] = f.x * x + f.y * y + f.z * z;
      }
    }
    for (const {
      group: { projected: t, u },
      idx,
      mask,
    } of parts) {
      for (let i = 0; i < idx.length; i += 3) {
        const ai = idx[i],
          bi = idx[i + 1],
          ci = idx[i + 2],
          A = ai * 3,
          B = bi * 3,
          C = ci * 3,
          x = t[A],
          y = t[A + 1],
          bx = t[B] - x,
          by = t[B + 1] - y,
          cx = t[C] - x,
          cy = t[C + 1] - y,
          area = bx * cy - by * cx;
        if (Math.abs(area) < 0.001) continue;
        const left = Math.ceil(Math.min(x, t[B], t[C])),
          right = Math.max(x, t[B], t[C]),
          top = Math.ceil(Math.min(y, t[B + 1], t[C + 1])),
          bottom = Math.max(y, t[B + 1], t[C + 1]);
        for (let v = top; v <= bottom; v++)
          for (let j = left; j <= right; j++) {
            const b = ((j - x) * cy - (v - y) * cx) / area,
              c = (bx * (v - y) - by * (j - x)) / area,
              a = 1 - b - c;
            if (a < 0 || b < 0 || c < 0) continue;
            if (v < 0 || j < 0 || v >= S || j >= S) continue;
            const h = v * S + j,
              d = t[A + 2] * a + t[B + 2] * b + t[C + 2] * c;
            if (depth[h] >= d) continue;
            if (mask && mask.channels === 4) {
              const U = Math.floor(
                (u[ai * 2] * a + u[bi * 2] * b + u[ci * 2] * c) * mask.width,
              );
              const V = Math.floor(
                (u[ai * 2 + 1] * a + u[bi * 2 + 1] * b + u[ci * 2 + 1] * c) *
                  mask.height,
              );
              if (mask.data[4 * (V * mask.width + U) + 3] < 96) continue;
            }
            depth[h] = d;
          }
      }
    }
    for (const { projected: t, norm, sum, den } of groups.values())
      for (let i = 0; i < t.length; i += 3) {
        const w = norm[i] * f.x + norm[i + 1] * f.y + norm[i + 2] * f.z;
        if (w <= 0.05) continue;
        if (t[i] < 0 || t[i + 1] < 0 || t[i] >= S - 0.5 || t[i + 1] >= S - 0.5)
          continue;
        const dist =
          depth[Math.round(t[i + 1]) * S + Math.round(t[i])] - t[i + 2];
        const cover =
          dist > 0.0025
            ? Math.min(1, (dist - 0.0025) / 0.003) *
              Math.max(0, 1 - dist / 0.25)
            : 0;
        den[i / 3] += w;
        sum[i / 3] += cover * w;
      }
  }
  let length = binary.length,
    chunks = [binary];
  for (const { sum, den, base, refs } of groups.values()) {
    const data = new Uint8Array(sum.length * 4);
    for (let i = 0; i < sum.length; i++) {
      const shade = (base[i] * sum[i]) / Math.max(1, den[i]);
      data.set(
        [
          Math.round(255 * (1 - 0.92 * shade)),
          Math.round(255 * (1 - shade)),
          Math.round(255 * (1 - 0.78 * shade)),
          255,
        ],
        4 * i,
      );
    }
    const offset = Math.ceil(length / 4) * 4;
    chunks.push(new Uint8Array(offset - length), data);
    length = offset + data.length;
    const bufferView =
      doc.bufferViews.push({
        buffer: 0,
        byteOffset: offset,
        byteLength: data.length,
        target: 34962,
      }) - 1;
    const index =
      doc.accessors.push({
        bufferView,
        componentType: 5121,
        normalized: true,
        count: sum.length,
        type: "VEC4",
      }) - 1;
    for (let p of refs) p.attributes.COLOR_0 = index;
  }
  return packAvatar(doc, chunks, length);
}
