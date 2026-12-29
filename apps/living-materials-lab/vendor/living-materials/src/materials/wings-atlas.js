// The wing atlas: for every wing, petal and leaf four exact distance pictures, computed once on the GPU.
//   r  distance to the nearest vein       g  distance to the rim
//   b  place between two veins, 0 on a vein, 1 half way      a  0 at the root .. 1 at the rim
// Patterns are drawn from these in the fragment shader, so borders, spots and bands follow the anatomy at any size.
import { curve, LAYERS } from './wings-shapes.js';

const SIZE = 512, MIPS = 9;
export const VEIN_RANGE = 0.16, RIM_RANGE = 0.5;

const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

/** Polylines [{ points, wide }] for the veins of one layer. */
function veins({ veins: style, outline }) {
  const at = (f) => outline[Math.min(outline.length - 1, Math.max(0, Math.round(f * (outline.length - 1))))], out = [], add = (points, wide = 1) => out.push({ points: curve(points, 6), wide });
  if (style === 'fore' || style === 'hind') {
    // the closed cell near the body, and veins fanning from it to the rim
    const fore = style === 'fore', root = [0.02, fore ? 0.09 : 0.03], n = fore ? 7 : 7, from = fore ? 0.3 : 0.2, to = fore ? 0.8 : 0.84, start = [];
    for (let i = 0; i < n; i++) {
      const end = at(from + ((to - from) * i) / (n - 1)), reach = 0.47 + 0.1 * Math.sin((Math.PI * i) / (n - 1)), s = mix(root, end, reach), side = i / (n - 1) - 0.5;
      start.push(s);
      const m = mix(s, end, 0.5);
      add([s, [m[0] + 0.03 * side, m[1] - 0.035 * side], end], 1);
    }
    add([root, mix(root, start[0], 0.55), start[0]], 1.6);
    add([root, mix(root, start[n - 1], 0.5), start[n - 1]], 1.4);
    add(start, 1.1);
    add([root, mix(root, at(fore ? 0.16 : 0.09), 0.6), at(fore ? 0.2 : 0.12)], 1.5);
    add([root, mix(root, at(fore ? 0.93 : 0.95), 0.5), at(fore ? 0.9 : 0.92)], 1.1);
  } else if (style === 'fan' || style === 'ginkgo') {
    const n = style === 'fan' ? 7 : 13, root = [0, style === 'fan' ? -0.32 : -0.2], f0 = style === 'fan' ? 0.22 : 0.24;
    add([[0, root[1] - 0.2], root, style === 'fan' ? mix(root, outline.at(-1), 0.5) : root, outline.at(-1)], 1.2);
    for (let i = 0; i < n; i++) {
      const end = at(f0 + ((0.98 - f0) * i) / n), m = mix(root, end, 0.55);
      add([[0, root[1] + 0.02 * i], [m[0] * 0.82, m[1] + 0.02], end], 0.8);
    }
  } else if (style === 'palm') {
    const base = [0, -0.12];
    add([[0, -0.45], base, [0, 0.4], [0, 1.22]], 1.7);
    for (const [k, i] of [[1, 2], [1.3, 4], [1.2, 6], [0.8, 8], [0.7, 10]]) {
      const tip = outline[i * 8], s = i > 6 ? [0, i > 8 ? 0.42 : 0.18] : base;
      add([s, mix(s, tip, 0.5), tip], k);
    }
  } else {
    const top = outline.at(-1)[1];
    add([[0, outline[0][1]], [0, 0.3], [0, top]], 1.8);
    for (let i = 0; i < 8; i++) {
      const y = -0.12 + (top * 0.92) * (i / 8), end = outline.reduce((b, p) => (Math.abs(p[1] - (y + 0.2 + 0.12 * p[0])) < Math.abs(b[1] - (y + 0.2 + 0.12 * b[0])) && p[1] > -0.12 ? p : b), outline.at(-2));
      add([[0, y], [end[0] * 0.5, y + (end[1] - y) * 0.36], end], 0.8);
    }
  }
  return out;
}

const CODE = /* wgsl */`
struct Line { a: vec2f, b: vec2f, id: f32, wide: f32, pad: vec2f } // id < 0: the rim
struct Layer { lo: vec2f, size: vec2f, first: f32, count: f32, root: vec2f }
@group(0) @binding(0) var<storage, read> lines: array<Line>;
@group(0) @binding(1) var<storage, read> layers: array<Layer>;
@group(0) @binding(2) var out: texture_storage_2d_array<rgba8unorm, write>;
fn toLine(p: vec2f, l: Line) -> f32 { let d = l.b - l.a; return length(p - l.a - d * clamp(dot(p - l.a, d) / max(dot(d, d), 1e-9), 0.0, 1.0)); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(out)); if (f32(id.x) >= size.x || id.z >= arrayLength(&layers)) { return; }
  let L = layers[id.z]; let p = L.lo + (vec2f(id.xy) + 0.5) / size * L.size; var rim = 9.0; var vein = 9.0; var near = 9.0; var second = 9.0; var best = -1.0;
  for (var i = u32(L.first); i < u32(L.first + L.count); i++) {
    let l = lines[i]; let d = toLine(p, l); if (l.id < 0.0) { rim = min(rim, d * l.wide); continue; }
    let root = distance(p, L.root); vein = min(vein, d / (l.wide * mix(1.5, 0.75, clamp(root, 0.0, 1.0))));
    if (l.id == best) { near = min(near, d); } else if (d < near) { second = near; near = d; best = l.id; } else { second = min(second, d); }
  }
  let r = distance(p, L.root); let across = clamp(2.0 * near / max(near + second, 1e-5), 0.0, 1.0);
  textureStore(out, id.xy, id.z, vec4f(clamp(vein / ${VEIN_RANGE.toFixed(3)}, 0.0, 1.0), clamp(rim / ${RIM_RANGE.toFixed(3)}, 0.0, 1.0), across, clamp(r / max(r + rim, 1e-5), 0.0, 1.0)));
}
`;
const SHRINK = /* wgsl */`
@group(0) @binding(0) var from_: texture_2d_array<f32>;
@group(0) @binding(1) var out: texture_storage_2d_array<rgba8unorm, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let q = vec2i(id.xy) * 2; let k = i32(id.z); textureStore(out, id.xy, id.z, 0.25 * (textureLoad(from_, q, k, 0) + textureLoad(from_, q + vec2i(1, 0), k, 0) + textureLoad(from_, q + vec2i(0, 1), k, 0) + textureLoad(from_, q + vec2i(1, 1), k, 0)));
}
`;

export async function atlas({ device, gpu }) {
  const lines = [], table = [];
  for (const layer of LAYERS) {
    const first = lines.length / 8, O = layer.outline, wing = !layer.mirror;
    for (let i = 0; i < O.length - 1; i++) {
      const f = i / (O.length - 1); // the dark border of a wing is narrow in front and missing at the body
      const near = wing ? (f < 0.28 ? 3.4 - 6 * f : f > 0.84 ? 1 + (f - 0.84) * 40 : 1) : 1;
      lines.push(...O[i], ...O[i + 1], -1, near, 0, 0);
    }
    veins(layer).forEach(({ points, wide }, id) => {
      for (let i = 0; i < points.length - 1; i++) lines.push(...points[i], ...points[i + 1], id, wide, 0, 0);
    });
    const root = wing ? [0.02, layer.veins === 'fore' ? 0.09 : 0.03] : [0, -0.34];
    table.push(...layer.lo, ...layer.size, first, lines.length / 8 - first, ...root);
  }
  const n = LAYERS.length, texture = gpu.texture('rgba8unorm', [SIZE, SIZE, n], { usage: 'bind store', mips: MIPS, label: 'wing atlas' });
  const view = (mip) => texture.createView({ dimension: '2d-array', baseMipLevel: mip, mipLevelCount: 1 });
  const a = gpu.buffer(new Float32Array(lines), 'storage', 'wing lines'), b = gpu.buffer(new Float32Array(table), 'storage', 'wing layers');
  const [draw, shrink] = await Promise.all([gpu.compute(CODE, 'wing atlas'), gpu.compute(SHRINK, 'wing atlas mips')]);
  const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass();
  pass.setPipeline(draw);
  pass.setBindGroup(0, gpu.bind(draw, [a, b, view(0)]));
  pass.dispatchWorkgroups(SIZE / 8, SIZE / 8, n);
  pass.setPipeline(shrink);
  for (let m = 1; m < MIPS; m++) {
    pass.setBindGroup(0, gpu.bind(shrink, [view(m - 1), view(m)]));
    pass.dispatchWorkgroups(Math.ceil((SIZE >> m) / 8), Math.ceil((SIZE >> m) / 8), n);
  }
  pass.end();
  device.queue.submit([encoder.finish()]);
  await device.queue.onSubmittedWorkDone();
  gpu.free(a, b);
  return [
    { name: 'wing_maps', kind: 'texture_2d_array', type: 'f32', resource: texture.createView({ dimension: '2d-array' }) },
    { name: 'wing_sampler', kind: 'sampler', resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 }) },
  ];
}

/** Where each layer lies in its own space, as WGSL constants. */
export const LAYER_BOXES = `const WING_BOX = array<vec4f, ${LAYERS.length}>(${LAYERS.map((l) => `vec4f(${[...l.lo, ...l.size].map((x) => x.toFixed(5)).join(', ')})`).join(', ')});\n`;
