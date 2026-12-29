// WGSL shared by every shader: numbers, noise, rotations, colour. Everything public starts with lm_.

export const COMMON = /* wgsl */`
const PI = 3.14159265359;
const TAU = 6.28318530718;

fn lm_sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn lm_pow2(x: f32) -> f32 { return x * x; }
/** Smooth 0..1 ramp with zero slope and curvature at both ends. */
fn lm_smooth5(a: f32, b: f32, x: f32) -> f32 { let k = lm_sat((x - a) / (b - a)); return k * k * k * (k * (k * 6.0 - 15.0) + 10.0); }

// ---- random numbers
fn lm_pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
/** Random number 0..1 for a unit and a channel. */
fn lm_rand(id: u32, channel: u32) -> f32 { return f32(lm_pcg(id ^ lm_pcg(channel * 7919u + 17u))) / 4294967296.0; }
fn lm_rand4(id: u32) -> vec4f { let a = lm_pcg(id * 4u + 1u); let b = lm_pcg(a); let c = lm_pcg(b); let d = lm_pcg(c); return vec4f(f32(a), f32(b), f32(c), f32(d)) / 4294967296.0; }
/** Screen-space noise that a temporal filter averages out well. */
fn lm_ign(pixel: vec2f, frame: f32) -> f32 { return fract(52.9829189 * fract(dot(pixel, vec2f(0.06711056, 0.00583715))) + 0.61803399 * (frame % 64.0)); } // a golden step per picture: the average of any number of them is even at every pixel

// ---- noise
fn lm_cell(p: vec3i) -> u32 { let q = vec3u(p + 32768); return lm_pcg(q.x ^ lm_pcg(q.y ^ lm_pcg(q.z))); }
fn lm_grad(p: vec3i, f: vec3f) -> f32 { let h = lm_cell(p); return dot(vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) / 511.5 - 1.0, f); }
/** Gradient noise, about -1..1. */
fn lm_noise(p: vec3f) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p); let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(lm_grad(i, f), lm_grad(i + vec3i(1, 0, 0), f - vec3f(1, 0, 0)), u.x), mix(lm_grad(i + vec3i(0, 1, 0), f - vec3f(0, 1, 0)), lm_grad(i + vec3i(1, 1, 0), f - vec3f(1, 1, 0)), u.x), u.y),
    mix(mix(lm_grad(i + vec3i(0, 0, 1), f - vec3f(0, 0, 1)), lm_grad(i + vec3i(1, 0, 1), f - vec3f(1, 0, 1)), u.x), mix(lm_grad(i + vec3i(0, 1, 1), f - vec3f(0, 1, 1)), lm_grad(i + vec3i(1, 1, 1), f - vec3f(1, 1, 1)), u.x), u.y), u.z) * 1.2;
}
fn lm_noise3(p: vec3f) -> vec3f { return vec3f(lm_noise(p), lm_noise(p.yzx + vec3f(31.4, 7.7, 19.1)), lm_noise(p.zxy + vec3f(-11.3, 47.2, 3.9))); }
fn lm_fbm(p0: vec3f, octaves: i32) -> f32 { var p = p0; var a = 0.5; var s = 0.0; for (var i = 0; i < octaves; i++) { s += a * lm_noise(p); p = p * 2.03 + vec3f(17.1, 3.3, 9.2); a *= 0.5; } return s; }
/** A flow without sources or sinks: matter carried by it never piles up. */
fn lm_curl(p: vec3f) -> vec3f {
  let e = 0.12;
  let dx = lm_noise3(p + vec3f(e, 0, 0)) - lm_noise3(p - vec3f(e, 0, 0));
  let dy = lm_noise3(p + vec3f(0, e, 0)) - lm_noise3(p - vec3f(0, e, 0));
  let dz = lm_noise3(p + vec3f(0, 0, e)) - lm_noise3(p - vec3f(0, 0, e));
  return vec3f(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x) / (2.0 * e);
}
/** Cells: x = distance to the nearest point, y = distance to the border between cells, z = random number of the cell. */
fn lm_cells(p: vec3f) -> vec3f {
  let i = floor(p); let f = fract(p); var best = 9.0; var second = 9.0; var id = 0.0;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { for (var z = -1; z <= 1; z++) {
    let o = vec3f(f32(x), f32(y), f32(z)); let h = lm_cell(vec3i(i + o));
    let r = o + 0.12 + 0.76 * vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) / 1023.0 - f; let d = dot(r, r);
    if (d < best) { second = best; best = d; id = f32(lm_pcg(h) & 65535u) / 65535.0; } else if (d < second) { second = d; }
  } } }
  return vec3f(sqrt(best), sqrt(second) - sqrt(best), id);
}

// ---- rotations (quaternions are x, y, z, w)
fn lm_rotate(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn lm_unrotate(q: vec4f, v: vec3f) -> vec3f { return lm_rotate(vec4f(-q.xyz, q.w), v); }
fn lm_qmul(a: vec4f, b: vec4f) -> vec4f { return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
fn lm_qaxis(axis: vec3f, angle: f32) -> vec4f { return vec4f(axis * sin(angle * 0.5), cos(angle * 0.5)); }
fn lm_qlerp(a: vec4f, b: vec4f, k: f32) -> vec4f { return normalize(mix(a, b * select(-1.0, 1.0, dot(a, b) >= 0.0), k)); }
/** Rotation whose Y is \`tip\` and whose Z is as close to \`up\` as possible. */
fn lm_frame(tip: vec3f, up: vec3f) -> vec4f {
  let y = normalize(tip); let x = normalize(cross(y, up) + vec3f(1e-6, 0.0, 0.0)); let z = cross(x, y); let t = x.x + y.y + z.z;
  if (t > 0.0) { let s = sqrt(t + 1.0) * 2.0; return vec4f((y.z - z.y) / s, (z.x - x.z) / s, (x.y - y.x) / s, 0.25 * s); }
  if (x.x > y.y && x.x > z.z) { let s = sqrt(1.0 + x.x - y.y - z.z) * 2.0; return vec4f(0.25 * s, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s); }
  if (y.y > z.z) { let s = sqrt(1.0 + y.y - x.x - z.z) * 2.0; return vec4f((y.x + x.y) / s, 0.25 * s, (z.y + y.z) / s, (z.x - x.z) / s); }
  let s = sqrt(1.0 + z.z - x.x - y.y) * 2.0; return vec4f((z.x + x.z) / s, (z.y + y.z) / s, 0.25 * s, (x.y - y.x) / s);
}
fn lm_spin(v: vec3f, axis: vec3f, angle: f32) -> vec3f { let c = cos(angle); let s = sin(angle); return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c); }

/**
 * Bend a unit along its length like a blade of grass. \`p\`, \`n\`: local position and normal. \`along\`: the unit's own axis
 * (vec3f(0,1,0) for lying units, vec3f(0,0,1) for standing ones). \`bend\`: local vector towards which the tip leans, its length is
 * the angle at the tip in radians. \`len\`: length of the unit.
 */
fn lm_bend(p: ptr<function, vec3f>, n: ptr<function, vec3f>, along: vec3f, bend: vec3f, len: f32) {
  let side = bend - along * dot(bend, along); let a = length(side); if (a < 1e-4) { return; }
  let d = side / a; let axis = cross(along, d); let s = dot(*p, along); let k = clamp(s / len, 0.0, 1.3); let q = *p - along * s;
  // the centre line is an arc whose angle grows with the length: integrate it exactly, then turn the cross-section
  let curve = a / len; let angle = curve * k * len; let r = 1.0 / max(curve, 1e-4);
  let centre = select(along * s, (along * sin(angle) + d * (1.0 - cos(angle))) * r + (along * cos(angle) + d * sin(angle)) * (s - k * len), s > 0.0);
  *p = centre + lm_spin(q, axis, select(0.0, angle, s > 0.0)); *n = lm_spin(*n, axis, select(0.0, angle, s > 0.0));
}

// ---- colour
fn lm_luma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn lm_oklab(c: vec3f) -> vec3f {
  let l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z; let m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z; let s = c.x - 0.0894841775 * c.y - 1.291485548 * c.z;
  let q = vec3f(l * l * l, m * m * m, s * s * s);
  return max(vec3f(dot(q, vec3f(4.0767416621, -3.3077115913, 0.2309699292)), dot(q, vec3f(-1.2684380046, 2.6097574011, -0.3413193965)), dot(q, vec3f(-0.0041960863, -0.7034186147, 1.707614701))), vec3f(0.0));
}
/** More (k > 1) or less (k < 1) colour at the same brightness. */
fn lm_vivid(c: vec3f, k: f32) -> vec3f { let l = lm_luma(c); return max(mix(vec3f(l), c, k), vec3f(0.0)); }
fn lm_unpack(c: u32) -> vec4f { let v = unpack4x8unorm(c); return vec4f(v.rgb * v.rgb, v.a); }
`;

export const FULLSCREEN = /* wgsl */`
struct Screen { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> Screen {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); var o: Screen;
  o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(p.x, 1.0 - p.y); return o;
}
`;
