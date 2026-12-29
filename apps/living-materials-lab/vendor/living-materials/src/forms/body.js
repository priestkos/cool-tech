// Bodies: a skeleton dressed in blended round cones, with automatic two-bone weights, poses and a few looping motions.
import { m4, quat, v3 } from '../core/math.js';
import { surfaceNets } from './nets.js';
import * as horse from './horse.js';

/** Hard armour: a shell with rounded edges and a crisp seam. */
const PLATE = { plate: 0.62, blend: 0.006 };

/** Joint: [name, parent, x, y, z]. Flesh: [joint, from, to, radiusFrom, radiusTo, depth?, { blend?, carve?, plate? }?]; points are joint names or coordinates.
 * `plate` makes a shell with four sides instead of a round limb (0 sharp edges .. 1 all round), `blend` makes the seam of one part crisper than the rest, `carve` cuts it out, `floor` on the skeleton gives flat soles. */
export const SKELETONS = {
  // A hero in light armour, eight heads tall: broad shoulders, narrow waist, a helmet with a visor and a crest, gauntlets, boots.
  human: {
    joints: [
      ['hips', null, 0, 0.0, 0], ['spine', 'hips', 0, 0.17, 0.005], ['chest', 'spine', 0, 0.38, -0.005], ['neck', 'chest', 0, 0.665, -0.025], ['head', 'neck', 0, 0.76, -0.005],
      ['shoulderL', 'chest', 0.225, 0.585, -0.02], ['elbowL', 'shoulderL', 0.385, 0.30, -0.035], ['wristL', 'elbowL', 0.50, 0.045, 0.02], ['handL', 'wristL', 0.545, -0.055, 0.035],
      ['shoulderR', 'chest', -0.225, 0.585, -0.02], ['elbowR', 'shoulderR', -0.385, 0.30, -0.035], ['wristR', 'elbowR', -0.50, 0.045, 0.02], ['handR', 'wristR', -0.545, -0.055, 0.035],
      ['hipL', 'hips', 0.105, -0.07, 0], ['kneeL', 'hipL', 0.135, -0.53, 0.02], ['ankleL', 'kneeL', 0.15, -0.99, -0.03], ['toeL', 'ankleL', 0.17, -1.06, 0.12],
      ['hipR', 'hips', -0.105, -0.07, 0], ['kneeR', 'hipR', -0.135, -0.53, 0.02], ['ankleR', 'kneeR', -0.15, -0.99, -0.03], ['toeR', 'ankleR', -0.17, -1.06, 0.12],
    ],
    flesh: [
      // underneath: a lean body
      ['hips', [-0.055, -0.03, -0.005], [0.055, -0.03, -0.005], 0.108, 0.108, 0.95], ['hips', [0, -0.02, 0], 'spine', 0.114, 0.108, 0.9], ['spine', 'spine', [0, 0.33, 0], 0.108, 0.128, 0.88],
      ['chest', [-0.085, 0.45, -0.015], [0.085, 0.45, -0.015], 0.120, 0.120, 0.92], ['chest', [-0.15, 0.57, -0.03], [0.15, 0.57, -0.03], 0.064, 0.064, 1.05], ['neck', [0, 0.60, -0.03], [0, 0.80, -0.008], 0.078, 0.070],
      // plates on it: belly, breast, belt, collar
      ['spine', [0, 0.12, 0.045], [0, 0.225, 0.058], 0.092, 0.100, 0.72, PLATE], ['spine', [0, 0.215, 0.052], [0, 0.325, 0.066], 0.098, 0.112, 0.70, PLATE], ['chest', [0, 0.32, 0.03], [0, 0.61, 0.012], 0.122, 0.200, 0.58, PLATE], ['chest', [0, 0.43, -0.07], [0, 0.60, -0.075], 0.118, 0.150, 0.42, PLATE],
      ['hips', [0, 0.045, 0.002], [0, 0.105, 0.004], 0.138, 0.130, 0.86, PLATE], ['hips', [0, 0.095, 0.10], [0, -0.085, 0.085], 0.052, 0.026, 0.8, PLATE], ['chest', [0, 0.57, -0.028], [0, 0.715, -0.026], 0.128, 0.088, 0.92, PLATE],
      // helmet: shell and chin, a visor cut right round to the temples, the lens inside it, a low crest from brow to nape
      ['head', [0, 0.800, -0.010], [0, 0.895, -0.022], 0.088, 0.113, 1.16], ['head', [0, 0.782, 0.030], [0, 0.830, 0.030], 0.060, 0.076, 1.0],
      ['head', [-0.2, 0.884, 0.128], [0.2, 0.884, 0.128], 0.034, 0.034, 3.6, { plate: 0.55, blend: 0.010, carve: true }], ['head', [0, 0.800, -0.010], [0, 0.895, -0.022], 0.075, 0.100, 1.16, { blend: 0.007 }],
      ['head', [-0.017, 0.886, -0.062], [0.017, 0.886, -0.062], 0.146, 0.146, 1, { plate: 1, blend: 0.012 }],
      ...['L', 'R'].flatMap((s) => {
        const k = s === 'L' ? 1 : -1, j = (name) => name + s, at = (x, y, z) => [x * k, y, z];
        return [
          ['chest', at(0.072, 0.415, 0.088), at(0.094, 0.562, 0.080), 0.060, 0.086, 0.55, PLATE], ['chest', at(0.095, 0.27, -0.02), at(0.16, 0.49, -0.035), 0.050, 0.078], ['chest', at(0.03, 0.655, -0.035), at(0.18, 0.605, -0.03), 0.050, 0.05], ['head', at(0.090, 0.860, -0.035), at(0.122, 0.860, -0.035), 0.036, 0.030, 1, { plate: 1, blend: 0.006 }],
          // shoulder plates one over the other, arm, gauntlet
          [j('shoulder'), at(0.198, 0.662, -0.022), at(0.305, 0.545, -0.028), 0.062, 0.094, 1.08, PLATE], [j('shoulder'), at(0.268, 0.560, -0.026), at(0.322, 0.468, -0.028), 0.080, 0.070, 1.05, PLATE],
          [j('shoulder'), j('shoulder'), j('elbow'), 0.066, 0.048], [j('shoulder'), at(0.30, 0.46, -0.01), at(0.34, 0.39, -0.018), 0.055, 0.05], [j('elbow'), j('elbow'), j('wrist'), 0.05, 0.036],
          [j('elbow'), at(0.392, 0.305, -0.055), at(0.408, 0.255, -0.045), 0.044, 0.050, 0.9, PLATE], [j('elbow'), at(0.408, 0.245, -0.028), at(0.488, 0.072, 0.012), 0.066, 0.052, 1, PLATE], [j('elbow'), at(0.476, 0.10, 0.006), at(0.492, 0.066, 0.014), 0.060, 0.060, 1, PLATE],
          // hand: palm, four fingers that curl a little, thumb
          [j('wrist'), j('wrist'), j('hand'), 0.034, 0.034], [j('wrist'), at(0.522, 0.0, 0.012), at(0.555, -0.075, 0.01), 0.032, 0.029], [j('wrist'), at(0.522, 0.0, 0.048), at(0.555, -0.072, 0.058), 0.032, 0.029],
          ...[-0.006, 0.021, 0.048, 0.075].flatMap((z, f) => {
            const l = [0.82, 0.96, 1, 0.92][f];
            return [[j('hand'), at(0.556, -0.075, z), at(0.580, -0.075 - 0.064 * l, z + 0.004), 0.018, 0.016, 1, { blend: 0.004 }], [j('hand'), at(0.580, -0.075 - 0.064 * l, z + 0.004), at(0.566, -0.075 - 0.118 * l, z + 0.006), 0.016, 0.0125, 1, { blend: 0.004 }]];
          }),
          [j('wrist'), at(0.525, -0.005, 0.070), at(0.532, -0.06, 0.104), 0.024, 0.019, 1, { blend: 0.012 }], [j('hand'), at(0.532, -0.06, 0.104), at(0.545, -0.108, 0.110), 0.019, 0.014, 1, { blend: 0.004 }],
          // thigh and its plate, knee, shin, boot
          ['hips', at(0.062, -0.055, -0.050), at(0.075, -0.085, -0.045), 0.086, 0.084], [j('hip'), j('hip'), j('knee'), 0.104, 0.064], [j('hip'), at(0.125, -0.17, 0.028), at(0.138, -0.39, 0.028), 0.080, 0.058], ['hips', at(0.142, 0.045, 0.0), at(0.172, -0.115, 0.0), 0.040, 0.054, 1.5, PLATE],
          [j('hip'), at(0.136, -0.17, 0.052), at(0.139, -0.44, 0.050), 0.074, 0.054, 0.72, PLATE], [j('knee'), at(0.136, -0.475, 0.052), at(0.138, -0.60, 0.050), 0.046, 0.040, 0.95, PLATE], [j('knee'), j('knee'), j('ankle'), 0.062, 0.05], [j('knee'), at(0.146, -0.64, -0.026), at(0.15, -0.79, -0.034), 0.064, 0.054],
          [j('knee'), at(0.142, -0.60, 0.012), at(0.150, -0.985, -0.018), 0.070, 0.056, 0.98, PLATE], [j('knee'), at(0.1415, -0.60, 0.008), at(0.1425, -0.65, 0.006), 0.078, 0.074, 1.02, PLATE],
          [j('ankle'), at(0.15, -1.0, -0.03), at(0.155, -1.07, -0.028), 0.054, 0.062, 1.2, PLATE], [j('ankle'), at(0.152, -1.045, -0.07), at(0.168, -1.058, 0.115), 0.058, 0.060, 0.86, PLATE], [j('toe'), at(0.168, -1.058, 0.10), at(0.176, -1.070, 0.215), 0.060, 0.042, 0.80, PLATE],
        ];
      }),
    ],
    blend: 0.02,
    floor: -1.1,
  },
  quadruped: {
    joints: [
      ['hips', null, 0, 0.2, -0.55], ['spine', 'hips', 0, 0.24, -0.1], ['chest', 'spine', 0, 0.2, 0.38], ['neck', 'chest', 0, 0.36, 0.6], ['head', 'neck', 0, 0.74, 0.86], ['jaw', 'head', 0, 0.66, 1.12],
      ['tail', 'hips', 0, 0.26, -0.78], ['tail2', 'tail', 0, 0.12, -1.02], ['tailEnd', 'tail2', 0, -0.16, -1.16],
      ...['L', 'R'].flatMap((s) => {
        const k = s === 'L' ? 1 : -1;
        return [['shoulder' + s, 'chest', 0.15 * k, 0.12, 0.42], ['elbow' + s, 'shoulder' + s, 0.16 * k, -0.22, 0.38], ['wrist' + s, 'elbow' + s, 0.16 * k, -0.55, 0.43], ['paw' + s, 'wrist' + s, 0.16 * k, -0.86, 0.45],
          ['hip' + s, 'hips', 0.14 * k, 0.12, -0.55], ['knee' + s, 'hip' + s, 0.17 * k, -0.2, -0.44], ['hock' + s, 'knee' + s, 0.17 * k, -0.52, -0.68], ['foot' + s, 'hock' + s, 0.17 * k, -0.86, -0.6]];
      }),
    ],
    flesh: [
      ['hips', 'hips', 'spine', 0.22, 0.2], ['spine', 'spine', 'chest', 0.2, 0.25], ['chest', 'chest', [0, 0.2, 0.5], 0.25, 0.2], ['chest', [0, 0.26, 0.46], 'neck', 0.2, 0.14], ['neck', 'neck', 'head', 0.14, 0.095], ['head', 'head', 'jaw', 0.105, 0.055],
      ['head', [0.055, 0.84, 0.82], [0.075, 0.97, 0.8], 0.03, 0.012], ['head', [-0.055, 0.84, 0.82], [-0.075, 0.97, 0.8], 0.03, 0.012],
      ['hips', 'hips', 'tail', 0.12, 0.05], ['tail', 'tail', 'tail2', 0.05, 0.055], ['tail2', 'tail2', 'tailEnd', 0.055, 0.02],
      ...['L', 'R'].flatMap((s) => {
        const k = s === 'L' ? 1 : -1;
        return [['shoulder' + s, 'shoulder' + s, 'elbow' + s, 0.13, 0.075], ['elbow' + s, 'elbow' + s, 'wrist' + s, 0.07, 0.045], ['wrist' + s, 'wrist' + s, 'paw' + s, 0.043, 0.038], ['paw' + s, 'paw' + s, [0.16 * k, -0.89, 0.52], 0.045, 0.036],
          ['hip' + s, 'hip' + s, 'knee' + s, 0.165, 0.095], ['knee' + s, 'knee' + s, 'hock' + s, 0.09, 0.048], ['hock' + s, 'hock' + s, 'foot' + s, 0.045, 0.036], ['foot' + s, 'foot' + s, [0.17 * k, -0.89, -0.53], 0.045, 0.036]];
      }),
    ],
    blend: 0.07,
  },
  horse: horse.skeleton,
  serpent: (() => {
    const joints = [], flesh = [], n = 14;
    for (let i = 0; i <= n; i++) joints.push([`s${i}`, i ? `s${i - 1}` : null, 1.4 - (i / n) * 2.8, 0, 0]);
    for (let i = 0; i < n; i++) {
      const r = (k) => 0.17 * Math.sqrt(Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * (k / n) ** 0.8))) + 0.012;
      flesh.push([`s${i}`, `s${i}`, `s${i + 1}`, r(i), r(i + 1)]);
    }
    return { joints, flesh, blend: 0.004 }; // the cones already meet in one line; blending them would only make rings
  })(),
};

/** Read a skeleton: a preset name, or { joints, flesh?, blend? } in the format above. */
export function readSkeleton(spec) {
  const s = typeof spec === 'string' ? SKELETONS[spec] : spec;
  if (!s) throw new Error(`living-materials: unknown skeleton "${spec}". One of ${Object.keys(SKELETONS).join(', ')}, or { joints, flesh }.`);
  const names = s.joints.map((j) => j[0]);
  const joints = s.joints.map(([name, parent, x, y, z]) => ({ name, parent: parent === null ? -1 : names.indexOf(parent), position: [x, y, z] }));
  joints.forEach((j, i) => {
    if (j.parent >= i) throw new Error(`living-materials: joint "${j.name}" must come after its parent.`);
  });
  const point = (p) => (typeof p === 'string' ? joints[names.indexOf(p)].position : p);
  const flesh = s.flesh
    ? s.flesh.map(([j, a, b, ra, rb, flat = 1, how = {}]) => ({ joint: names.indexOf(j), a: point(a), b: point(b), ra, rb, flat, blend: how.blend ?? null, carve: !!how.carve, plate: how.plate ?? null }))
    : joints.filter((j) => j.parent >= 0).map((j) => ({ joint: j.parent, a: joints[j.parent].position, b: j.position, ra: 0.08, rb: 0.06, flat: 1, blend: null, carve: false, plate: null }));
  return { names, joints, flesh, blend: s.blend ?? 0.05, floor: s.floor ?? null };
}

/** What of a round cone does not depend on the place: this is asked millions of times per body. */
const coneOf = ({ a, b, ra, rb, flat }) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = ra - rb;
  return { ax: a[0], ay: a[1], az: a[2], bx, by, bz, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, bend: Math.sign(rr) * rr * rr, ra, rb, flat, thin: Math.min(1, flat) };
};

/** Signed distance to a round cone (after Inigo Quilez). */
function roundCone(px, py, pz, { ax, ay, az, bx, by, bz, l2, rr, a2, il2, bend, ra, rb, flat, thin }) {
  const qx = px - ax, qy = py - ay, qz = (pz - az) / flat, y = qx * bx + qy * by + qz * bz, zz = y - l2;
  const ux = qx * l2 - bx * y, uy = qy * l2 - by * y, uz = qz * l2 - bz * y, x2 = ux * ux + uy * uy + uz * uz, y2 = y * y * l2, z2 = zz * zz * l2, k = bend * x2;
  let d;
  if (Math.sign(zz) * a2 * z2 > k) d = Math.sqrt(x2 + z2) * il2 - rb;
  else if (Math.sign(y) * a2 * y2 < k) d = Math.sqrt(x2 + y2) * il2 - ra;
  else d = (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - ra;
  return d * thin;
}

/** The frame of a plate: along its axis, to its side, and outwards. */
function frameOf(c) {
  const v = v3.sub(c.b, c.a), length = v3.len(v), u = v3.norm(v), guide = Math.abs(u[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1], out = v3.norm(v3.add(guide, u, -v3.dot(guide, u)));
  return { u, length, out, side: v3.cross(u, out) };
}

/** Signed distance (from below) to a tapered shell with rounded edges and a slightly vaulted face, so that light runs over it in one clean stroke. */
function plate(px, py, pz, c) {
  const { u, out, side, length } = c.frame, qx = px - c.a[0], qy = py - c.a[1], qz = pz - c.a[2], y = qx * u[0] + qy * u[1] + qz * u[2];
  const r = c.ra + (c.rb - c.ra) * Math.min(1, Math.max(0, y / length)), across = Math.abs(qx * side[0] + qy * side[1] + qz * side[2]), round = c.plate * Math.min(r, r * c.flat), vault = c.plate * 0.22 * Math.min(1, (across / r) ** 2) * r * Math.min(1, c.flat);
  const corner = (a, b, k) => { const u0 = Math.max(0, a + k), v0 = Math.max(0, b + k); return Math.sqrt(u0 * u0 + v0 * v0) + Math.min(0, Math.max(a, b) + k) - k; };
  const wall = corner(across - r, Math.abs(qx * out[0] + qy * out[1] + qz * out[2]) - r * c.flat + vault, round), end = Math.abs(y - length / 2) - length / 2;
  return corner(wall, end, Math.min(round, length * 0.5) * 0.55);
}

const distance = (x, y, z, c) => (c.plate === null ? roundCone(x, y, z, c.cone) : plate(x, y, z, c));

const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k / 6;
};

export function bodyMesh({ skeleton = 'human', detail = 1, thickness = 1 } = {}) {
  const S = readSkeleton(skeleton), k = S.blend * 2;
  const flesh = S.flesh.map((c) => ({ ...c, ra: c.ra * thickness, rb: c.rb * thickness, frame: c.plate === null ? null : frameOf(c) })).map((c) => ({ ...c, cone: coneOf(c) }));
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const c of flesh) for (const [p, r] of [[c.a, c.ra * Math.max(1, c.flat)], [c.b, c.rb * Math.max(1, c.flat)]]) for (let i = 0; i < 3; i++) {
    min[i] = Math.min(min[i], p[i] - r - 0.05);
    max[i] = Math.max(max[i], p[i] + r + 0.05);
  }
  const boxes = flesh.map((c) => ({ c, m: [0, 1, 2].map((i) => (c.a[i] + c.b[i]) / 2), r: Math.hypot(...v3.sub(c.a, c.b)) / 2 + Math.max(c.ra, c.rb) * (c.plate === null ? Math.max(1, c.flat) : Math.hypot(1, c.flat)) }));
  // most parts are far from most places: every block of space knows the few that can matter in it
  const BLOCK = 0.08, blocks = new Map(), partsAt = (x, y, z) => {
    const i = Math.floor(x / BLOCK), j = Math.floor(y / BLOCK), l = Math.floor(z / BLOCK), key = (i + 512) * 1048576 + (j + 512) * 1024 + l + 512;
    let list = blocks.get(key);
    if (!list) {
      const at = [i, j, l].map((n) => (n + 0.5) * BLOCK), h = BLOCK * 0.87, gap = ({ m, r }) => Math.max(0, Math.hypot(at[0] - m[0], at[1] - m[1], at[2] - m[2]) - r - h);
      const nearest = Math.min(...boxes.filter((b) => !b.c.carve).map((b) => Math.hypot(at[0] - b.m[0], at[1] - b.m[1], at[2] - b.m[2]) + b.r)), limit = boxes.reduce((s, b) => (b.c.carve ? s : Math.min(s, Math.max(0, distance(...at, b.c)) * 1.5 + h)), nearest);
      blocks.set(key, list = boxes.filter((b) => gap(b) <= limit + k + 0.02));
    }
    return list;
  };
  const field = (x, y, z) => {
    const list = partsAt(x, y, z);
    let d = 1;
    for (let i = 0; i < list.length; i++) {
      const { c, m, r } = list[i], mx = x - m[0], my = y - m[1], mz = z - m[2], far = Math.sqrt(mx * mx + my * my + mz * mz) - r;
      if (far > k + 0.02 && far > d + k) continue; // cannot touch the blend here
      const e = far > 0.3 ? far : distance(x, y, z, c), soft = c.blend === null ? k : c.blend * 2;
      d = c.carve ? -smin(-d, e, soft) : smin(d, e, soft);
    }
    return S.floor === null ? d : -smin(-d, y - S.floor, 0.02);
  };
  const mesh = surfaceNets(field, min, max, Math.round((S.floor === null ? 120 : 200) * detail), { relax: 1, project: 2, slope: 0.8, steep: 1.25 });
  const n = mesh.positions.length / 3, joints = new Uint8Array(n * 4), weights = new Float32Array(n * 4), size = new Float32Array(n);
  const related = (a, b) => S.joints[a].parent === b || S.joints[b].parent === a;
  for (let i = 0; i < n; i++) {
    const p = [mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]], best = new Map();
    let near = null;
    for (const { c } of partsAt(...p)) {
      if (c.carve) continue;
      const d = distance(...p, c);
      if (!best.has(c.joint) || d < best.get(c.joint).d) best.set(c.joint, { d, c });
      if (!near || d < near.d) near = { d, c };
    }
    let second = null;
    for (const [j, e] of best) if (related(j, near.c.joint) && (!second || e.d < second.d)) second = { ...e, j };
    // equal distance shares the vertex equally; the share fades within one blend width
    const share = second ? 0.5 * Math.max(0, 1 - (second.d - near.d) / (S.blend * 1.9)) ** 1.5 : 0;
    joints.set([near.c.joint, second ? second.j : near.c.joint, 0, 0], i * 4);
    weights.set([1 - share, share, 0, 0], i * 4);
    const { a, b, ra, rb } = near.c, ab = v3.sub(b, a), t = Math.min(1, Math.max(0, v3.dot(v3.sub(p, a), ab) / v3.dot(ab, ab)));
    mesh.flow.set(Math.abs(ab[0]) > 3 * Math.abs(ab[1]) && near.c.a[0] === -near.c.b[0] ? [0, -1, 0] : ab, i * 3);
    size[i] = Math.min(1.25, Math.max(0.5, 0.42 + (ra + (rb - ra) * t) / thickness * 6.2));
    mesh.uvs.set([joints[i * 4] / S.joints.length, t], i * 2);
  }
  // even the sizes out, so that no hard line shows where two radii meet
  for (let r = 0; r < 6; r++) smoothScalar(size, mesh.indices);
  mesh.joints = joints;
  mesh.weights = weights;
  mesh.size = size;
  mesh.skeleton = { names: S.names, joints: S.joints };
  return mesh;
}

export function smoothScalar(values, indices) {
  const sum = new Float32Array(values.length), w = new Float32Array(values.length);
  for (let t = 0; t < indices.length; t += 3) for (let c = 0; c < 3; c++) {
    const a = indices[t + c], b = indices[t + (c + 1) % 3];
    sum[a] += values[b];
    sum[b] += values[a];
    w[a]++;
    w[b]++;
  }
  for (let i = 0; i < values.length; i++) if (w[i]) values[i] = (values[i] + sum[i] / w[i]) / 2;
}

// ---- posing

/**
 * Bone matrices (column-major 4x4 per joint) for a pose { root: [x,y,z], turn: [rx,ry,rz], <joint>: [rx,ry,rz] | [x,y,z,w] }.
 * Rotations are about the body's own axes: X to its left, Y up, Z forward.
 */
export function boneMatrices(skeleton, pose, out = new Float32Array(skeleton.joints.length * 16)) {
  const world = [];
  skeleton.joints.forEach((j, i) => {
    const r = pose[j.name], q = r ? (r.length === 4 ? quat.norm(r) : quat.euler(r)) : [0, 0, 0, 1];
    let P, Q;
    if (j.parent < 0) {
      Q = pose.turn ? quat.mul(quat.euler(pose.turn), q) : q;
      P = v3.add(j.position, pose.root || [0, 0, 0]);
    } else {
      const up = world[j.parent];
      P = v3.add(up.P, quat.rotate(up.Q, v3.sub(j.position, skeleton.joints[j.parent].position)));
      Q = quat.mul(up.Q, q);
    }
    world.push({ P, Q });
    out.set(m4.compose(v3.sub(P, quat.rotate(Q, j.position)), Q, 1), i * 16);
  });
  return out;
}

const s = Math.sin, c = Math.cos;

/** Points of a human foot that touch the ground: heel and toe, with the joint that carries them. */
const SOLES = ['L', 'R'].flatMap((k) => [['ankle' + k, -0.105], ['toe' + k, 0.24]].map(([joint, z]) => ({ joint, at: [k === 'L' ? 0.16 : -0.16, -1.1, z] })));
let human = null;
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Set a human pose down: the lowest point of the feet stands on the ground. `flies` only keeps feet from sinking in. */
function grounded(pose, flies = false) {
  human ||= readSkeleton('human');
  const M = boneMatrices(human, pose), low = Math.min(...SOLES.map(({ joint, at }) => m4.point(M.subarray(human.names.indexOf(joint) * 16, human.names.indexOf(joint) * 16 + 16), at)[1])), up = -1.1 - low;
  return { ...pose, root: v3.add(pose.root, [0, flies ? Math.max(0, up) : up, 0]) };
}

/** Looping motions: fn(seconds) -> pose. Every joint keeps its own small delay, so nothing moves as one block. */
export const MOTIONS = {
  human: {
    /** At ease, breathing: weight on one leg, the head looks about. */
    idle: (t) => grounded({
      root: [0.016 + 0.010 * s(t * 0.7), -0.012 + 0.004 * s(t * 1.7), 0], hips: [0, 0.10, 0.045 + 0.01 * s(t * 0.7)], spine: [0.015 * s(t * 1.7), -0.05 + 0.02 * s(t * 0.6), -0.03], chest: [-0.02 + 0.025 * s(t * 1.7 - 0.4), -0.05 + 0.02 * s(t * 0.6 - 0.5), -0.025],
      neck: [0.03, 0.05 * s(t * 0.45), 0], head: [0.03 + 0.03 * s(t * 0.8 - 0.8), -0.05 + 0.20 * s(t * 0.45 - 0.3), 0.03 * s(t * 0.6)],
      shoulderL: [0.06 + 0.03 * s(t * 0.9 - 0.6), 0.1, -0.26 + 0.02 * s(t * 1.7 - 0.8)], shoulderR: [-0.04 - 0.03 * s(t * 0.9 - 0.6), -0.1, 0.24 - 0.02 * s(t * 1.7 - 0.8)], elbowL: [-0.32, 0, 0.05], elbowR: [-0.26, 0, -0.05],
      hipL: [-0.05, 0.12, 0.05], kneeL: [0.10, 0, 0], ankleL: [-0.05, 0, -0.095], hipR: [-0.13, -0.22, -0.13], kneeR: [0.24, 0, 0], ankleR: [-0.11, 0, 0.085],
    }),
    /** The stance of a poster: legs apart, fists at the ready, chest out. */
    hero: (t) => grounded({
      root: [0, -0.045 + 0.005 * s(t * 1.5), 0], turn: [0, 0.35, 0], hips: [0, 0.12, 0], spine: [-0.04, -0.12, 0], chest: [-0.10 + 0.02 * s(t * 1.5 - 0.4), -0.18, 0], neck: [0.05, -0.08, 0], head: [0.06, -0.12 + 0.03 * s(t * 0.6), 0],
      shoulderL: [0.32, 0.15, -0.02 + 0.015 * s(t * 1.5 - 0.7)], elbowL: [-0.95, 0.1, -0.35], shoulderR: [0.05, -0.1, -0.04 - 0.015 * s(t * 1.5 - 0.7)], elbowR: [-0.72, -0.1, 0.32], wristL: [-0.1, 0, -0.1], wristR: [-0.1, 0, 0.1], handL: [0, 0, -1.0], handR: [0, 0, 1.0],
      hipL: [-0.36, 0.20, 0.20], kneeL: [0.50, 0, 0], ankleL: [-0.14, 0.1, -0.20], hipR: [0.20, -0.30, -0.24], kneeR: [0.10, 0, 0], ankleR: [-0.28, -0.15, 0.22],
    }),
    walk: (t) => {
      const w = t * 5.2, leg = (p) => [-0.08 - 0.42 * s(p), 0, 0], knee = (p) => [0.12 + 0.88 * Math.max(0, c(p - 0.1)) ** 1.5, 0, 0], ankle = (p) => { // swinging it hangs a little; on the ground it is flat, lands on the heel and leaves over the toe
        const stands = smooth(-0.25, 0.55, -c(p)), flat = -(0.04 + leg(p)[0] + knee(p)[0]) - 0.30 * smooth(0.55, 1, s(p)) + 0.55 * smooth(0.45, 1, -s(p));
        return [(0.10 - 0.30 * smooth(0, 1, s(p))) * (1 - stands) + flat * stands, 0, 0];
      };
      return grounded({
        root: [0.014 * s(w), 0.016 * c(2 * w) - 0.022, 0], hips: [0.04, -0.13 * s(w), 0.045 * c(w)], spine: [0.03, 0.09 * s(w - 0.15), -0.03 * c(w - 0.2)], chest: [0.02, 0.16 * s(w - 0.3), -0.02 * c(w - 0.4)], neck: [0, -0.05 * s(w - 0.3), 0], head: [-0.04 + 0.025 * c(2 * w - 0.6), -0.06 * s(w - 0.4), 0],
        hipL: leg(w), hipR: leg(w + Math.PI), kneeL: knee(w), kneeR: knee(w + Math.PI), ankleL: ankle(w), ankleR: ankle(w + Math.PI),
        shoulderL: [0.05 + 0.46 * s(w - 0.15), 0, -0.24], shoulderR: [0.05 - 0.46 * s(w - 0.15), 0, 0.24], elbowL: [-0.42 + 0.22 * s(w - 0.5), 0, 0.08], elbowR: [-0.42 - 0.22 * s(w - 0.5), 0, -0.08], handL: [0, 0, -0.25], handR: [0, 0, 0.25],
      });
    },
    /** A sprint: long flight, high knees, arms that drive. */
    run: (t) => {
      const w = t * 9.2, swing = (p) => s(p) + 0.12 * s(2 * p + 0.6), leg = (p) => [-0.42 - 0.92 * swing(p), 0, 0], knee = (p) => [0.30 + 1.55 * Math.max(0, c(p + 0.25)) ** 1.25, 0, 0], ankle = (p) => [0.12 - 0.42 * s(p + 0.5), 0, 0];
      const arm = (p) => 0.10 + 0.86 * s(p), bend = (p) => -1.45 + 0.34 * s(p - 0.4);
      return grounded({
        root: [0.008 * s(w), 0.045 * c(2 * w + 0.7) - 0.03, 0], turn: [0.20, 0, 0], hips: [0.06, -0.20 * s(w), 0.05 * c(w)], spine: [0.05, 0.14 * s(w - 0.1), -0.03 * c(w)], chest: [0.03 + 0.03 * c(2 * w), 0.26 * s(w - 0.2), -0.02 * c(w)], neck: [-0.12, -0.10 * s(w - 0.2), 0], head: [-0.16 + 0.03 * c(2 * w - 0.6), -0.12 * s(w - 0.25), 0],
        hipL: leg(w), hipR: leg(w + Math.PI), kneeL: knee(w), kneeR: knee(w + Math.PI), ankleL: ankle(w), ankleR: ankle(w + Math.PI),
        shoulderL: [arm(w - 0.1), 0.05, -0.30], shoulderR: [arm(w - 0.1 + Math.PI), -0.05, 0.30], elbowL: [bend(w), 0, -0.22], elbowR: [bend(w + Math.PI), 0, 0.22], handL: [0, 0, -0.75], handR: [0, 0, 0.75],
      }, true);
    },
    dance: (t) => {
      const w = t * 2.6;
      return {
        root: [0.10 * s(w * 0.5), -0.03 + 0.035 * s(w * 2), 0.03 * c(w * 0.5)], turn: [0, 0.45 * s(w * 0.25), 0], hips: [0.06 * s(w), 0.25 * s(w * 0.5 + 0.4), 0.16 * s(w * 0.5)], spine: [0.06 * s(w - 0.3), -0.2 * s(w * 0.5), -0.18 * s(w * 0.5 - 0.3)], chest: [0.05 * s(w - 0.6), -0.15 * s(w * 0.5 - 0.4), -0.14 * s(w * 0.5 - 0.7)],
        neck: [0, 0.1 * s(w * 0.5 - 1), 0.1 * s(w * 0.5 - 1)], head: [0.08 * s(w - 1), 0.25 * s(w * 0.5 - 1.2), 0.12 * s(w * 0.5 - 1.2)],
        shoulderL: [-0.35 + 0.35 * s(w * 0.5 - 0.6), 0, 1.35 + 0.65 * s(w * 0.5 - 0.5)], elbowL: [-0.5 + 0.3 * s(w - 1.2), 0, 0.55 + 0.5 * s(w * 0.5 - 1.2)], wristL: [0, 0, 0.4 * s(w * 0.5 - 1.8)],
        shoulderR: [-0.35 - 0.35 * s(w * 0.5 - 0.6), 0, -1.35 + 0.65 * s(w * 0.5 - 0.5)], elbowR: [-0.5 - 0.3 * s(w - 1.2), 0, -0.55 + 0.5 * s(w * 0.5 - 1.2)], wristR: [0, 0, 0.4 * s(w * 0.5 - 1.8)],
        hipL: [-0.28 - 0.22 * s(w * 0.5), 0, 0.10 - 0.12 * s(w * 0.5)], kneeL: [0.42 + 0.32 * s(w * 0.5), 0, 0], ankleL: [-0.14, 0, 0], hipR: [-0.28 + 0.22 * s(w * 0.5), 0, -0.10 - 0.12 * s(w * 0.5)], kneeR: [0.42 - 0.32 * s(w * 0.5), 0, 0], ankleR: [-0.14, 0, 0],
      };
    },
  },
  quadruped: {
    stand: (t) => ({ head: [0.05 * s(t * 0.9), 0.2 * s(t * 0.5), 0], neck: [0.04 * s(t * 0.9 + 0.4), 0.08 * s(t * 0.5 + 0.4), 0], tail: [0.1, 0.35 * s(t * 1.6), 0], tail2: [0, 0.4 * s(t * 1.6 - 0.8), 0], spine: [0.012 * s(t * 1.5), 0, 0] }),
    walk: (t) => {
      const w = t * 4.6, f = (p) => [-0.42 * s(p), 0, 0], k = (p, d) => [d * (0.12 + 0.7 * Math.max(0, c(p - 0.3))), 0, 0];
      return {
        root: [0, 0.018 * s(2 * w), 0], spine: [0.03 * s(2 * w), 0.05 * s(w), 0], chest: [0, -0.05 * s(w), 0], neck: [0.06 * s(2 * w - 0.6), 0, 0], head: [-0.05 * s(2 * w - 1), 0, 0], tail: [0.2, 0.25 * s(w), 0], tail2: [0, 0.35 * s(w - 0.8), 0],
        hipL: f(w), kneeL: k(w, 1), hockL: k(w - 0.3, -0.8), hipR: f(w + Math.PI), kneeR: k(w + Math.PI, 1), hockR: k(w + Math.PI - 0.3, -0.8),
        shoulderL: f(w + 1.4), elbowL: k(w + 1.4, -0.9), wristL: k(w + 1.1, 1), shoulderR: f(w + 1.4 + Math.PI), elbowR: k(w + 1.4 + Math.PI, -0.9), wristR: k(w + 1.1 + Math.PI, 1),
      };
    },
  },
  horse: { gallop: horse.gallop(), canter: horse.gallop({ pace: 0.62, wind: 0.6 }), stand: horse.rest },
  serpent: {
    swim: (t) => Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`s${i}`, [0, (0.10 + 0.018 * i) * c(t * 2.4 - i * 0.55), 0.05 * s(t * 1.3 - i * 0.4)]])),
  },
};
MOTIONS.serpent.stand = MOTIONS.serpent.swim;
MOTIONS.human.stand = MOTIONS.human.idle;
MOTIONS.human.pose = MOTIONS.human.hero;
