// From a field to a mesh: naive surface nets, and an exact 2D distance transform for flat artwork (text, svg, images).
import { smoothNormals } from './geometry.js';
import { v3 } from '../core/math.js';

/**
 * Surface of field(x, y, z) = 0, negative inside. Vertices are pulled onto the true surface with a few Newton steps,
 * so a coarse grid still gives a clean shape.
 * `steep`: the field never changes faster than this per unit of length. Given that, blocks of space that cannot hold the
 * surface are left out, which gives the same mesh several times sooner. Leave it out for a field that is no real distance.
 */
export function surfaceNets(field, min, max, res, { project = 2, relax = 1, slope = 0.2, steep = 0 } = {}) {
  const size = v3.sub(max, min), cell = Math.max(...size) / res, dims = size.map((s) => Math.max(4, Math.ceil(s / cell) + 1));
  const [nx, ny, nz] = dims, value = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  const read = (i, j, k) => field(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const keep = (i, j, k, v) => { // the outermost layer is always outside, so the surface is closed
    const edge = i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1;
    value[at(i, j, k)] = edge ? Math.max(v, cell * 0.5) : v;
  };
  const B = steep ? 5 : 1, far = steep * cell * ((B - 1) / 2 * Math.sqrt(3) + 1.5); // only values next to the surface are ever used as numbers; of all others only the sign counts
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const middle = steep ? read(i + (B - 1) / 2, j + (B - 1) / 2, k + (B - 1) / 2) : 0, empty = steep > 0 && Math.abs(middle) > far;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) keep(a, b, c, empty ? middle : read(a, b, c));
  }
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const EDGES = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const corner = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      corner[c] = value[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))];
      if (corner[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of EDGES) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const t = corner[a] / (corner[a] - corner[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      n++;
    }
    vert[at(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + x / n) * cell, min[1] + (j + y / n) * cell, min[2] + (k + z / n) * cell);
  }
  // one quad for every grid edge that crosses the surface
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = value[at(i, j, k)] < 0;
    if (v !== value[at(i + 1, j, k)] < 0) quad(vert[at(i, j - 1, k - 1)], vert[at(i, j, k - 1)], vert[at(i, j, k)], vert[at(i, j - 1, k)], !v);
    if (v !== value[at(i, j + 1, k)] < 0) quad(vert[at(i - 1, j, k - 1)], vert[at(i - 1, j, k)], vert[at(i, j, k)], vert[at(i, j, k - 1)], !v);
    if (v !== value[at(i, j, k + 1)] < 0) quad(vert[at(i - 1, j - 1, k)], vert[at(i, j - 1, k)], vert[at(i, j, k)], vert[at(i - 1, j, k)], !v);
  }
  const positions = new Float32Array(pos), indices = new Uint32Array(idx), count = positions.length / 3;
  const grad = (x, y, z, e = cell * 0.2) => [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)].map((g) => g / (2 * e));
  const pull = () => {
    for (let i = 0; i < count; i++) {
      const o = i * 3, [x, y, z] = [positions[o], positions[o + 1], positions[o + 2]], g = grad(x, y, z), l = v3.dot(g, g);
      if (l < 1e-8) continue;
      const step = Math.max(-cell, Math.min(cell, field(x, y, z) / Math.sqrt(l))) / Math.sqrt(l);
      positions[o] -= g[0] * step;
      positions[o + 1] -= g[1] * step;
      positions[o + 2] -= g[2] * step;
    }
  };
  for (let r = 0; r < relax; r++) {
    laplace(positions, indices);
    for (let i = 0; i < project; i++) pull();
  }
  const mesh = { positions, indices, uvs: new Float32Array(count * 2), flow: new Float32Array(count * 3) };
  mesh.weld = { id: Uint32Array.from({ length: count }, (_, i) => i), count };
  mesh.normals = smoothNormals(mesh);
  // facets leave rings on polished surfaces; the field itself knows its slope exactly. Where the two disagree there is a fold, and the facets are right
  for (let i = 0; i < count; i++) {
    const o = i * 3, g = grad(positions[o], positions[o + 1], positions[o + 2], cell * slope), l = v3.len(g), m = [mesh.normals[o], mesh.normals[o + 1], mesh.normals[o + 2]];
    if (!(l > 1e-6)) continue;
    const agree = Math.min(1, Math.max(0, (v3.dot(g, m) / l - 0.85) / 0.1));
    mesh.normals.set(v3.norm(m.map((x, c) => x * (1 - agree) + (g[c] / l) * agree)), o);
  }
  return mesh;
}

/** One gentle smoothing step: vertices move halfway to the mean of their neighbours. */
export function laplace(positions, indices, k = 0.5) {
  const n = positions.length / 3, sum = new Float32Array(n * 3), w = new Float32Array(n);
  for (let t = 0; t < indices.length; t += 3) for (let c = 0; c < 3; c++) {
    const a = indices[t + c], b = indices[t + (c + 1) % 3];
    for (let x = 0; x < 3; x++) {
      sum[a * 3 + x] += positions[b * 3 + x];
      sum[b * 3 + x] += positions[a * 3 + x];
    }
    w[a]++;
    w[b]++;
  }
  for (let i = 0; i < n; i++) if (w[i]) for (let x = 0; x < 3; x++) positions[i * 3 + x] += (sum[i * 3 + x] / w[i] - positions[i * 3 + x]) * k;
}

/** Signed distance in pixels from a coverage image (0..1). Positive outside. Exact transform after Felzenszwalb and Huttenlocher, with sub-pixel edges. */
export function distance2D(cover, w, h) {
  const FAR = 1e20, outer = new Float64Array(w * h), inner = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = cover[i];
    outer[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
    inner[i] = a >= 1 ? FAR : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  const n = Math.max(w, h), f = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1);
  const line = (grid, offset, stride, length) => {
    for (let q = 0; q < length; q++) f[q] = grid[offset + q * stride];
    v[0] = 0;
    z[0] = -FAR;
    z[1] = FAR;
    for (let q = 1, k = 0; q < length; q++) {
      let s;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = FAR;
    }
    for (let q = 0, k = 0; q < length; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      grid[offset + q * stride] = f[r] + (q - r) * (q - r);
    }
  };
  for (const g of [outer, inner]) {
    for (let x = 0; x < w; x++) line(g, x, w, h);
    for (let y = 0; y < h; y++) line(g, y * w, 1, w);
  }
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = Math.sqrt(outer[i]) - Math.sqrt(inner[i]);
  return out;
}

/** Blurs an image in place: three box filters each way come close to a Gaussian of this radius (pixels). */
function soften(image, w, h, sigma) {
  const reach = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2)), line = new Float32Array(Math.max(w, h));
  const pass = (offset, stride, length) => {
    const get = (i) => image[offset + Math.min(length - 1, Math.max(0, i)) * stride];
    let sum = 0;
    for (let i = -reach; i <= reach; i++) sum += get(i);
    for (let i = 0; i < length; i++) {
      line[i] = sum / (2 * reach + 1);
      sum += get(i + reach + 1) - get(i - reach);
    }
    for (let i = 0; i < length; i++) image[offset + i * stride] = line[i];
  };
  for (let round = 0; round < 3; round++) {
    for (let y = 0; y < h; y++) pass(y * w, 1, w);
    for (let x = 0; x < w; x++) pass(x, w, h);
  }
}

/** Flat artwork to a solid with soft edges. `cover` is alpha 0..1, y down. `height` is the world height of the picture. */
export function extrude({ cover, w, h, height = 1, depth = 0.3, round = 0.7, puff = 0, detail = 1 }) {
  const dist = distance2D(cover, w, h), px = height / h, width = w * px, half = depth / 2, fine = 110 * detail;
  // the distance is measured between pixels and wobbles by a part of one along slanted edges: on a rounded rim that shows as crimps
  soften(dist, w, h, Math.max(1, (0.45 * h) / fine));
  const at = (x, y) => { // world to pixels, bilinear
    const u = Math.min(w - 1.001, Math.max(0, x / px + w / 2 - 0.5)), v = Math.min(h - 1.001, Math.max(0, h / 2 - y / px - 0.5));
    const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * w + i;
    return ((dist[o] * (1 - a) + dist[o + 1] * a) * (1 - b) + (dist[o + w] * (1 - a) + dist[o + w + 1] * a) * b) * px;
  };
  const r = Math.min(half * 0.98, half * round);
  const field = (x, y, z) => {
    const d = at(x, y), swell = puff ? puff * Math.sqrt(Math.max(0, Math.min(1, -d / (height * 0.12)))) * half : 0;
    const a = d + r, b = Math.abs(z) - half - swell + r;
    const p = Math.max(a, 0), q = Math.max(b, 0);
    return Math.min(Math.max(a, b), 0) + Math.sqrt(p * p + q * q) - r;
  };
  const pad = height * 0.06, zmax = half * (1 + puff) + pad;
  const mesh = surfaceNets(field, [-width / 2 - pad, -height / 2 - pad, -zmax], [width / 2 + pad, height / 2 + pad, zmax], Math.round(Math.max(width, height) / height * fine), { relax: 1, project: 2, slope: 0.8 });
  const { positions: p, uvs, flow } = mesh;
  for (let i = 0; i < p.length / 3; i++) {
    uvs[i * 2] = p[i * 3] / width + 0.5;
    uvs[i * 2 + 1] = 0.5 - p[i * 3 + 1] / height;
    flow.set([0.35, -1, 0], i * 3);
  }
  return mesh;
}
