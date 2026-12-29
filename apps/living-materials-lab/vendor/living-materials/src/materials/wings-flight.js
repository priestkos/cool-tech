// How winged things live: they rest on the form, take off in a wave, stream round it as a river, and land feet first on
// exactly the place they came from. Runs 120 times a second after the engine's own motion (see "update" in _interface.md).
//
// State per unit, four vec4: 0 rotation · 1 velocity, clock · 2 beat rate (cycles so far live in q.spare), vigour, openness, mode + how free it is
//                            3 the nearest edge of the form in the unit's own space: direction xy, distance (9 = none)
// Modes: 0 at home · 1 thrown up by a burst, waits for gather() · 2 let go by a field · 3 a short outing of its own · 4 coming home
import { CREASE_FAR } from '../forms/creases.js';

export const FLIGHT = /* wgsl */`
/** The river: an oval ring round the form that rises and falls. Every unit keeps a lane of its own in it, and the lanes are braided. Object units. */
fn wing_stream(at: vec3f, rnd: vec4f, t: f32) -> vec3f {
  let R = U.boundsA[0].w; let c = cos(P.tilt * PI * 0.5); let k = sin(P.tilt * PI * 0.5); let q = at - vec3f(0.0, 0.0, P.ahead * R); let p = vec3f(q.x, q.y * c + q.z * k, q.z * c - q.y * k); // the ring may stand up: everything below happens in its own plane
  let H = mix(U.boundsA[1].xyz, U.boundsA[1].xzy, P.tilt); let a = vec2f(H.x * 0.72 + 0.60 * R, H.z + mix(0.70, 0.35, P.tilt) * R) * P.roam; let e = p.xz / a; let l = max(length(e), 0.05); let th = atan2(e.y, e.x);
  let braid = rnd.y * TAU + t * 0.7 + th * 2.0; let w = sqrt(rnd.z) * 0.25 * R; let ring = 1.0 + 0.12 * sin(th * 3.0 - t * 0.4) + cos(braid) * w / min(a.x, a.y);
  let high = H.y * 0.15 + R * 0.30 * sin(th * 2.0 + t * 0.25 + 0.6) + sin(braid) * w; let along = normalize(vec3f(-sin(th) * a.x, 0.0, cos(th) * a.y)); let out = normalize(vec3f(cos(th) / a.x, 0.0, sin(th) / a.y));
  let v = along * (1.0 + 0.3 * sin(th * 5.0 - t * 1.1)) + out * (ring - l) * min(a.x, a.y) * 2.4 + vec3f(0.0, (high - p.y) * 2.4, 0.0); return vec3f(v.x, v.y * c - v.z * k, v.z * c + v.y * k);
}

fn update(q: ptr<function, Unit>, s: Sim, reset: bool) {
  let i = s.id * LM_STATE; let h = s.dt; let L = lm_scale; let t = s.time; let kind = i32(P.kind); let unit = max((*q).scale, 1e-5);
  var turn = lm_extraOut[i]; var v = lm_extraOut[i + 1u].xyz; var clock = lm_extraOut[i + 1u].w + h; var pose = lm_extraOut[i + 2u];
  let n = normalize(s.nor); var tip = s.tan - n * dot(s.tan, n); tip = normalize(select(tip, vec3f(n.y, n.z, n.x), dot(tip, tip) < 1e-6));
  let rest = lm_qmul(lm_qaxis(n, s.twist + (s.rnd.x - 0.5) * P.disorder * 2.4), lm_frame(tip, n));
  let paper = kind == 2 || kind == 3; let swims = kind == 5;
  if (reset) { turn = rest; v = vec3f(0.0); clock = 0.0; pose = vec4f(0.0, 0.05, P.open, 0.0); (*q).spare = s.rnd.y * TAU; (*q).spare2 = 0.0; }
  var mode = floor(pose.w + 0.0005); let was = fract(pose.w + 0.0005) - 0.0005; let goal = s.base + s.offset; let sweep = lm_sat(0.5 + 0.42 * s.rest.x + 0.12 * s.rest.y);

  // ---- who leaves
  var kicked = false;
  for (var e = 0u; e < 4u; e++) { // a burst is heard first and answered a moment later, so that take-off runs outwards as a wave
    let E = U.events[e * 2u]; let G = U.events[e * 2u + 1u]; if (G.x == 0.0) { continue; } let d = (*q).pos - E.xyz; let l = length(d); let reach = E.w * 1.25; if (l > reach) { continue; }
    let r = lm_rand4(s.id * 7u + u32(G.w)); let f = 1.0 - l / reach; kicked = true;
    let kick = (normalize(d + s.nor * (0.35 * L + 0.3 * l) + (r.xyz - 0.5) * (0.4 * L + 0.7 * l) + 1e-4) + vec3f(0.0, G.y * 1.5, 0.0)) * G.x * L * mix(0.45, 1.0, f) * (0.22 + 0.95 * r.w * r.w) * select(1.0, 0.75, paper);
    if (mode < 0.5) { v = kick; clock = -(0.16 * l / L + 0.30 * r.y * r.y); } else { v += kick; clock = max(clock, 0.0); } mode = 1.0;
  }
  if (!kicked && s.free > max(was, 0.02) + 0.002) { if (mode < 0.5) { v = (*q).vel * 0.5 + (n * (0.5 + s.rnd.x) + (s.rnd.xyz - 0.5)) * 0.7 * L; clock = -0.25 * s.rnd.y; } if (mode != 1.0) { mode = 2.0; } }
  let path = 4.0 * (*q).morph * (1.0 - (*q).morph); let led = max(smoothstep(0.02, 0.35, path), smoothstep(0.03, 0.4, s.loose)); // morph and gather lead the way themselves
  if (mode < 0.5 && led < 0.01 && (*q).phase > 0.9) { // now and then one stretches its wings; a hard touch scares many
    let side = s.bend - n * dot(s.bend, n); let rate = P.restless * 0.05 + P.shy * 5.0 * smoothstep(0.55, 1.3, length(side)) * step(s.rnd.y, 0.45 * P.shy + 0.05); if (lm_rand(s.id, u32(t * 120.0) + 77u) < rate * h) { mode = 3.0; clock = 0.0; v = (n * (0.8 + 0.8 * s.rnd.x) + vec3f(0.0, 0.5, 0.0) + normalize(side + 1e-4) * 0.8 * lm_sat(length(side)) + (s.rnd.yzw - 0.5) * 0.7) * L * 1.1; }
  }
  // ---- who comes home
  if (mode == 1.0 && U.motion2.z > 0.0) { mode = 4.0; clock = -P.landing * (0.50 * sweep + 0.24 * s.rnd.y); }
  if (mode == 2.0 && s.free < 0.08) { mode = 4.0; clock = -P.landing * 0.3 * s.rnd.y; }
  if (mode == 3.0 && clock > 1.0 + 2.2 * s.rnd.w) { mode = 4.0; clock = 0.0; }

  // ---- the way they fly
  var fly = led; var near = 0.0; var alert = 0.0; let before = v; var free = 0.0; var going = (*q).vel; var lean = vec3f(0.0); var brake = 0.0;
  if (mode > 0.5 && clock < 0.0 && mode < 3.5) { (*q).pos = goal; (*q).vel = (*q).ride; alert = smoothstep(-0.22, 0.0, clock); going = v; }
  else if (mode > 0.5) {
    let at = (*q).pos - (*q).vel * h; let home = lm_place(U.boundsA[0].xyz); let R = U.boundsA[0].w; let place = lm_unrotate(U.quat, at - home) / L; let pace = P.speed * L * (0.75 + 0.5 * s.rnd.x);
    let settling = smoothstep(0.25, 1.5, clock); let join = P.flock * select(settling, 1.0, mode > 3.5) * select(1.0, 0.0, mode == 2.0 || mode == 3.0);
    let wander = lm_noise3(place * 1.5 + vec3f(s.seed * 40.0, t * 0.45, 0.0)) * 2.4; let stray = normalize(place + 1e-4) * max(length(place) - 1.5 * R, 0.0);
    var want = wander * (1.0 - 0.72 * join) - stray * 1.5; if (join > 0.0) { want += lm_turn(wing_stream(place, s.rnd, t)) * join; }
    var force = (want * pace * select(1.0, 0.4, mode == 2.0) - v) * mix(1.5, 3.0, join) + s.force * select(0.4, 1.0, mode == 2.0);
    if (paper) { // a falling sheet slips along its own plane, stalls and slips the other way
      let face = lm_rotate(turn, vec3f(0.0, 0.0, 1.0)); force += (vec3f(0.0, -0.55, 0.0) * L - face * dot(v, face) * 3.2) * (1.0 - 0.6 * join); }
    if (mode > 3.5 && clock > 0.0) {
      // home: slowly at first, along a curve, from above the surface; then ever firmer until it stands
      let x = clock / max(P.landing * 0.62, 0.05); let gap = goal - at; let d = length(gap); let firm = select(mix(0.9, 8.5, lm_sat(x) * lm_sat(x)) + 6.0 * max(x - 1.0, 0.0), 7.0, d < 3.0 * unit && x > 0.4); let aim = goal + n * unit * 3.0 * smoothstep(1.0, 7.0, d / unit);
      let pull = firm * firm * (aim - at) - 1.9 * firm * (v - (*q).ride) + cross(normalize(gap + 1e-5), vec3f(0.0, 1.0, 0.0)) * min(d, L) * 1.6 * (1.0 - lm_sat(x));
      force = mix(force, pull, smoothstep(0.0, 0.35, x)); near = (1.0 - smoothstep(1.5, 9.0, d / unit)) * lm_sat(x * 3.0); brake = near * smoothstep(0.1, 2.5, d / unit);
      if (d < 0.22 * unit || x > 2.6) { mode = 0.0; clock = 0.0; pose.z = -0.12; }
    }
    v += force * h; let top = pace * select(4.5, 40.0, mode == 1.0 && clock < 1.4); v *= min(1.0, top / max(length(v), 1e-5));
    (*q).pos = at + v * h; (*q).vel = v; going = v; lean = (v - before) / h / L; fly = 1.0;
    if (mode < 0.5) { (*q).vel = mix((*q).ride, v, 0.4); }
    free = select(0.94 * max(1.0 - near, smoothstep(0.4, 2.2, distance((*q).pos, goal) / unit)), s.free * (1.0 - 4.0 * h), mode == 2.0) * select(1.0, 0.0, mode < 0.5);
  } else { v = (*q).vel; free = select(0.0, (*q).free, (*q).free > 0.0 && s.free <= 0.02); }
  (*q).free = select(free, 0.0, reset); if (mode > 0.5) { (*q).away = max((*q).away, smoothstep(1.0, 2.5, distance((*q).pos, goal) / unit)); }

  // ---- which way they face: along the path, banked into the turn; feet towards the form when they arrive
  let speed = length(going) / L; let ahead = normalize(going + vec3f(0.0, 1e-4, 0.0) + lm_rotate(turn, vec3f(0.0, 0.02, 0.0)) * L * 0.1); var toward = rest;
  if (fly > 0.001) {
    var side = lean - ahead * dot(lean, ahead); side *= min(1.0, 2.2 / max(length(side), 1e-4)); let over = P.tilt * PI * 0.4; let sky = normalize(mix(vec3f(0.0, 1.0, 0.0), lm_turn(vec3f(0.0, cos(over), sin(over))), step(1e-3, P.tilt)) + side * 0.42 + (s.rnd.yzx - 0.5) * 0.95);
    var course = rest; // where the river stands up they fly with their backs to the front, so that open wings are seen and not edges
    if (paper) { let spin = lm_noise3(vec3f(t * 0.5, s.seed * 60.0, 0.0)) * 2.2 + (s.rnd.xyz - 0.5) * 2.6; course = normalize(lm_qmul(lm_qaxis(normalize(spin + 1e-4), length(spin) * h * (0.5 + 1.2 * min(speed, 1.6)) * 14.0), turn)); }
    else if (swims) { let level = normalize(ahead + vec3f(0.0, -0.25 * ahead.y, 0.0)); course = lm_frame(level, cross(normalize(vec3f(0.0, 1.0, 0.0) + side * 0.15), level)); }
    else { let up = normalize(sky - ahead * dot(sky, ahead) * 0.9 + 1e-4); let nose = select(0.32, 0.12, kind == 4); course = lm_frame(normalize(ahead + up * nose), up); }
    let stand = lm_qmul(rest, lm_qaxis(vec3f(1.0, 0.0, 0.0), select(0.75, 0.25, paper || swims) * brake)); toward = lm_qlerp(course, stand, near); if (mode < 0.5) { toward = lm_qlerp(rest, course, led); }
  }
  let pull = select(mix(10.0, 13.0, near), 7.0, mode < 0.5 && led < 0.01); turn = lm_qlerp(turn, toward, select(1.0 - exp(-h * pull), 1.0, reset)); (*q).quat = turn;

  // ---- wings: every one has its own rate, rests between beats, and beats hardest when it climbs or brakes
  let own = (0.78 + 0.44 * s.rnd.z); let gust = smoothstep(-0.28, 0.12, lm_noise(vec3f(t * 0.75, s.seed * 90.0, 3.0))); let climb = lm_sat(0.5 + 0.9 * going.y / (L * max(P.speed, 0.1)));
  var beat = P.flap * own * select(select(1.0, 1.35, near > 0.2), 0.8 + 0.35 * speed, swims); var vigour = select(mix(0.42, 1.0, gust) * mix(0.75, 1.0, climb), 1.0, near > 0.2);
  let quick = smoothstep(0.93, 0.95, fract(t * 0.11 * own + s.seed * 7.0)) * (1.0 - smoothstep(0.98, 1.0, fract(t * 0.11 * own + s.seed * 7.0))); // a flick of the wings at rest
  let idle = P.flutter * (0.10 + 0.75 * quick); let calm = mix(0.32, 0.8, quick) * P.flap * own * select(0.8, 1.2, swims);
  let away = max(fly, alert); beat = mix(calm, beat, away); vigour = mix(idle, vigour, away);
  pose.x += (beat - pose.x) * (1.0 - exp(-h * 9.0)); pose.y += (vigour - pose.y) * (1.0 - exp(-h * select(5.0, 12.0, vigour > pose.y)));
  let opened = P.open * (0.72 + 0.56 * s.rnd.z) + P.flutter * 0.13 * sin(t * (0.7 + 0.8 * s.rnd.w) + s.rnd.y * TAU) + 0.35 * lm_sat((*q).heat) * (1.0 - P.open); pose.z += (mix(opened, 0.72, away) - pose.z) * (1.0 - exp(-h * select(2.6, 9.0, away > 0.5)));
  if (reset) { pose = vec4f(beat, vigour, opened, 0.0); }
  (*q).spare += h * TAU * pose.x; if ((*q).spare > TAU * 600.0) { (*q).spare -= TAU * 600.0; }
  (*q).spare2 += (fly - (*q).spare2) * (1.0 - exp(-h * select(7.0, 15.0, fly > (*q).spare2)));
  // the edge this one sits at, seen from where it sits now
  let second = (*q).morph > 0.5; let far = select(lm_a[s.id].crease, lm_b[s.id].crease, second) >> 16u; var crease = vec4f(0.0, 0.0, 9.0, 0.0);
  if (far > 0u && fly < 0.5) {
    let a = f32(select(lm_a[s.id].crease, lm_b[s.id].crease, second) & 0xffffu) / 65535.0 * TAU; let to = lm_unrotate(turn, normalize(cross(tip, n)) * cos(a) + tip * sin(a)); let l = length(to.xy);
    if (l > 0.3) { crease = vec4f(to.xy / l, f32(far - 1u) / 65534.0 * ${CREASE_FAR.toFixed(3)} * U.boundsA[0].w * L / unit, 0.0); }
  }
  lm_extraOut[i + 3u] = crease;
  pose.w = mode + clamp((*q).free, 0.0, 0.95); lm_extraOut[i] = turn; lm_extraOut[i + 1u] = vec4f(v, clock); lm_extraOut[i + 2u] = pose;
}
`;
