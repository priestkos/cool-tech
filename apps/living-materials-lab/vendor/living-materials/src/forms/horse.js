// A horse, as a skeleton with flesh: forms.body('horse'). It faces +X and stands on y = -0.80. Its gallop and its rest are poses for the same skeleton.
// Heights are written from the ground up (withers at 1.17); LIFT moves the middle of the body to the origin.
export const LIFT = 0.80;

const at = (x, y, z = 0) => [x, y - LIFT, z];
const D = Math.PI / 180;

// ---- the mane: locks along the crest, each on two joints of its own so that they can stream
const LOCKS = [
  // base x, y | on joint | length | lean (degrees above straight back)
  // they fan out, so that no two of them grow together and tear the skin when they stream apart
  [0.758, 1.560, 'head', 0.22, 47], [0.712, 1.532, 'neck2', 0.30, 34], [0.664, 1.494, 'neck2', 0.35, 25], [0.616, 1.444, 'neck2', 0.37, 19], [0.568, 1.388, 'neck2', 0.37, 15], [0.518, 1.328, 'neck', 0.36, 12], [0.466, 1.272, 'neck', 0.32, 12], [0.416, 1.228, 'neck', 0.22, 22],
];
const mane = LOCKS.map(([x, y, on, l, lean], i) => {
  const c = Math.cos(lean * D), s = Math.sin(lean * D), side = (i % 2 ? 1 : -1) * 0.016;
  return { on, a: at(x, y, side * 0.3), b: at(x - c * l * 0.40, y + s * l * 0.40 + 0.022, side), c: at(x - c * l * 0.74, y + s * l * 0.62 + 0.016, side * 1.6), d: at(x - c * l * 1.06, y + s * l * 0.66 - 0.012, side * 2.2) };
});

// ---- the tail: a plume of locks on one chain; the outer locks leave it on the way
const TAIL = [[-0.575, 1.035], [-0.680, 1.085], [-0.830, 1.075], [-1.000, 1.010], [-1.180, 0.945], [-1.390, 0.925]].map(([x, y]) => at(x, y));
const LOW = [[-0.76, 1.050], [-0.910, 0.955], [-1.060, 0.860], [-1.230, 0.800]].map(([x, y]) => at(x, y, 0.020));
const HIGH = [[-0.80, 1.105], [-0.960, 1.095], [-1.120, 1.060], [-1.310, 1.055]].map(([x, y]) => at(x, y, -0.020));

const legs = ['L', 'R'].map((side) => {
  const k = side === 'L' ? 1 : -1, p = (x, y, z) => at(x, y, z * k), j = (n) => n + side;
  return {
    joints: [
      [j('scapula'), 'chest', ...p(0.28, 1.06, 0.085)], [j('shoulder'), j('scapula'), ...p(0.485, 0.865, 0.115)], [j('elbow'), j('shoulder'), ...p(0.345, 0.715, 0.125)], [j('knee'), j('elbow'), ...p(0.366, 0.418, 0.118)], [j('foreFetlock'), j('knee'), ...p(0.360, 0.158, 0.116)], [j('foreHoof'), j('foreFetlock'), ...p(0.402, 0.078, 0.116)],
      [j('hip'), 'hips', ...p(-0.395, 0.955, 0.095)], [j('stifle'), j('hip'), ...p(-0.245, 0.690, 0.135)], [j('hock'), j('stifle'), ...p(-0.520, 0.432, 0.120)], [j('hindFetlock'), j('hock'), ...p(-0.482, 0.160, 0.118)], [j('hindHoof'), j('hindFetlock'), ...p(-0.436, 0.078, 0.118)],
      [j('ear'), 'head', ...p(0.752, 1.548, 0.040)],
    ],
    flesh: [
      // shoulder, arm, forearm, cannon, pastern, hoof
      [j('scapula'), p(0.262, 1.075, 0.070), p(0.462, 0.890, 0.095), 0.098, 0.092, 0.62], [j('scapula'), p(0.225, 0.985, 0.090), p(0.320, 0.800, 0.115), 0.088, 0.070, 0.60, { blend: 0.016 }],
      [j('shoulder'), p(0.482, 0.868, 0.100), p(0.360, 0.735, 0.118), 0.082, 0.074, 0.74], [j('elbow'), p(0.338, 0.728, 0.122), p(0.364, 0.440, 0.118), 0.066, 0.034, 0.86], [j('elbow'), p(0.372, 0.690, 0.126), p(0.378, 0.560, 0.122), 0.044, 0.030, 0.9, { blend: 0.012 }], [j('elbow'), p(0.312, 0.690, 0.126), p(0.342, 0.560, 0.120), 0.038, 0.026, 0.9, { blend: 0.012 }],
      [j('knee'), p(0.370, 0.446, 0.118), p(0.366, 0.392, 0.117), 0.0415, 0.0350, 0.92, { blend: 0.010 }], [j('knee'), p(0.367, 0.400, 0.117), p(0.362, 0.170, 0.116), 0.0275, 0.0250, 0.86, { blend: 0.010 }], [j('knee'), p(0.342, 0.385, 0.117), p(0.340, 0.180, 0.116), 0.0125, 0.0150, 1, { blend: 0.006 }],
      [j('foreFetlock'), p(0.358, 0.166, 0.116), p(0.352, 0.150, 0.116), 0.0340, 0.0330, 0.95, { blend: 0.010 }], [j('foreFetlock'), p(0.360, 0.150, 0.116), p(0.400, 0.082, 0.116), 0.0275, 0.0310, 1, { blend: 0.010 }], [j('foreHoof'), p(0.398, 0.078, 0.116), p(0.420, 0.018, 0.116), 0.0400, 0.0580, 0.92, { blend: 0.004 }],
      // haunch, gaskin, hock, cannon, pastern, hoof
      [j('hip'), p(-0.405, 0.960, 0.070), p(-0.270, 0.745, 0.110), 0.158, 0.098, 0.74], [j('hip'), p(-0.505, 0.930, 0.062), p(-0.430, 0.665, 0.104), 0.102, 0.062, 0.86, { blend: 0.018 }],
      [j('stifle'), p(-0.246, 0.694, 0.128), p(-0.492, 0.462, 0.120), 0.080, 0.034, 0.82], [j('stifle'), p(-0.330, 0.690, 0.126), p(-0.452, 0.540, 0.122), 0.062, 0.034, 0.80, { blend: 0.014 }], [j('stifle'), p(-0.440, 0.590, 0.120), p(-0.552, 0.470, 0.120), 0.022, 0.017, 1, { blend: 0.010 }],
      [j('hock'), p(-0.524, 0.462, 0.120), p(-0.510, 0.398, 0.119), 0.0430, 0.0370, 0.80, { blend: 0.010 }], [j('hock'), p(-0.508, 0.402, 0.119), p(-0.484, 0.172, 0.118), 0.0300, 0.0265, 0.86, { blend: 0.010 }], [j('hock'), p(-0.533, 0.400, 0.119), p(-0.506, 0.184, 0.118), 0.0130, 0.0150, 1, { blend: 0.006 }],
      [j('hindFetlock'), p(-0.482, 0.168, 0.118), p(-0.489, 0.152, 0.118), 0.0350, 0.0335, 0.95, { blend: 0.010 }], [j('hindFetlock'), p(-0.482, 0.150, 0.118), p(-0.438, 0.082, 0.118), 0.0285, 0.0315, 1, { blend: 0.010 }], [j('hindHoof'), p(-0.440, 0.078, 0.118), p(-0.418, 0.018, 0.118), 0.0400, 0.0580, 0.92, { blend: 0.004 }],
      // ear, brow, eye, nostril, cheek
      [j('ear'), p(0.750, 1.535, 0.036), p(0.762, 1.590, 0.044), 0.0230, 0.0215, 0.62, { blend: 0.008 }], [j('ear'), p(0.762, 1.590, 0.044), p(0.770, 1.650, 0.040), 0.0215, 0.0040, 0.62, { blend: 0.004 }],
      ['head', p(0.850, 1.462, 0.044), p(0.902, 1.412, 0.046), 0.0200, 0.0150, 1, { blend: 0.010 }], ['head', p(0.812, 1.380, 0.030), p(0.846, 1.345, 0.030), 0.0720, 0.0600, 0.50, { blend: 0.010 }],
      ['head', p(0.884, 1.408, 0.070), p(0.892, 1.402, 0.070), 0.0205, 0.0205, 0.7, { carve: true, blend: 0.004 }], ['head', p(0.887, 1.405, 0.0500), p(0.891, 1.401, 0.0500), 0.0170, 0.0170, 0.9, { blend: 0.001 }],
      ['head', p(1.062, 1.236, 0.046), p(1.048, 1.226, 0.046), 0.0120, 0.0090, 1, { carve: true, blend: 0.004 }],
    ],
  };
});

const joints = [
    ['hips', null, ...at(-0.32, 0.98)], ['spine', 'hips', ...at(-0.07, 0.99)], ['chest', 'spine', ...at(0.20, 0.98)], ['neck', 'chest', ...at(0.40, 1.07)], ['neck2', 'neck', ...at(0.575, 1.275)], ['head', 'neck2', ...at(0.750, 1.490)],
    ...TAIL.slice(0, 5).map((p, i) => [`tail${i}`, i ? `tail${i - 1}` : 'hips', ...p]), ...LOW.slice(0, 3).map((p, i) => [`low${i}`, i ? `low${i - 1}` : 'tail1', ...p]), ...HIGH.slice(0, 3).map((p, i) => [`high${i}`, i ? `high${i - 1}` : 'tail2', ...p]),
    ...mane.flatMap((m, i) => [[`lock${i}`, m.on, ...m.a], [`tip${i}`, `lock${i}`, ...m.b]]), ['forelock', 'head', ...at(0.790, 1.548)],
    ...legs.flatMap((l) => l.joints),
];

const flesh = [
    // trunk
    ['hips', at(-0.36, 0.985), at(-0.12, 0.955), 0.172, 0.178, 0.90], ['hips', at(-0.36, 1.010), at(-0.515, 0.955), 0.156, 0.108, 0.95], ['spine', at(-0.12, 0.950), at(0.12, 0.915), 0.176, 0.208, 0.84], ['chest', at(0.10, 0.910), at(0.33, 0.905), 0.212, 0.200, 0.78], ['chest', at(0.32, 0.930), at(0.490, 0.925), 0.178, 0.120, 0.80],
    ['chest', at(0.10, 1.085), at(0.300, 1.120), 0.060, 0.052, 0.72], ['chest', at(0.505, 0.900, 0.045), at(0.46, 0.80, 0.05), 0.064, 0.050, 0.9, { blend: 0.014 }], ['chest', at(0.505, 0.900, -0.045), at(0.46, 0.80, -0.05), 0.064, 0.050, 0.9, { blend: 0.014 }],
    // neck: a deep blade with a crest and the long muscle under it
    ['neck', at(0.360, 1.000), at(0.560, 1.232), 0.158, 0.106, 0.58], ['neck2', at(0.560, 1.232), at(0.722, 1.440), 0.107, 0.082, 0.62], ['neck', at(0.330, 1.140), at(0.520, 1.322), 0.048, 0.034, 0.62], ['neck2', at(0.520, 1.322), at(0.712, 1.515), 0.034, 0.030, 0.70], ['neck', at(0.485, 0.985), at(0.625, 1.225), 0.056, 0.040, 0.92, { blend: 0.014 }], ['neck2', at(0.625, 1.225), at(0.745, 1.385), 0.040, 0.036, 0.92, { blend: 0.014 }],
    // head
    ['head', at(0.752, 1.478), at(0.850, 1.408), 0.074, 0.074, 0.70], ['head', at(0.850, 1.420), at(1.018, 1.256), 0.064, 0.0400, 0.70], ['head', at(1.010, 1.252), at(1.046, 1.216), 0.0445, 0.0420, 0.88, { blend: 0.012 }], ['head', at(0.850, 1.335), at(0.985, 1.212), 0.036, 0.0240, 0.72, { blend: 0.012 }], ['head', at(0.985, 1.206), at(1.010, 1.186), 0.0250, 0.0220, 0.9, { blend: 0.008 }], ['head', at(0.86, 1.462), at(1.02, 1.292), 0.018, 0.015, 1.3],
    ['forelock', at(0.785, 1.552), at(0.830, 1.530), 0.024, 0.022, 0.8, { blend: 0.006 }], ['forelock', at(0.830, 1.530), at(0.868, 1.468), 0.022, 0.005, 0.8, { blend: 0.004 }],
    // mane and tail
    ...mane.flatMap((m, i) => [[`lock${i}`, m.a, m.b, 0.046, 0.045, 0.46, { blend: 0.012 }], [`tip${i}`, m.b, m.c, 0.045, 0.030, 0.46, { blend: 0.005 }], [`tip${i}`, m.c, m.d, 0.030, 0.003, 0.46, { blend: 0.005 }]]),
    ['tail0', TAIL[0], TAIL[1], 0.038, 0.050, 0.9, { blend: 0.014 }], ['tail1', TAIL[1], TAIL[2], 0.050, 0.078, 0.70, { blend: 0.014 }], ['tail2', TAIL[2], TAIL[3], 0.078, 0.076, 0.60, { blend: 0.010 }], ['tail3', TAIL[3], TAIL[4], 0.076, 0.050, 0.56, { blend: 0.006 }], ['tail4', TAIL[4], TAIL[5], 0.050, 0.004, 0.56, { blend: 0.006 }],
    ['low0', LOW[0], LOW[1], 0.050, 0.060, 0.60, { blend: 0.010 }], ['low1', LOW[1], LOW[2], 0.060, 0.044, 0.56, { blend: 0.006 }], ['low2', LOW[2], LOW[3], 0.044, 0.004, 0.56, { blend: 0.006 }],
    ['high0', HIGH[0], HIGH[1], 0.044, 0.050, 0.60, { blend: 0.010 }], ['high1', HIGH[1], HIGH[2], 0.050, 0.036, 0.56, { blend: 0.006 }], ['high2', HIGH[2], HIGH[3], 0.036, 0.004, 0.56, { blend: 0.006 }],
    ...legs.flatMap((l) => l.flesh),
];

export const skeleton = { joints, flesh, blend: 0.026, floor: -LIFT };

// ---- the gallop

/** Turns of each part of a leg away from its standing pose, in degrees about Z (forward is positive), measured in the world: strike, stance, push, fold, reach. */
const FORE = [
  // phase, scapula, arm, forearm, cannon, pastern
  [0.00, 9, 22, 38, 38, 30], [0.07, 4, 10, 17, 18, 42], [0.14, 0, 0, 0, -2, 44], [0.22, -5, -12, -24, -27, 8], [0.30, -9, -20, -40, -52, -66], [0.40, -7, -14, -32, -100, -150], [0.54, 1, 6, 12, -112, -178], [0.68, 8, 24, 52, -58, -120], [0.80, 13, 38, 78, 32, -18], [0.91, 14, 36, 64, 62, 40],
];
const HIND = [
  // phase, thigh, gaskin, cannon, pastern
  [0.00, 30, 38, 36, 24], [0.08, 17, 20, 18, 42], [0.16, 0, 2, 0, 44], [0.25, -20, -18, -26, 6], [0.33, -37, -44, -55, -64], [0.43, -30, -60, -78, -130], [0.56, 4, -52, -46, -112], [0.70, 34, -12, -8, -66], [0.82, 48, 22, 14, -22], [0.92, 43, 40, 38, 14],
];
/** When each foot comes down, as a share of the stride: right hind, left hind and right fore together, left fore, then flight. */
const FALL = { hindR: 0.00, hindL: 0.13, foreR: 0.34, foreL: 0.49 };

/** A smooth closed curve through the keys (Catmull-Rom over uneven phases). */
function follow(keys, p, column) {
  const n = keys.length, x = p - Math.floor(p);
  let i = n - 1;
  while (i > 0 && keys[i][0] > x) i--;
  const K = (k) => { const w = ((k % n) + n) % n; return [keys[w][0] + Math.floor(k / n), keys[w][column]]; };
  const [t0, a] = K(i - 1), [t1, b] = K(i), [t2, c] = K(i + 1), [t3, d] = K(i + 2), h = t2 - t1, u = (x - t1) / h, m1 = ((c - a) / (t2 - t0)) * h, m2 = ((d - b) / (t3 - t1)) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c + (u3 - u2) * m2;
}

const J = Object.fromEntries(joints.map(([name, parent, x, y, z]) => [name, { parent, at: [x, y, z] }]));
/** Height of a point carried by a joint, from the turns about Z alone. */
function place(pose, name, p) {
  let q = p;
  for (let n = name; n; n = J[n].parent) {
    const a = (pose[n]?.[2] || 0) + (J[n].parent ? 0 : pose.turn[2]), o = J[n].at, x = q[0] - o[0], y = q[1] - o[1];
    q = [o[0] + x * Math.cos(a) - y * Math.sin(a), o[1] + x * Math.sin(a) + y * Math.cos(a)];
  }
  return q;
}
const SOLES = ['L', 'R'].flatMap((s) => [[`foreHoof${s}`, 0.36], [`foreHoof${s}`, 0.47], [`hindHoof${s}`, -0.475], [`hindHoof${s}`, -0.365]].map(([n, x]) => [n, [x, -LIFT]]));

/**
 * The stride as a pose. Time in seconds; pace is strides per second.
 * Everything soft trails what carries it: neck after chest, mane after neck, the tail as a wave that runs to its tip.
 */
export function gallop({ pace = 0.95, wind = 1 } = {}) {
  return (seconds) => {
    const w = seconds * pace, s = (k, lag = 0) => Math.sin(Math.PI * 2 * (w * k - lag)), pose = {};
    const pitch = 0.075 * s(1, 0.02), arch = 0.085 * s(1, 0.60);
    pose.turn = [0.020 * s(1, 0.3), 0.030 * s(1, 0.1), pitch];
    pose.root = [0.028 * s(1, 0.15), 0.050 * s(1, 0.52) + 0.012 * s(2, 0.1), 0];
    pose.hips = [0, 0, 0];
    pose.spine = [0, 0, arch * 0.8];
    pose.chest = [0, 0, arch * 0.7];
    // the head is thrown forward as the front feet land and comes back in flight
    const nod = 0.115 * s(1, 0.40);
    pose.neck = [0, 0.02 * s(1, 0.2), -0.34 + nod - pitch * 0.5 - arch * 0.5];
    pose.neck2 = [0, 0.02 * s(1, 0.25), -0.10 + 0.5 * nod];
    pose.head = [0.02 * s(1, 0.3), 0.02 * s(1, 0.3), 0.40 - 1.1 * nod - pitch * 0.4 + 0.02 * s(2, 0.2)];
    pose.forelock = [0, 0, 2.75 + 0.22 * s(1, 0.55) + 0.1 * s(3, 0.2)]; // blown back between the ears
    for (const side of ['L', 'R']) {
      const p = w - FALL['fore' + side], q = w - FALL['hind' + side], trunk = pitch + arch * 1.5;
      let up = trunk;
      ['scapula', 'shoulder', 'elbow', 'knee', 'foreFetlock'].forEach((n, i) => {
        const a = follow(FORE, p, i + 1) * D + (i ? 0 : trunk);
        pose[n + side] = [0, 0, a - up];
        up = a;
      });
      up = pitch;
      ['hip', 'stifle', 'hock', 'hindFetlock'].forEach((n, i) => {
        const a = follow(HIND, q, i + 1) * D;
        pose[n + side] = [0, 0, a - up];
        up = a;
      });
      const flick = Math.max(0, Math.sin(seconds * 0.9 + (side === 'L' ? 0 : 1.9))) ** 24;
      pose['ear' + side] = [0, (side === 'L' ? 1 : -1) * 0.5 * flick, 0.42 + 0.10 * s(1, 0.6) - 0.35 * flick];
    }
    const lift = -0.75 * nod;
    mane.forEach((_, i) => {
      const wave = wind * (i ? 1 : 0.6); // the lock behind the ears is short and stiff
      pose[`lock${i}`] = [0.10 * wave * s(1, 0.3 + i * 0.09), 0.16 * wave * s(1, 0.1 + i * 0.13), lift + wave * (0.20 * s(1, 0.62 + i * 0.075) + 0.07 * s(3, i * 0.21)) + 0.18];
      pose[`tip${i}`] = [0, 0.20 * wave * s(1, 0.3 + i * 0.13), wave * (0.30 * s(1, 0.78 + i * 0.075) + 0.12 * s(3, 0.15 + i * 0.21))];
    });
    for (let i = 0; i < 5; i++) pose[`tail${i}`] = [0, wind * (0.05 + 0.03 * i) * s(1, 0.2 + i * 0.12), (i ? 0 : -0.8 * pitch) + wind * ((0.10 + 0.045 * i) * s(1, 0.35 + i * 0.13) + 0.02 * i * s(2, i * 0.15))];
    for (let i = 0; i < 3; i++) {
      pose[`low${i}`] = [0, 0.10 * wind * s(1, 0.5 + i * 0.13), wind * (0.13 + 0.06 * i) * s(1, 0.62 + i * 0.13) + 0.05];
      pose[`high${i}`] = [0, -0.10 * wind * s(1, 0.4 + i * 0.13), wind * (0.12 + 0.06 * i) * s(1, 0.80 + i * 0.13)];
    }
    // no foot goes through the ground; the body rides up over the leg that carries it
    const low = Math.min(...SOLES.map(([n, p]) => place(pose, n, p)[1])) + pose.root[1], deep = -LIFT - low, soft = 0.02;
    pose.root[1] += deep > soft ? deep : deep < -soft ? 0 : (deep + soft) ** 2 / (4 * soft);
    return pose;
  };
}

/** The ground under the hooves in the form's own units. */
export const GROUND = -LIFT;

/** Standing at ease: weight goes from side to side, the neck looks about, the tail swings. */
export function rest(seconds) {
  const s = (k, lag = 0) => Math.sin(seconds * k - lag), pose = { turn: [0.012 * s(0.7), 0, 0], root: [0, 0.004 * s(1.5), 0], spine: [0, 0, 0.008 * s(1.5)] };
  pose.neck = [0.03 * s(0.45), 0.10 * s(0.45), -0.03 + 0.04 * s(0.62)];
  pose.neck2 = [0, 0.10 * s(0.45, 0.3), 0.03 * s(0.62, 0.3)];
  pose.head = [0, 0.14 * s(0.45, 0.6), 0.05 * s(0.62, 0.7)];
  mane.forEach((_, i) => {
    pose[`lock${i}`] = [0.05 * s(1.3, i * 0.4), 0.06 * s(1.1, i * 0.4), 0.55 + 0.05 * s(1.3, i * 0.35)];
    pose[`tip${i}`] = [0, 0.08 * s(1.1, 0.5 + i * 0.4), 0.5 + 0.08 * s(1.3, 0.6 + i * 0.35)];
  });
  for (let i = 0; i < 5; i++) pose[`tail${i}`] = [0, 0.09 * s(1.2, i * 0.5), (i ? 0.16 : 0.75) + 0.03 * s(0.9, i * 0.5)];
  for (const [n, k] of [['low', 1], ['high', -1]]) for (let i = 0; i < 3; i++) pose[`${n}${i}`] = [0, 0.07 * k * s(1.2, 0.8 + i * 0.5), 0.10];
  return pose;
}
