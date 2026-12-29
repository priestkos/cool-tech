// The path of light through a cut stone, on the GPU. Three wavelength bands travel together, each on its own exact path.
// tracePath() in gem-cuts.js does the same on the CPU; tests/gem-check.html compares the two.
import { cutNames, getCut } from './gem-cuts.js';

/** All cuts in one block: two headers per cut (first plane, count; full and simple), then the planes. */
export function planeTable() {
  const head = [], body = [], start = cutNames.length * 2;
  for (const name of cutNames) for (const simple of [false, true]) {
    const { planes } = getCut(name, simple);
    head.push(start + body.length, planes.length, Math.max(...planes.filter((p) => Math.abs(p[2]) < 0.02).map((p) => p[3]), 0.5), 0);
    body.push(...planes);
  }
  return new Float32Array([...head, ...body.flat()]);
}
export const PLANE_COUNT = planeTable().length / 4;

/**
 * Needs `gemPlanes: array<vec4f, PLANE_COUNT>` and a function
 * gem_exit(d: vec3f, facet: vec3f, p: vec3f, bounce: u32) -> vec3f: light arriving from outside against direction d (stone space).
 */
export const GEM_TRACE = /* wgsl */`
fn gem_fresnel(c: vec3f, eta: vec3f) -> vec3f { // eta = index before / after; total reflection gives 1
  let s2 = eta * eta * (1.0 - c * c); let t = sqrt(max(1.0 - s2, vec3f(0.0))); let a = (eta * c - t) / (eta * c + t); let b = (c - eta * t) / (c + eta * t); return select((a * a + b * b) * 0.5, vec3f(1.0), s2 >= vec3f(1.0));
}
/** Distance from a point on a facet to the nearest edge of that facet, in units of the cut. */
fn gem_edge(cut: vec2u, p: vec3f, n: vec3f) -> f32 {
  var gap = 1e9; for (var i = cut.x; i < cut.x + cut.y; i++) { let q = gemPlanes[i]; let c = dot(q.xyz, n); if (c < 0.99999) { gap = min(gap, (q.w - dot(q.xyz, p)) / sqrt(max(1.0 - c * c, 1e-6))); } } return gap;
}
struct GemLight { color: vec3f, length: f32 }
/**
 * Follow the refracted light of three bands. \`ior\`: index per band. \`weight\`: columns = colour of each band.
 * \`thinA/B\`: absorption per unit of way at the bottom and at the top. \`glowA/B\`: light born inside per unit of way.
 */
fn gem_trace(cut: vec2u, p0: vec3f, dir: vec3f, n0: vec3f, stretch: vec3f, ior: vec3f, weight: mat3x3f, thinA: vec3f, thinB: vec3f, zone: vec2f, glowA: vec3f, glowB: vec3f, bounces: u32) -> GemLight {
  let c0 = max(-dot(dir, n0), 1e-4); let eta = 1.0 / ior; let ct = sqrt(max(1.0 - eta * eta * (1.0 - c0 * c0), vec3f(0.0))); let bend = eta * c0 - ct;
  // structure of arrays: component k of px, py, pz is band k
  var px = vec3f(p0.x); var py = vec3f(p0.y); var pz = vec3f(p0.z); var dx = eta * dir.x + bend * n0.x; var dy = eta * dir.y + bend * n0.y; var dz = eta * dir.z + bend * n0.z;
  var power = 1.0 - gem_fresnel(vec3f(c0), eta); var depth = mat3x3f(vec3f(0.0), vec3f(0.0), vec3f(0.0)); var o: GemLight; let inv = 1.0 / stretch;
  for (var b = 0u; b <= bounces; b++) {
    let qx = px * inv.x; let qy = py * inv.y; let qz = pz * inv.z; let ex = dx * inv.x; let ey = dy * inv.y; let ez = dz * inv.z; var t = vec3f(1e9); var id = vec3u(cut.x);
    for (var i = cut.x; i < cut.x + cut.y; i++) {
      let q = gemPlanes[i]; let den = q.x * ex + q.y * ey + q.z * ez; let k = (q.w - (q.x * qx + q.y * qy + q.z * qz)) / den; let better = (den > vec3f(1e-6)) & (k < t); t = select(t, k, better); id = select(id, vec3u(i), better);
    }
    t = max(t, vec3f(0.0)); let mz = pz + dz * t * 0.5; px += dx * t; py += dy * t; pz += dz * t; o.length += t.y;
    let na = normalize(gemPlanes[id.x].xyz * inv); let nb = normalize(gemPlanes[id.y].xyz * inv); let nc = normalize(gemPlanes[id.z].xyz * inv);
    let nx = vec3f(na.x, nb.x, nc.x); let ny = vec3f(na.y, nb.y, nc.y); let nz = vec3f(na.z, nb.z, nc.z); let c = clamp(nx * dx + ny * dy + nz * dz, vec3f(0.0), vec3f(1.0)); let z = clamp((mz - zone.x) * zone.y, vec3f(0.0), vec3f(1.0));
    let r = gem_fresnel(c, ior); let leave = power * select(1.0 - r, vec3f(1.0), b == bounces); let co = sqrt(max(1.0 - ior * ior * (1.0 - c * c), vec3f(0.0))); let k = co - ior * c;
    for (var j = 0u; j < 3u; j++) {
      let before = exp(-depth[j]); depth[j] += mix(thinA, thinB, z[j]) * t[j]; let after = exp(-depth[j]); o.color += weight[j] * mix(glowA, glowB, z[j]) * power[j] * t[j] * 0.5 * (before + after);
      // at the last bounce the rest of the light leaves straight on, so that no energy is lost
      if (leave[j] > 0.012) { let inside = vec3f(dx[j], dy[j], dz[j]); let n = vec3f(nx[j], ny[j], nz[j]); let out = select(ior[j] * inside + k[j] * n, inside, r[j] >= 1.0); o.color += weight[j] * after * leave[j] * gem_exit(out, n, vec3f(px[j], py[j], pz[j]), b); }
    }
    power *= r; if (max(power.x, max(power.y, power.z)) < 0.03) { break; }
    dx -= 2.0 * c * nx; dy -= 2.0 * c * ny; dz -= 2.0 * c * nz;
  }
  return o;
}
/** The same with one ray for all colours: for stones too small on screen to show their fire. */
fn gem_trace_small(cut: vec2u, p0: vec3f, dir: vec3f, n0: vec3f, stretch: vec3f, ior: f32, thinA: vec3f, thinB: vec3f, zone: vec2f, glowA: vec3f, glowB: vec3f, bounces: u32) -> vec3f {
  let c0 = max(-dot(dir, n0), 1e-4); let eta = 1.0 / ior; var p = p0; var d = eta * dir + (eta * c0 - sqrt(max(1.0 - eta * eta * (1.0 - c0 * c0), 0.0))) * n0; let inv = 1.0 / stretch;
  var power = 1.0 - gem_fresnel(vec3f(c0), vec3f(eta)).x; var clear = vec3f(1.0); var color = vec3f(0.0);
  for (var b = 0u; b <= bounces; b++) {
    let q = p * inv; let e = d * inv; var t = 1e9; var id = cut.x;
    for (var i = cut.x; i < cut.x + cut.y; i++) { let f = gemPlanes[i]; let den = dot(f.xyz, e); let k = (f.w - dot(f.xyz, q)) / den; if (den > 1e-6 && k < t) { t = k; id = i; } }
    t = max(t, 0.0); let z = clamp((p.z + d.z * t * 0.5 - zone.x) * zone.y, 0.0, 1.0); p += d * t; let after = clear * exp(-mix(thinA, thinB, z) * t); color += mix(glowA, glowB, z) * power * t * 0.5 * (clear + after); clear = after;
    let n = normalize(gemPlanes[id].xyz * inv); let c = clamp(dot(n, d), 0.0, 1.0); let r = gem_fresnel(vec3f(c), vec3f(ior)).x; let leave = power * select(1.0 - r, 1.0, b == bounces);
    if (leave > 0.02) { let out = select(ior * d + (sqrt(max(1.0 - ior * ior * (1.0 - c * c), 0.0)) - ior * c) * n, d, r >= 1.0); color += clear * leave * gem_exit(out, n, p, b); }
    power *= r; if (power < 0.03) { break; } d -= 2.0 * c * n;
  }
  return color;
}
/** Three wavelengths, moved along the spectrum by \`shift\` 0..1, as offsets for the index (times the dispersion) and as colours. */
fn gem_bands(shift: f32) -> mat2x3f { let u = (vec3f(0.0, 1.0, 2.0) + shift) / 3.0; let nm = mix(vec3f(686.7), vec3f(430.8), u); return mat2x3f(u, (1.0 / (nm * nm) - 1.0 / (589.3 * 589.3)) / (1.0 / (430.8 * 430.8) - 1.0 / (686.7 * 686.7))); }
fn gem_weights(u: vec3f) -> mat3x3f {
  let r = max(1.0 - abs(u - 0.17) * 2.7, vec3f(0.0)) + 0.16 * max(1.0 - abs(u - 1.0) * 5.0, vec3f(0.0)); let g = max(1.0 - abs(u - 0.5) * 2.9, vec3f(0.0)); let b = max(1.0 - abs(u - 0.83) * 2.7, vec3f(0.0));
  return transpose(mat3x3f(r / (r.x + r.y + r.z), g / (g.x + g.y + g.z), b / (b.x + b.y + b.z)));
}
`;
