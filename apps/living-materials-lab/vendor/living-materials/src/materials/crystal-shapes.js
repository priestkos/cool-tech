// The shapes behind crystal.js. A crystal is a convex solid: a list of flat faces, each lying in a plane, exactly as minerals grow.
// The planes are cut against each other once, here; the GPU then gets corners to draw and planes to follow light between.

export const SPECIES = ['quartz', 'blades', 'cubes', 'needles', 'spikes', 'octahedra', 'garnets', 'slabs'];
export const VARIANTS = 32;      // different individuals per species
export const LEVELS = 3;         // levels of detail
export const MAX_FACES = 14, MAX_CORNERS = 8;
/** vec4 per solid: 1 header, then the planes, then the corners of every face. */
export const STRIDE = 1 + MAX_FACES + MAX_FACES * MAX_CORNERS;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((x) => x / l);
};
const mix = (a, b, k) => a + (b - a) * k;

/**
 * Cut a solid out of space. Every plane { n, d, top } keeps the side where dot(n, p) <= d.
 * Returns the faces that remain, each with its corners in order, seen from outside.
 */
export function cut(planes) {
  const faces = [];
  for (const [i, { n, d }] of planes.entries()) {
    const x = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n)), y = cross(n, x), far = 50;
    let ring = [[-far, -far], [far, -far], [far, far], [-far, far]].map(([a, b]) => n.map((q, c) => q * d + x[c] * a + y[c] * b));
    for (const [k, q] of planes.entries()) {
      if (k === i || !ring.length) continue;
      const next = [];
      ring.forEach((p, j) => {
        const r = ring[(j + 1) % ring.length], e = dot(q.n, p) - q.d, f = dot(q.n, r) - q.d;
        if (e <= 1e-9) next.push(p);
        if ((e < -1e-9 && f > 1e-9) || (e > 1e-9 && f < -1e-9)) next.push(p.map((v, c) => mix(v, r[c], e / (e - f))));
      });
      ring = next;
    }
    ring = ring.filter((p, j) => Math.hypot(...p.map((v, c) => v - ring[(j + 1) % ring.length][c])) > 2e-3);
    if (ring.length < 3) continue;
    let area = [0, 0, 0];
    for (let j = 1; j + 1 < ring.length; j++) area = area.map((v, c) => v + cross(ring[j].map((q, z) => q - ring[0][z]), ring[j + 1].map((q, z) => q - ring[0][z]))[c] / 2);
    faces.push({ ...planes[i], ring, area: Math.hypot(...area) });
  }
  return faces;
}

/** Turn a direction around X, then Z. */
const tilt = (n, a, b) => {
  const y = n[1] * Math.cos(a) - n[2] * Math.sin(a), z = n[1] * Math.sin(a) + n[2] * Math.cos(a);
  return [n[0] * Math.cos(b) - y * Math.sin(b), n[0] * Math.sin(b) + y * Math.cos(b), z];
};
const side = (degrees, up = 0) => {
  const a = (degrees * Math.PI) / 180, u = (up * Math.PI) / 180;
  return [Math.cos(a) * Math.cos(u), Math.sin(a) * Math.cos(u), Math.sin(u)];
};

const FLOOR = { n: [0, 0, -1], d: 0.42 };

/** A broken root: rough inclined faces that close the crystal below. It only shows when a crystal comes loose. */
const root = (r, depth, n = 3) => Array.from({ length: n }, (_, i) => ({ n: side(i * (360 / n) + r() * 50, -mix(48, 74, r())), d: depth * mix(0.7, 1.05, r()) }));

/**
 * One individual of each species. Radius about 1, growing along +Z from 0. Faces marked `top` ride on the tip:
 * a prism gets longer by moving them, so that the angles of its point stay what the mineral wants.
 * `lite` drops small faces for small sizes on screen.
 */
const GROW = {
  // hexagonal prism, three large and three small rhombohedral faces, now and then a small bevel
  quartz(r, lite) {
    const out = [], turn = r() * 60, n = 6, major = r() < 0.75 ? 0.16 : 0.03;
    for (let i = 0; i < n; i++) out.push({ n: side(turn + i * 60), d: mix(0.68, 0.95, r()) });
    const tips = [];
    for (let i = 0; i < n; i++) tips.push({ n: side(turn + i * 60, 38.2), d: (i % 2 ? major : 0) + 0.62 * mix(0.86, 1.12, r()), top: true });
    if (lite) { // four sides and four roof faces carry the same outline
      return [0, 1, 2, 3].map((i) => ({ n: side(turn + i * 90), d: mix(0.68, 0.88, r()) })).concat([0, 1, 2, 3].map((i) => ({ n: side(turn + i * 90, 38.2), d: 0.62 * mix(0.9, 1.1, r()), top: true })), FLOOR);
    }
    if (r() < 0.35) tips.pop();
    return [...tips, ...out, ...root(r, 0.5, 2)];
  },
  // flat slabs with chisel tips: kyanite, selenite, tourmaline slices
  blades(r, lite) {
    const flat = mix(0.2, 0.34, r()), lean = mix(18, 46, r()), way = r() < 0.5 ? 1 : -1;
    const tips = [{ n: side(way > 0 ? 0 : 180, lean), d: 0.5, top: true }, { n: side(way > 0 ? 180 : 0, mix(8, 30, r())), d: mix(0.55, 0.9, r()), top: true }];
    tips.push({ n: side(90, 28), d: mix(0.3, 0.5, r()), top: true }, { n: side(270, 28), d: mix(0.3, 0.5, r()), top: true });
    const out = [{ n: side(0), d: mix(0.8, 1.05, r()) }, { n: side(180), d: mix(0.8, 1.05, r()) }, { n: side(90), d: flat }, { n: side(270), d: flat }];
    if (!lite) for (const a of [38, 142, 218, 322]) if (r() < 0.8) out.push({ n: side(a), d: mix(0.72, 0.9, r()) * 0.86 });
    return [...tips, ...out, ...(lite ? [FLOOR] : root(r, 0.5, 2))];
  },
  // pyrite and fluorite: cubes stuck in at any angle, some with cut corners
  cubes(r, lite) {
    const a = mix(-0.6, 0.6, r()), b = r() * 6.28, h = 0.78, out = [];
    for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) out.push({ n: tilt(n, a, b), d: h * mix(0.92, 1.08, r()) });
    if (!lite && r() < 0.6) for (const n of [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]]) if (r() < 0.8) out.push({ n: tilt(unit(n), a, b), d: h * mix(1.42, 1.62, r()) });
    return out;
  },
  // long thin prisms that taper a little
  needles(r, lite) {
    const n = lite ? 4 : 6, turn = r() * 60, out = [], tips = [];
    for (let i = 0; i < n; i++) out.push({ n: side(turn + (i * 360) / n), d: mix(0.62, 0.9, r()) });
    for (let i = 0; i < (lite ? 4 : 3 + Math.floor(r() * 3)); i++) tips.push({ n: side(turn + 20 + (i * 360) / (lite ? 4 : 3.7), mix(24, 34, r())), d: mix(0.5, 0.75, r()), top: true });
    return [...tips, ...out, ...(lite ? [FLOOR] : root(r, 0.5, 2))];
  },
  // dogtooth calcite: steep double pyramids, sharp as teeth. Unit height; made longer by stretching
  spikes(r, lite) {
    const n = lite ? 4 : 6, turn = r() * 60, out = [];
    for (let i = 0; i < n; i++) {
      const w = mix(0.76, 0.96, r()) * (i % 2 ? 1 : 0.92);
      out.push({ n: unit([...side(turn + (i * 360) / n + (lite ? 0 : i % 2 ? 7 : -7)).slice(0, 2), w * mix(0.94, 1.06, r())]), w });
    }
    for (const f of out) { // every face passes through (nearly) the same tip
      f.d = f.n[2] * mix(0.96, 1.05, r());
      delete f.w;
    }
    return [...out, ...(lite ? [FLOOR] : root(r, 0.34, 4))];
  },
  // spinel, diamond, fluorite
  octahedra(r, lite) {
    const a = mix(-0.5, 0.5, r()), b = r() * 6.28, h = 0.66, out = [];
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) out.push({ n: tilt(unit([x, y, z]), a, b), d: h * mix(0.9, 1.1, r()) });
    if (!lite && r() < 0.7) for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]]) out.push({ n: tilt(n, a, b), d: h * mix(1.2, 1.6, r()) });
    return out;
  },
  // rhombic dodecahedron: twelve equal diamonds
  garnets(r, lite) {
    const a = mix(-0.7, 0.7, r()), b = r() * 6.28, out = [];
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) for (const s of [1, -1]) for (const t of [1, -1]) {
      const n = [0, 0, 0];
      n[i] = s;
      n[j] = t;
      out.push({ n: tilt(unit(n), a, b), d: 0.8 * mix(0.94, 1.06, r()) });
    }
    return lite ? out.filter((_, i) => i !== 3 && i !== 7) : out;
  },
  // one tread of a stair: bismuth and other hoppers are stacks of these
  slabs(r) {
    const out = [{ n: [0, 0, 1], d: 1 }, { n: [0, 0, -1], d: 0 }];
    for (let i = 0; i < 4; i++) out.push({ n: [Math.round(Math.cos(i * Math.PI / 2)), Math.round(Math.sin(i * Math.PI / 2)), 0], d: mix(0.86, 1.06, r()) });
    return out;
  },
};

/** Every individual of every species, packed for the GPU. */
export function pack(rng) {
  const data = new Float32Array(SPECIES.length * VARIANTS * LEVELS * STRIDE * 4);
  SPECIES.forEach((name, s) => {
    for (let v = 0; v < VARIANTS; v++) for (let level = 0; level < LEVELS; level++) {
      const faces = prism(GROW[name](rng(977 * (s + 1) + 31 * v + 5), level === 2)), base = ((s * VARIANTS + v) * LEVELS + level) * STRIDE * 4;
      let list = faces;
      if (level === 1) { // without its smallest faces, if it is still a closed solid then
        const few = prism([...faces].sort((a, b) => b.area - a.area).slice(0, 10).map(({ n, d, top }) => ({ n, d, top })));
        if (few.every((f) => f.ring.every((p) => Math.hypot(p[0], p[1], p[2]) < 2))) list = few;
      }
      list = list.sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0)).slice(0, MAX_FACES); // faces of the tip first: the shader counts on it
      const tops = list.filter((f) => f.top).length;
      let low = 0;
      for (const f of list) for (const p of f.ring) low = Math.min(low, p[2]);
      data.set([list.length, tops, 0, low], base);
      for (let f = 0; f < MAX_FACES; f++) {
        const face = list[f], ring = face ? face.ring : [[0, 0, 0]];
        if (face) data.set([...face.n, face.d], base + (1 + f) * 4);
        for (let c = 0; c < MAX_CORNERS; c++) {
          const p = ring[Math.min(c, ring.length - 1)];
          data.set([p[0], p[1], p[2], p[3] || 0], base + (1 + MAX_FACES + f * MAX_CORNERS + c) * 4);
        }
      }
    }
  });
  return data;
}

/**
 * Cut a prism with its tip pulled far up, then lower the tip again. That way every side face exists however long the crystal gets.
 * Corners that ride on the tip carry a 1 as their fourth number.
 */
function prism(planes) {
  const lift = 6, faces = cut(planes.map(({ n, d, top }) => ({ n, d: top ? d + n[2] * lift : d, top }))), tips = faces.filter((f) => f.top);
  return faces.map((f) => ({ ...f, d: f.top ? f.d - f.n[2] * lift : f.d, ring: f.ring.map((p) => (tips.some((t) => Math.abs(dot(t.n, p) - t.d) < 1e-6) ? [p[0], p[1], p[2] - lift, 1] : p)) }));
}

/** The mesh all crystals share: a fan of triangles per face. The vertex shader looks the real corners up. aux = face, corner, piece, level. */
export function fans(level, pieces, faces = MAX_FACES, corners = MAX_CORNERS) {
  const vertices = new Float32Array(faces * corners * pieces * 12), indices = [];
  let at = 0;
  for (let k = 0; k < pieces; k++) for (let f = 0; f < faces; f++) for (let c = 0; c < corners; c++) {
    if (c > 1) indices.push(at - c, at - 1, at);
    vertices.set([0, 0, 0, 0, 0, 1, 0, 0, f, c, k, level], at++ * 12);
  }
  return { vertices, indices: new Uint32Array(indices) };
}

/** Most faces and corners any solid of a level uses, so that meshes carry nothing in vain. */
export function extent(data, level) {
  let faces = 0, corners = 0;
  for (let i = level; i < SPECIES.length * VARIANTS * LEVELS; i += LEVELS) {
    const n = data[i * STRIDE * 4];
    faces = Math.max(faces, n);
    for (let f = 0; f < n; f++) {
      let last = null, count = 0;
      for (let c = 0; c < MAX_CORNERS; c++) {
        const o = (i * STRIDE + 1 + MAX_FACES + f * MAX_CORNERS + c) * 4, key = [...data.slice(o, o + 3)].join();
        if (key !== last) count++;
        last = key;
      }
      corners = Math.max(corners, count);
    }
  }
  return [faces, corners];
}
