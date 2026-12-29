// The frame: camera, light, sky, and everything group(0) holds. Also the shared lighting, lm_shade().
import { layout } from '../params.js';

export const MAX_LIGHTS = 16;

const V4 = (length = 1) => ({ type: 'vec4s', length });

/** One list for both sides: the struct in WGSL and the writer in JS cannot disagree. */
export const FRAME_FIELDS = {
  viewProj: V4(4),      // world to clip, with this frame's sub-pixel jitter
  viewProjNow: V4(4),   // the same without jitter
  viewProjPrev: V4(4),  // last frame's, without jitter
  shadowVP: V4(4),      // world to shadow map
  cam: V4(),            // xyz camera position, w time in seconds
  right: V4(),          // xyz, w tan(half fov) * aspect
  up: V4(),             // xyz, w tan(half fov)
  fwd: V4(),            // xyz, w near plane
  size: V4(),           // width, height, 1/width, 1/height
  jitter: V4(),         // xy jitter in clip units, z frame number, w kind of view (0 camera, 1 shadow)
  keyDir: V4(),         // xyz towards the key light, w its angular radius
  keyColor: V4(),       // rgb radiance, w 1
  shadow: V4(),         // map texel in world units, depth range in world units, texel in uv, strength
  env: V4(),            // intensity, mip count, share of the diffuse part, ambient occlusion strength
  sky: V4(5),           // zenith, horizon, ground, background top, background bottom (w of the last: kind of background)
  place: V4(5),         // floor colour, how far its tone reaches | haze at the horizon, amount | orb direction, radius | orb colour, softness | clouds, dust, light on the floor, waiting for matter 0..1
  fog: V4(2),           // colour, density | base height, height falloff, start, glow towards the light
  lens: V4(),           // exposure, steps of a mirror ray, its reach in world units, -
  lightInfo: V4(),      // point light count, where on the lens this picture is taken from (x, y), focus distance
  lights: V4(MAX_LIGHTS * 2), // position, radius | colour, -
};

export const FRAME_PLAN = layout(FRAME_FIELDS, 'Frame');
const at = Object.fromEntries(FRAME_PLAN.entries.map((e) => [e.key, e.offset]));

/** Fill part of the frame block: put(data, 'cam', [x, y, z, t]) */
export function put(data, key, values, index = 0) {
  data.set(values, at[key] + index * 4);
}

// single vec4s read better as F.cam than F.cam[0]
const struct = Object.entries(FRAME_FIELDS).map(([k, s]) => `  ${k}: ${/^(viewProj|viewProjNow|viewProjPrev|shadowVP)$/.test(k) ? 'mat4x4f' : s.length === 1 ? 'vec4f' : `array<vec4f, ${s.length}>`},`).join('\n');

export const FRAME_STRUCT = `struct Frame {\n${struct}\n}\n`;

export const FRAME = FRAME_STRUCT + /* wgsl */`
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var lm_shadowMap: texture_depth_2d;
@group(0) @binding(2) var lm_compare: sampler_comparison;
@group(0) @binding(3) var lm_linear: sampler;
@group(0) @binding(4) var lm_env: texture_cube<f32>;
@group(0) @binding(5) var lm_aoMap: texture_2d<f32>;
@group(0) @binding(6) var lm_scene: texture_2d<f32>;
@group(0) @binding(7) var lm_sceneZ: texture_2d<f32>;
@group(0) @binding(8) var lm_frontNormal: texture_2d<f32>;
@group(0) @binding(9) var lm_frontZ: texture_2d<f32>;
@group(0) @binding(10) var<uniform> lm_sh: array<vec4f, 9>;
@group(0) @binding(11) var lm_noiseMap: texture_3d<f32>;
@group(0) @binding(12) var lm_repeat: sampler;

/** Baked noise that tiles every 1.0, cheap enough to call many times: x soft clouds, y round cells, z fine clouds, w grain. All 0..1. */
fn lm_noiseTex(p: vec3f) -> vec4f { return textureSampleLevel(lm_noiseMap, lm_repeat, p, 0.0); }

/** Distance of a world point in front of the camera. */
fn lm_viewZ(p: vec3f) -> f32 { return dot(p - F.cam.xyz, F.fwd.xyz); }
fn lm_viewDir(p: vec3f) -> vec3f { return select(normalize(F.cam.xyz - p), F.keyDir.xyz, F.jitter.w > 0.5); }
/** World size of one pixel at a point. */
fn lm_pixel(p: vec3f) -> f32 { return max(lm_viewZ(p), 0.001) * F.up.w * 2.0 * F.size.w; }
fn lm_rayDir(uv: vec2f) -> vec3f { let q = uv * 2.0 - 1.0; return normalize(F.fwd.xyz + F.right.xyz * F.right.w * q.x - F.up.xyz * F.up.w * q.y); }
/** World to screen uv, z = distance. */
fn lm_screen(p: vec3f) -> vec3f { let c = F.viewProjNow * vec4f(p, 1.0); return vec3f(c.x / c.w * 0.5 + 0.5, 0.5 - c.y / c.w * 0.5, c.w); }
`;

export const ENVIRONMENT = /* wgsl */`
/** Diffuse light from the sky for a normal (irradiance / pi). */
fn lm_irradiance(n: vec3f) -> vec3f {
  return max(lm_sh[0].rgb + lm_sh[1].rgb * n.y + lm_sh[2].rgb * n.z + lm_sh[3].rgb * n.x + lm_sh[4].rgb * n.x * n.y + lm_sh[5].rgb * n.y * n.z
    + lm_sh[6].rgb * (3.0 * n.z * n.z - 1.0) + lm_sh[7].rgb * n.x * n.z + lm_sh[8].rgb * (n.x * n.x - n.y * n.y), vec3f(0.0)) * F.env.x * F.env.z;
}
/** The surroundings in a direction, blurred by roughness 0..1. */
fn lm_reflect(d: vec3f, roughness: f32) -> vec3f { return textureSampleLevel(lm_env, lm_linear, d, lm_sat(roughness) * (F.env.y - 1.0)).rgb * F.env.x; }

/** Slow clouds for the backdrop, -0.7..0.7. The baked noise is too coarse for anything this large, so only the finest part comes from it. */
fn lm_clouds(d: vec3f) -> f32 {
  if (F.place[4].x <= 0.0) { return 0.0; } let q = vec3f(d.x, d.y * 1.7, d.z) * 2.1 + vec3f(F.cam.w * 0.006, 0.0, 3.7); let a = lm_noise(q); let b = lm_noise(q * 2.3 + vec3f(5.1, a * 0.9, 1.7));
  return a * 0.55 + b * 0.30 + (lm_noiseTex(q * 0.5 + vec3f(b, 1.3, a) * 0.1).x - 0.5) * 0.24;
}
/** A place without walls: light behind the subject, haze at the horizon, a floor that comes towards you, perhaps a low sun. */
fn lm_setting(d: vec3f, uv: vec2f) -> vec3f {
  let air = F.place[4]; let e = d.y; let cloud = lm_clouds(d) * air.x; let r = length((uv - vec2f(0.5, 0.42)) * vec2f(F.size.x * F.size.w, 1.0)) - cloud * 0.35;
  var c = mix(F.sky[3].rgb, F.sky[4].rgb, lm_smooth5(-0.15, 1.15, r)); c *= 1.0 + cloud * 0.55;
  let orb = F.place[2]; if (orb.w > 0.0) { // the disc, and the air it lights
    let a = acos(clamp(dot(d, orb.xyz), -1.0, 1.0)); let k = F.place[3]; let halo = exp(-max(a - orb.w, 0.0) / (orb.w * 0.55 + 0.05)); c += k.rgb * halo * (0.16 + 0.10 * cloud);
    c = mix(c, k.rgb * (1.0 + 0.10 * cloud), smoothstep(orb.w * (1.0 + k.w * 0.5) + 0.0015, orb.w * (1.0 - k.w * 0.5), a) * smoothstep(-0.02, 0.03, e + 0.06));
  }
  let ground = F.place[0]; c = mix(c, ground.rgb * (1.0 + 0.4 * cloud), lm_smooth5(0.015, -ground.w, e));
  if (air.w > 0.0) { // something is still being made: a slow light where it will stand
    let q = length((uv - 0.5) * vec2f(F.size.x * F.size.w, 1.0)); let beat = 0.5 - 0.5 * cos(F.cam.w * 2.4); c += (F.sky[3].rgb * 0.7 + F.keyColor.rgb * 0.10) * air.w * (0.25 + 0.75 * beat) * exp(-lm_pow2(q / mix(0.10, 0.17, beat)));
  }
  let haze = F.place[1]; return mix(c, haze.rgb * (1.0 + 0.5 * cloud), haze.w * exp(-lm_pow2(e / select(0.11, 0.18, e > 0.0))));
}
/** What the camera sees where nothing stands. Forms can fade into it. */
fn lm_background(d: vec3f, uv: vec2f) -> vec3f {
  let kind = F.sky[4].w;
  if (kind > 1.5) { return F.sky[3].rgb; }
  if (kind > 0.5) { return lm_setting(d, uv); }
  // the sky: three colours meeting in a soft horizon, brighter around the key light
  let e = d.y; let k = max(dot(d, F.keyDir.xyz), 0.0);
  var c = mix(F.sky[1].rgb, F.sky[0].rgb, lm_smooth5(-0.02, 0.62, e)); c = mix(c, F.sky[2].rgb, lm_smooth5(0.02, -0.38, e));
  return (c + F.keyColor.rgb * (0.030 * pow(k, 6.0) + 0.05 * pow(k, 40.0))) * F.env.x;
}

/** Height fog between the camera and a point. */
fn lm_fog(color: vec3f, p: vec3f) -> vec3f {
  let density = F.fog[0].w; if (density <= 0.0) { return color; }
  let v = p - F.cam.xyz; let dist = length(v); let d = v / max(dist, 1e-4); let f = F.fog[1];
  let h0 = exp(-max(F.cam.y - f.x, 0.0) * f.y); let slope = d.y * f.y; let run = max(dist - f.z, 0.0);
  let depth = density * h0 * select((1.0 - exp(-clamp(run * slope, -30.0, 30.0))) / slope, run, abs(slope) < 1e-3);
  let glow = F.keyColor.rgb * f.w * 0.08 * pow(max(dot(d, F.keyDir.xyz), 0.0), 8.0);
  return mix(color, F.fog[0].rgb + glow, 1.0 - exp(-max(depth, 0.0)));
}
`;

export const LIGHTING = /* wgsl */`
/**
 * What a smooth surface mirrors of the things on the stage: found in the depth of this picture, coloured from the last one.
 * rgb, and how sure it is (0: nothing met, use lm_reflect). \`blur\`: 0 water .. 1 satin; reflections soften with distance.
 */
fn lm_mirror(p: vec3f, r: vec3f, blur: f32, pixel: vec2f) -> vec4f {
  let steps = i32(F.lens.y); if (steps < 1 || F.jitter.w > 0.5) { return vec4f(0.0); }
  let id = u32(pixel.x) + u32(pixel.y) * 8192u; // golden steps from picture to picture, so that a few of them already average to a smooth blur
  let push = lm_ign(pixel, F.jitter.z); let spin = fract(lm_rand(id, 4u) + F.jitter.z * 0.5698403) * TAU; let side = normalize(cross(r, vec3f(0.013, 0.02, 1.0))); let wide = cross(side, r);
  let way = normalize(r + (side * cos(spin) + wide * sin(spin)) * sqrt(push) * blur * 0.16); var last = 0.0;
  for (var i = 0; i < steps; i++) {
    let k = (f32(i) + 0.15 + 0.85 * push) / f32(steps); let t = F.lens.z * k * k; let q = lm_screen(p + way * t); if (q.z < F.fwd.w || any(q.xy < vec2f(0.0)) || any(q.xy > vec2f(1.0))) { break; }
    let gap = q.z - textureLoad(lm_frontZ, vec2i(q.xy * F.size.xy), 0).r;
    if (gap > 0.0 && gap < (t - last) * 1.1 + F.lens.z * 0.012) { // deeper than that the ray passes behind something: what is there cannot be known
      var a = last; var b = t; for (var j = 0; j < 4; j++) { let m = (a + b) * 0.5; let s = lm_screen(p + way * m); if (s.z > textureLoad(lm_frontZ, vec2i(s.xy * F.size.xy), 0).r) { b = m; } else { a = m; } }
      let was = F.viewProjPrev * vec4f(p + way * b, 1.0); let uv = vec2f(was.x, -was.y) / was.w * 0.5 + 0.5; let e = min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)); if (e <= 0.0) { break; }
      return vec4f(min(textureSampleLevel(lm_scene, lm_linear, uv, 0.0).rgb, vec3f(12.0)), smoothstep(0.0, 0.06, e) * (1.0 - lm_smooth5(0.45, 1.0, b / F.lens.z)));
    }
    last = t;
  }
  return vec4f(0.0);
}

/** Everything the light needs to know about a point. The engine fills the first block; a material's surface() fills the rest. */
struct Surface {
  pos: vec3f,          // world position
  nor: vec3f,          // shading normal, world; turn it for relief
  geo: vec3f,          // normal of the mesh itself
  tan: vec3f,          // direction towards the tip, world
  view: vec3f,         // towards the camera
  local: vec3f,        // position in the unit's own space
  uv: vec2f,           // of the mesh
  aux: vec4f,          // of the mesh, free for the material
  pixel: f32,          // width of a pixel in the unit's own space: fade detail that is finer
  front: f32,          // 1 outside, -1 on the back of a sheet
  // ---- set these
  color: vec3f,        // base colour, linear
  roughness: f32,      // 0.05 mirror .. 1 chalk
  metal: f32,          // 0 or 1, rarely between
  specular: f32,       // 1 = ordinary reflections (4 percent), 0 = none
  emissive: vec3f,     // own light
  coat: f32,           // clear lacquer on top, 0..1
  coatRoughness: f32,
  sheen: vec3f,        // soft rim of cloth, down and velvet
  film: f32,           // thin-film colours, 0..1
  filmDepth: f32,      // film thickness in nanometres, 200..900
  translucency: vec3f, // light passing through thin parts, as a colour
  aniso: f32,          // stretched highlights along tan, -1..1
  cavity: f32,         // own occlusion, 1 = open, 0 = deep in a gap
  scatter: f32,        // how much neighbours light each other up in their own colour, 0..1
  fade: f32,           // 0 solid .. 1 gone into the background; floors use it to end softly
  mirror: f32,         // 0..1 reflects the things on the stage, not only the sky; costs a short ray, for floors and polished slabs
  cove: f32,           // 0..1 a studio floor: the backdrop itself comes towards the camera and only takes shadow, light and reflections
  pool: f32,           // extra light on a cove, 0 = none
}

fn lm_vogel(i: f32, n: f32, turn: f32) -> vec2f { let a = i * 2.39996323 + turn * TAU; return vec2f(cos(a), sin(a)) * sqrt((i + 0.5) / n); }

/** Key light visibility 0..1: the shadow is sharp at the contact and softens with distance. */
fn lm_shadow(p: vec3f, n: vec3f, pixel: vec2f) -> f32 {
  if (F.shadow.w <= 0.0) { return 1.0; }
  let slope = 1.0 - lm_sat(dot(n, F.keyDir.xyz));
  let q = (F.shadowVP * vec4f(p + n * F.shadow.x * (1.0 + 2.2 * slope), 1.0)).xyz; let uv = vec2f(q.x, -q.y) * 0.5 + 0.5;
  if (any(uv < vec2f(0.002)) || any(uv > vec2f(0.998)) || q.z <= 0.0) { return 1.0; } let far = min(q.z, 0.9998); // ground far below the map still catches the shadow
  let turn = lm_ign(pixel, F.jitter.z); let res = 1.0 / F.shadow.z; let world = F.shadow.x / F.shadow.z; // world width of the map
  // how far in front are the things that block the light?
  let search = clamp(F.keyDir.w * 0.28 * F.shadow.y / world, 2.0 * F.shadow.z, 0.03); var sum = 0.0; var hits = 0.0;
  const LOOKS = select(8, 4, LM_SAMPLES == 1); const TAPS = select(12, 5, LM_SAMPLES == 1); // the low quality level has one sample per pixel and spends less here too
  for (var i = 0; i < LOOKS; i++) {
    let z = textureLoad(lm_shadowMap, vec2i((uv + lm_vogel(f32(i), f32(LOOKS), turn) * search) * res), 0);
    if (z < far - 0.0004) { sum += z; hits += 1.0; }
  }
  if (hits < 0.5) { return 1.0; }
  let gap = max(q.z - sum / hits, 0.0) * F.shadow.y; let r = clamp(gap * F.keyDir.w / world, 1.1 * F.shadow.z, 0.03); var lit = 0.0;
  for (var i = 0; i < TAPS; i++) { lit += textureSampleCompareLevel(lm_shadowMap, lm_compare, uv + lm_vogel(f32(i), f32(TAPS), turn) * r, far - r * world * 0.35 / F.shadow.y); }
  return mix(1.0, lit / f32(TAPS), F.shadow.w);
}

fn lm_ggx(noh: f32, a: f32) -> f32 { let a2 = a * a; let d = noh * noh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d + 1e-7); }
fn lm_smithV(nov: f32, nol: f32, a: f32) -> f32 { let a2 = a * a; return 0.5 / (nol * sqrt(nov * nov * (1.0 - a2) + a2) + nov * sqrt(nol * nol * (1.0 - a2) + a2) + 1e-5); }
fn lm_schlick(f0: vec3f, u: f32) -> vec3f { let k = pow(1.0 - lm_sat(u), 5.0); return f0 + (max(vec3f(1.0), f0) - f0) * k; }
/** Split-sum factors (after Karis): scale and bias for f0. */
fn lm_envBRDF(roughness: f32, nov: f32) -> vec2f {
  let r = roughness * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04); let a = min(r.x * r.x, exp2(-9.28 * nov)) * r.x + r.y;
  return vec2f(-1.04, 1.04) * a + r.zw;
}
/** Colours of a thin film, 0..1 per channel. */
fn lm_film(cosine: f32, depth: f32) -> vec3f {
  let c = sqrt(max(1.0 - (1.0 - cosine * cosine) / 1.96, 0.0)); let phase = 4.0 * PI * 1.4 * depth * c / vec3f(640.0, 535.0, 450.0);
  return 0.5 - 0.5 * cos(phase);
}
/** Occlusion seen through several bounces: the shade takes the colour of the matter instead of going black (after Jimenez). */
fn lm_bounce(ao: f32, albedo: vec3f) -> vec3f {
  let a = 2.0404 * albedo - 0.3324; let b = -4.7951 * albedo + 0.6417; let c = 2.7552 * albedo + 0.6903; return max(vec3f(ao), ((ao * a + b) * ao + c) * ao);
}

/** One light. Returns outgoing radiance for incoming radiance \`light\` from direction \`l\`. */
fn lm_light(s: Surface, f0: vec3f, albedo: vec3f, a: f32, nov: f32, l: vec3f, light: vec3f, size: f32) -> vec3f {
  let nol = dot(s.nor, l); let through = s.translucency * max(-nol * 0.8 + 0.2, 0.0) * 0.6; let h = normalize(l + s.view);
  var o = albedo * lm_sat((nol + 0.12) / 1.12) / 1.0 + through; let nl = lm_sat(nol);
  if (nl > 0.0) {
    let wide = min(a + size * 0.35, 1.0); let noh = lm_sat(dot(s.nor, h)); let voh = lm_sat(dot(s.view, h));
    var d = lm_ggx(noh, wide) * lm_pow2(a / wide);
    if (abs(s.aniso) > 0.01) { // stretch the highlight along or across the tangent
      let t = normalize(s.tan - s.nor * dot(s.tan, s.nor)); let b = cross(s.nor, t); let at = max(a * (1.0 + s.aniso), 0.02); let ab = max(a * (1.0 - s.aniso), 0.02);
      let q = vec3f(dot(h, t) / at, dot(h, b) / ab, noh); d = 1.0 / (PI * at * ab * lm_pow2(dot(q, q)));
    }
    o += min(d * lm_smithV(nov, nl, a) * nl, 24.0) * PI * lm_schlick(f0, voh);
    if (s.coat > 0.0) { let ca = max(lm_pow2(s.coatRoughness), 0.004); let w2 = min(ca + size * 0.35, 1.0); o += s.coat * min(lm_ggx(noh, w2) * lm_pow2(ca / w2) * lm_smithV(nov, nl, ca) * nl, 24.0) * PI * lm_schlick(vec3f(0.04), voh); }
    if (any(s.sheen > vec3f(0.0))) { let sn = sqrt(max(1.0 - noh * noh, 0.0)); o += s.sheen * (2.0 + 1.0 / 0.35) * pow(sn, 1.0 / 0.35) / TAU / (4.0 * (nl + nov - nl * nov) + 0.05) * nl * PI; }
  }
  return o * light;
}

/** Light a surface: key light with shadow, sky, reflections, point lights. The one function that decides how matter looks. */
fn lm_shade(surface: Surface, pixel: vec2f, spread: f32) -> vec3f {
  var s = surface; s.nor = normalize(s.nor); let nov = clamp(dot(s.nor, s.view), 0.02, 1.0);
  let screenUV = pixel * F.size.zw; let ao0 = mix(1.0, textureSampleLevel(lm_aoMap, lm_linear, screenUV, 0.0).r, F.env.w * step(F.jitter.w, 0.5)); let ao = min(ao0, s.cavity);
  // normals that change inside a pixel act like roughness: this is what stops tiny highlights from sparkling
  let rough = clamp(sqrt(sqrt(lm_sat(pow(clamp(s.roughness, 0.045, 1.0), 4.0) + min(spread, 0.25)))), 0.045, 1.0); let a = rough * rough; s.coatRoughness = clamp(sqrt(sqrt(pow(s.coatRoughness, 4.0) + min(spread, 0.2))), 0.05, 1.0);
  var f0 = mix(vec3f(0.04 * s.specular), s.color, s.metal); if (s.film > 0.0) { f0 = mix(f0, max(lm_film(nov, s.filmDepth) * mix(vec3f(0.55), s.color * 1.4 + 0.12, s.metal), vec3f(0.02)), s.film); }
  let coatF = s.coat * (0.04 + 0.96 * pow(1.0 - nov, 5.0)); let albedo = s.color * (1.0 - s.metal);
  // matter in a crowd is lit by its neighbours, which have the same colour
  let crowd = mix(vec3f(1.0), 1.0 + s.color * 0.9, s.scatter); let shade = mix(vec3f(ao), lm_bounce(ao, lm_sat3(s.color * mix(1.0, 1.25, s.scatter))), 0.5 + 0.5 * s.scatter);
  let sun = lm_shadow(s.pos, s.geo, pixel) * mix(1.0, smoothstep(0.0, 0.55, ao), 0.55);
  var o = lm_light(s, f0, albedo * crowd, a, nov, F.keyDir.xyz, F.keyColor.rgb * sun, F.keyDir.w);
  for (var i = 0u; i < u32(F.lightInfo.x); i++) {
    let L = F.lights[i * 2u]; let v = L.xyz - s.pos; let d2 = dot(v, v); let r2 = L.w * L.w; let fade = lm_pow2(lm_sat(1.0 - lm_pow2(d2 / r2)));
    if (fade > 0.0) { let d = sqrt(d2); o += lm_light(s, f0, albedo * crowd, a, nov, v / d, F.lights[i * 2u + 1u].rgb * fade / (d2 + 0.01) * mix(0.4, 1.0, ao), 0.05); }
  }
  // sky
  let sky = lm_irradiance(s.nor); o += sky * albedo * crowd * shade + lm_irradiance(-s.nor) * s.translucency * 0.45 * mix(ao, 1.0, 0.4);
  let r = reflect(-s.view, s.nor); var seen = vec4f(0.0); if (s.mirror > 0.0) { seen = lm_mirror(s.pos + s.geo * lm_pixel(s.pos), r, rough, pixel); seen.a *= s.mirror; }
  let brdf = lm_envBRDF(rough, nov); let e = f0 * brdf.x + brdf.y; let bright = 1.0 + f0 * (1.0 / max(brdf.x + brdf.y, 0.1) - 1.0);
  let block = lm_sat(pow(nov + ao, exp2(-16.0 * rough - 1.0)) - 1.0 + ao); let horizon = lm_pow2(lm_sat(1.0 + 1.2 * dot(r, s.geo)));
  // in a crowd most of the sky is hidden behind neighbours at flat angles, and a mirror shows them instead: no white veil
  let open = mix(1.0, 0.25 + 0.75 * smoothstep(0.1, 0.75, nov), s.scatter); let near = s.color * lm_irradiance(s.nor) * (1.0 - open);
  o += (mix(lm_reflect(r, rough) * open * 0.62, seen.rgb, seen.a) + near) * e * bright * block * horizon * mix(vec3f(1.0), lm_bounce(ao, s.color), s.metal);
  if (any(s.sheen > vec3f(0.0))) { o += sky * s.sheen * pow(1.0 - nov, 2.5) * ao * 1.4; }
  if (s.coat > 0.0) { o = o * (1.0 - coatF * open) + mix(lm_reflect(r, s.coatRoughness) * 0.62, seen.rgb, seen.a) * coatF * open * block * horizon; }
  if (s.cove > 0.0) { // what shade does to a floor in this light, applied to the backdrop: no edge, and the shadow keeps its colour
    let key = F.keyColor.rgb * max(dot(s.nor, F.keyDir.xyz), 0.08); let full = sky + key; let left = (sky * ao + key * sun) / max(full, vec3f(1e-3)); let screen = lm_background(lm_rayDir(screenUV), screenUV);
    var c = screen * mix(vec3f(lm_luma(left)), left, 1.35) * (1.0 + s.pool * F.keyColor.rgb / max(lm_luma(F.keyColor.rgb), 1e-3) * sun);
    if (s.mirror > 0.0) { // the backdrop is mirrored where it would be seen if the floor were glass
      let up = normalize(vec3f(r.x, max(r.y, 0.002), r.z)); let q = F.viewProjNow * vec4f(up, 0.0); let sky2 = lm_background(up, select(screenUV, vec2f(q.x, -q.y) / q.w * 0.5 + 0.5, q.w > 1e-3));
      c = mix(c, mix(sky2, seen.rgb, seen.a / s.mirror), s.mirror * (1.0 - rough) * mix(0.16, 0.92, pow(1.0 - nov, 2.0)));
    }
    o = mix(o, c, s.cove);
  }
  return o + s.emissive;
}
fn lm_sat3(x: vec3f) -> vec3f { return clamp(x, vec3f(0.0), vec3f(1.0)); }
`;
