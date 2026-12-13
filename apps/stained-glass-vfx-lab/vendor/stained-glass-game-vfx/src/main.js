// Rose Window: a fight in a Gothic hall at night. The golem wakes and brings both fists down on the dais; the
// stone splits and a wave of rock spikes tears up the floor toward the mage. She throws up a shield of glass, a
// rose window that builds itself in front of her; three spikes lance into it and it cracks, but holds. She tears
// it apart, the blast breaks the spikes, and its pieces lock into a stained-glass sword taller than the arches.
// In slow motion it comes down: a crescent of light runs down the nave, splitting the floor, and cuts the golem in
// two. The sword bursts into shards that stream into every window, and the hall fills with colour.
// Everything is a function of one clock (stage.js): the viewer's `t`, and the fight's own `pt(t)`, which stops on
// the heavy hits and slows through the swing. The camera and the sound follow the viewer; everything else the fight.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, pass, uniform, renderOutput, vec2, vec3, vec4, float, convertToTexture, mix, screenUV, positionWorld } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { createFloor, nightSky, noiseTexture } from './floor.js';
import { makeNoise3D } from './noise3d.js';
import { createMotes } from './motes.js';
import { createWindows } from './windows.js';
import { createHall } from './hall.js';
import { createShafts } from './shafts.js';
import { createCast } from './cast.js';
import { createAudio } from './audio.js';
import { loader } from './ta-loader.js';
import { createBursts, createFlashes, createShockRings, createDebris } from './fight.js';
import { createSpikes, floorMarks } from './rocks.js';
import { createDust } from './dust.js';
import { fracture, createShards } from './shards.js';
import { createSword, createSmear, createCrescent } from './sword.js';
import { createCleave } from './cleave.js';
import { W, B, pt, PLACE, SHIELD, SWORD, HALL, MOON as MOON_ARR, sat, ease, spikePlan, windowFill, roseFill } from './stage.js';
import { LAB, applyLabEffects } from './lab-integration.js';

const q = new URLSearchParams(location.search);
const manual = q.has('manual');
const $ = (id) => document.getElementById(id);
if (manual) $('ta-loader')?.remove();          // the stepped tools drive the page themselves: no loader, no Enter
$('yr').textContent = String(new Date().getFullYear());
loader.progress(0.05);

const canvas = $('stage');
const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: q.has('webgl') });
await renderer.init();
loader.progress(0.15);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 220);
const uTime = uniform(0);                     // the fight's clock
const noise = noiseTexture();
const noise3 = makeNoise3D(64);
const grain = new THREE.TextureLoader().load('./tex/stone_diff.jpg');
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.colorSpace = THREE.SRGBColorSpace;
grain.anisotropy = 8;
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const R0 = rng(424242);
const rand = (a, b) => a + (b - a) * R0();
const DEBUG = { raw: false };
const floorAt = (x, z) => (Math.abs(x) < 5.1 ? (z < -10.8 ? 0.6 : z < -10.2 ? 0.4 : z < -9.6 ? 0.2 : 0) : 0);

// ---- the night outside: sky (seen through the windows) and the moon
const MOON = new THREE.Vector3(...MOON_ARR).normalize();
const sky = nightSky(MOON);
scene.background = sky;
scene.environment = sky;
scene.environmentIntensity = 0.5;

// ---- the hall's glass (drawn into textures first: everything else reads them)
const windows = createWindows(renderer, { moonDir: MOON, time: uTime });
scene.add(windows.glassL, windows.glassR, windows.roseMesh);

// ---- the two characters (placed first: the fight is planned round where they stand)
const cast = await createCast({ tint: windows.tintAt, roseTex: windows.rtRose.texture, time: uTime });
loader.progress(0.5);
const MAGE = new THREE.Vector3(...PLACE.mage), GOLEM = new THREE.Vector3(...PLACE.golem);
cast.mage.holder.position.copy(MAGE);
cast.mage.holder.rotation.y = Math.atan2(GOLEM.x - MAGE.x, GOLEM.z - MAGE.z);
cast.golem.holder.position.copy(GOLEM);
cast.golem.holder.rotation.y = Math.atan2(MAGE.x - GOLEM.x, MAGE.z - GOLEM.z);
scene.add(cast.mage.holder, cast.golem.holder);
const UP = new THREE.Vector3(0, 1, 0);
const GAHEAD = new THREE.Vector3(Math.sin(cast.golem.holder.rotation.y), 0, Math.cos(cast.golem.holder.rotation.y));
const FWD = new THREE.Vector3().subVectors(GOLEM, MAGE).setY(0).normalize();        // from her toward him
const BACK = FWD.clone().negate();
const RIGHT = new THREE.Vector3().crossVectors(FWD, UP).normalize();                  // her right hand

cast.mage.track = [
  { clip: 'Idle', at: -10, loop: true },
  { clip: 'Combat_Stance', at: B.slam + 0.05, fade: 0.25, loop: true },            // the slam: on guard
  { clip: 'mage_soell_cast_3', at: B.shield0 - 0.35, from: 0.35, speed: 0.9, fade: 0.2 },  // both hands thrust out: the shield
  { clip: 'Charged_Spell_Cast', at: B.shatter - 0.12, from: 0.12, fade: 0.12 },    // arms flung wide: she tears it apart
  { clip: 'Charged_Ground_Slam', at: B.sword0 - 0.15, from: 0.15, speed: 1.4 / (B.swing0 - B.sword0 + 0.15), fade: 0.3 }, // her arm up: the sword
  { clip: 'Charged_Ground_Slam', at: B.swing0, from: 1.55, fade: 0.04 },           // and down
  { clip: 'Combat_Stance', at: B.swing1 + 1.2, fade: 0.6, loop: true },
  { clip: 'Idle', at: B.swing1 + 3.0, fade: 1.0, loop: true },
];
cast.golem.track = [
  { clip: 'Idle', at: -10, loop: true, speed: 0.3 },                                // asleep on its feet
  { clip: 'Cheer_with_Both_Hands_Up', at: B.raise, from: 0.05, speed: 0.78, fade: 0.35 }, // both fists come up
  { clip: 'Zombie_Scream', at: B.slam - 0.09, from: 1.3, speed: 0.15, fade: 0.09 },  // and come down
  { clip: 'Idle', at: B.slam + 1.6, from: 0.0, speed: 0.18, fade: 0.8 },
  { clip: 'Cheer_with_Both_Hands_Up', at: B.sword1, from: 0.0, speed: 0.5, fade: 0.5 },  // fists up again: it never lands
];

// ---- the beats that move the characters (pure functions of the fight's clock)
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const gHands = new THREE.Vector3(), mHands = new THREE.Vector3(), gChest = new THREE.Vector3(), mHead = new THREE.Vector3();
// her shield takes the lances: she is pushed back a little each time
const pushAt = (p) => { let s = 0; for (const h of B.hits) { const a = p - h; if (a > 0) s += 0.09 * (1 - Math.exp(-a * 14)); } return s; };
function posed(p) {
  cast.pose(cast.mage, p);
  cast.pose(cast.golem, p);
  cast.mage.holder.position.copy(MAGE).addScaledVector(FWD, -pushAt(p));
  const gb = cast.golem.bones, mb = cast.mage.bones;
  if (!DEBUG.raw) {
    // asleep with its head down until it wakes
    const sleep = 1 - ease((p - B.wake) / 0.5);
    if (gb.Head) gb.Head.rotateX(0.5 * sleep);
    if (gb.Spine2) gb.Spine2.rotateX(0.14 * sleep);
    // the slam: the body throws itself into it, then rebounds
    const as = p - B.slam;
    if (as > -0.12 && as < 1.2) {
      const k = as < 0 ? ease((as + 0.12) / 0.12) : Math.exp(-as * 2.2);
      if (gb.Spine) gb.Spine.rotateX(0.25 * k);
      if (gb.Spine1) gb.Spine1.rotateX(0.2 * k);
    }
    // each lance into the shield jolts her
    for (const h of B.hits) {
      const a = p - h;
      if (a <= 0 || a > 0.8) continue;
      const k = Math.min(1, a / 0.03) * Math.exp(-a * 7) * Math.cos(a * 12);
      if (mb.Spine1) mb.Spine1.rotateX(-0.12 * k);
      if (mb.Head) mb.Head.rotateX(-0.1 * k);
    }
  }
  cast.mage.holder.updateMatrixWorld(true);
  cast.golem.holder.updateMatrixWorld(true);
  gb.LeftHand.getWorldPosition(v1); gb.RightHand.getWorldPosition(v2); gHands.addVectors(v1, v2).multiplyScalar(0.5);
  mb.LeftHand.getWorldPosition(v1); mb.RightHand.getWorldPosition(v2); mHands.addVectors(v1, v2).multiplyScalar(0.5);
  gb.Spine2.getWorldPosition(gChest);
  mb.Head.getWorldPosition(mHead);
}

// ================================================================ the shield
// its frame: in front of her, facing her (local x her right, y up, z toward her), pushed back with her
const SH_C = MAGE.clone().addScaledVector(FWD, SHIELD.ahead).setY(SHIELD.y);
const SH_Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(RIGHT, UP, BACK));
const shieldCentre = (p, out = new THREE.Vector3()) => out.copy(SH_C).addScaledVector(FWD, -pushAt(p));
const shieldPoint = (x, y, out = new THREE.Vector3()) => out.copy(SH_C).addScaledVector(RIGHT, x).addScaledVector(UP, y);

// ================================================================ the sword
// a plane for the swing: it runs down the nave and leans 35 degrees over to her right, so the cut is diagonal
const LEAN = 35 * Math.PI / 180;
const E = UP.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(RIGHT, Math.sin(LEAN)).normalize();
const NS = new THREE.Vector3().crossVectors(FWD, E).normalize();
const PHI0 = 100 * Math.PI / 180, PHI1 = -13 * Math.PI / 180;
const swingS = (p) => Math.pow(sat((p - B.swing0) / (B.swing1 - B.swing0)), 2.2);
const HOVER = new THREE.Vector3(...SWORD.hilt);
// where the sword's guard is, which way its blade points, and the way its flat faces (fight clock)
function swordFrame(p, out) {
  const base = v1.copy(MAGE).addScaledVector(FWD, -pushAt(p));
  const rise = 1 - ease((p - B.sword0) / (B.sword1 - B.sword0 + 0.2));
  const s = swingS(p);
  out.hilt.copy(base).addScaledVector(RIGHT, 0.3 - 0.45 * s).addScaledVector(UP, HOVER.y - 0.55 * rise - 1.45 * s + 0.04 * Math.sin(p * 2.1) * (1 - s))
    .addScaledVector(FWD, -0.15 + 0.9 * s);
  const phi = PHI0 + (PHI1 - PHI0) * s + 0.03 * Math.sin(p * 1.7) * (1 - s);
  out.dir.copy(FWD).multiplyScalar(Math.cos(phi)).addScaledVector(E, Math.sin(phi)).normalize();
  out.face.copy(NS);
  out.across.crossVectors(out.dir, out.face).normalize();
  return out;
}
const SF = { hilt: new THREE.Vector3(), dir: new THREE.Vector3(), face: new THREE.Vector3(), across: new THREE.Vector3() };
const swordPoint = (p, along, out, across = 0) => { swordFrame(p, SF); return out.copy(SF.hilt).addScaledVector(SF.dir, along * SWORD.len).addScaledVector(SF.across, across * SWORD.wide / 2); };
const mBasis = new THREE.Matrix4();
const swordQuat = (p, out) => { swordFrame(p, SF); return out.setFromRotationMatrix(mBasis.makeBasis(SF.across, SF.dir, SF.face)); };

// ================================================================ the cut: where the crescent goes and where it parts him
posed(B.slashHit);
const CUT_AT = gChest.clone().addScaledVector(UP, 0.12);
const CUT_N = NS.clone().multiplyScalar(NS.y < 0 ? -1 : 1);                  // the upper side
const C0 = swordPoint(B.slashGo, 0.55, new THREE.Vector3());
const cleave = createCleave({ golem: cast.golem, plane: { point: CUT_AT, normal: CUT_N }, cutAt: B.slashHit, time: uTime, tint: windows.tintAt, floorAt });
scene.add(cleave.upper, cleave.lower);
const LANDS = cleave.firstContact ?? B.topLands;
const landC = new THREE.Vector3(), landQ = new THREE.Quaternion();
cleave.upperAt(LANDS + 0.05, landC, landQ);
const slashAt = (p, out) => out.lerpVectors(C0, CUT_AT, (p - B.slashGo) / (B.slashHit - B.slashGo));
// the crescent's low end drags along the floor: where it touches, a little to her left of its path
const floorUnder = (c) => { const k = c.y / Math.max(0.2, E.y); return new THREE.Vector3(c.x - E.x * k, 0, c.z - E.z * k); };
const TR0 = floorUnder(C0), TR1 = floorUnder(CUT_AT.clone().setY(CUT_AT.y - 0.6));

// ================================================================ the spike wave
posed(B.slam);
const SLAM_AT = new THREE.Vector3(gHands.x, 0.6, gHands.z).addScaledVector(GAHEAD, 0.15);
const PLAN = spikePlan();
const SPIKES = [];
for (const s of PLAN) {
  const toHer = new THREE.Vector3(MAGE.x - s.x, 0, MAGE.z - s.z).normalize();
  const side = new THREE.Vector3(toHer.z, 0, -toHer.x);
  const crumble = B.shatter + 0.04 + (W.nSpikes - 1 - s.i) * 0.045;
  const lean = (dirH, a) => dirH.clone().multiplyScalar(Math.sin(a)).addScaledVector(UP, Math.cos(a)).normalize();
  const main = toHer.clone().applyAxisAngle(UP, s.yaw * 0.5);
  SPIKES.push({ x: s.x, z: s.z, t: s.t, h: s.h, r: 0.12 + 0.1 * s.h, dir: lean(main, s.lean).toArray(), crumble, wave: s.i, main: true });
  for (const sgn of [-1, 1]) {
    const o = side.clone().multiplyScalar(sgn * (0.28 + 0.12 * R0())).addScaledVector(toHer, -0.12 * R0());
    const out = side.clone().multiplyScalar(sgn).addScaledVector(toHer, 0.4 + 0.3 * R0()).normalize();
    const h = s.h * (0.42 + 0.22 * R0());
    SPIKES.push({ x: s.x + o.x, z: s.z + o.z, t: s.t + 0.02 + 0.03 * R0(), h, r: 0.1 + 0.1 * h, dir: lean(out, 0.55 + 0.3 * R0()).toArray(), crumble: crumble + 0.03, wave: s.i });
  }
}
// the lances: out of the floor in front of the shield, each tip arriving at its point on the glass at its hit
const LANCES = SHIELD.hits.map(([hx, hy], k) => {
  const tip = shieldPoint(hx, hy).addScaledVector(FWD, 0.02 - pushAt(B.hits[k]));
  const base = tip.clone().addScaledVector(FWD, 2.3 + 0.2 * k).addScaledVector(RIGHT, hx * 0.9).setY(-0.04);
  const axis = tip.clone().sub(base);
  const s = { x: base.x, z: base.z, t: B.hits[k] - 0.06, h: axis.length() + 0.04, r: 0.24, dir: axis.normalize().toArray(), crumble: B.shatter + 0.02, lance: k, tip };
  SPIKES.push(s);
  return s;
});
const spikes = createSpikes(SPIKES, { noiseTex: noise3 });
scene.add(...spikes.meshes);

// ---- the floor's wounds (fight clock): the slam's crater, one under every cluster and lance, the crack running
// ahead of the wave, the trench the crescent cuts, where the upper half lands
const lastWave = PLAN[PLAN.length - 1];
const crackSpeed = Math.hypot(lastWave.x - SLAM_AT.x, lastWave.z - SLAM_AT.z) / (lastWave.t - B.slam - 0.05);
const slashSpeed = TR0.distanceTo(TR1) / (B.slashHit - B.slashGo);
const CRATERS = [{ x: SLAM_AT.x, z: SLAM_AT.z, t: B.slam, r: 1.25 }, ...PLAN.map((s) => ({ x: s.x, z: s.z, t: s.t, r: 0.3 + 0.17 * s.h })),
  ...LANCES.map((s) => ({ x: s.x, z: s.z, t: s.t, r: 0.55 })), { x: landC.x, z: landC.z, t: LANDS, r: 0.9 }];
const LINES = [
  { a: [SLAM_AT.x, SLAM_AT.z], b: [lastWave.x, lastWave.z], t: B.slam, speed: crackSpeed, w: 0.08, cool: 0.9 },
  { a: [TR0.x, TR0.z], b: [TR1.x, TR1.z], t: B.slashGo, speed: slashSpeed, w: 0.3, cool: 1.8 },
];
const marks = floorMarks(CRATERS, LINES, uTime, noise3);

// ---- the hall itself (its dais carries the marks too)
const hall = await createHall({ grain, noiseTex: noise, tint: windows.tintAt, time: uTime, marks });
loader.progress(0.7);
scene.add(hall.group, hall.flames, ...hall.lights);
const floorMk = marks.at(positionWorld);
const ground = createFloor({ tint: windows.tintAt, noiseTex: noise, extra: (wp, color) => marks.glow(floorMk, color), shade: () => marks.shade(floorMk) });
scene.add(ground.mesh);

// ---- the moon gets in only through the openings; it throws everyone's shadow across the nave
const moon = new THREE.DirectionalLight(0xa9bbff, 2.1);
moon.position.copy(MOON).multiplyScalar(40).add(new THREE.Vector3(0, 5, -2));
moon.target.position.set(0, 5, -2);
moon.castShadow = true;
moon.shadow.mapSize.set(3072, 3072);
Object.assign(moon.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 8, far: 80 });
moon.shadow.bias = -0.0004;
moon.shadow.normalBias = 0.035;
moon.shadow.autoUpdate = false;
const hemi = new THREE.HemisphereLight(0x223154, 0x0b0907, 0.32);
scene.add(moon, moon.target, hemi);
const bounce = new THREE.PointLight(0x7f95cc, 9, 0, 2);
bounce.position.set(0.5, 1.2, 0.5);
scene.add(bounce);
// light the fight carries
const slamLight = new THREE.PointLight(0xff7a30, 0, 0, 2);
slamLight.position.copy(SLAM_AT).add(new THREE.Vector3(0, 0.5, 0)).addScaledVector(GAHEAD, 0.6);
const waveLight = new THREE.PointLight(0xff8a3a, 0, 0, 2);
const shieldLight = new THREE.PointLight(0xbfd4ff, 0, 0, 2);
const swordLights = [new THREE.PointLight(0xffa040, 0, 0, 2), new THREE.PointLight(0x7a6cff, 0, 0, 2)];
const slashLight = new THREE.PointLight(0xfff2e0, 0, 0, 2);
const cutLight = new THREE.PointLight(0xff6a20, 0, 0, 2);
const roseLights = [new THREE.PointLight(0xffc560, 0, 0, 2), new THREE.PointLight(0xff4070, 0, 0, 2), new THREE.PointLight(0x5070ff, 0, 0, 2)];
roseLights.forEach((l, i) => l.position.set((i - 1) * 2.2, 9.6 - Math.abs(i - 1) * 1.2, -13.3));
scene.add(slamLight, waveLight, shieldLight, ...swordLights, slashLight, cutLight, ...roseLights);

// ---- dust in the moonlight
const motes = createMotes({
  count: 2600, box: [[-5.9, 0.05, -13.8], [5.9, 10.5, 9.5]], time: uTime,
  airLight: (wp) => { const th = windows.through(wp); return th.tint.mul(th.open).mul(vec3(0.55, 0.62, 0.85)).mul(0.9); },
});
scene.add(motes.mesh);

// ================================================================ the glass: shield, sword, shards
const CELLS = fracture(SHIELD.r, 150, 11);
const NP = CELLS.length;
const sword = createSword({ len: SWORD.len, wide: SWORD.wide, roseTex: windows.rtRose.texture });
scene.add(sword.group);
const smear = createSmear();
const crescent = createCrescent({ height: 3.0, depth: 1.3, thick: 1.0 });
scene.add(smear.mesh, crescent.group, crescent.edge);
const shards = createShards({ cells: CELLS, R: SHIELD.r, roseTex: windows.rtRose.texture, time: uTime, hits: SHIELD.hits.map(([x, y], k) => ({ x, y, t: B.hits[k] })) });
scene.add(shards.mesh);

// every piece's story, decided now
posed(B.shield0 + 0.06);
const HANDS0 = mHands.clone().addScaledVector(FWD, 0.2);
const flashes = [], bursts = [], dust = [], rings = [], slabs = [], rocks = [];
const TARGETS = [];
for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 5; i++) TARGETS.push({ side, i, at: windowFill(side, i) });
TARGETS.push({ rose: true, at: roseFill() });
const PIECES = CELLS.map((cell, i) => {
  const [cx, cy] = cell.c, d = Math.hypot(cx, cy);
  const arrive = B.shield0 + 0.3 + (B.shield1 - B.shield0 - 0.3) * Math.pow(d / SHIELD.r, 0.9) + rand(-0.02, 0.02);
  const fly = rand(0.2, 0.3);
  const qr = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)));
  let spall = null;
  SHIELD.hits.forEach(([hx, hy], k) => { if (!spall && Math.hypot(cx - hx, cy - hy) < 0.2) spall = { k, t: B.hits[k] }; });
  // the pieces round a strike buckle (they stay tilted)
  let buckle = null;
  SHIELD.hits.forEach(([hx, hy], k) => {
    const dd = Math.hypot(cx - hx, cy - hy);
    if (!buckle && dd < 0.55) {
      const ax = new THREE.Vector3(rand(-1, 1), rand(-1, 1), 0).normalize();
      buckle = { t: B.hits[k], q: new THREE.Quaternion().setFromAxisAngle(ax, 0.15 * (1 - dd / 0.55) + 0.03), dz: 0.04 * (1 - dd / 0.55) };
    }
  });
  const radial = new THREE.Vector3().addScaledVector(RIGHT, cx).addScaledVector(UP, cy).normalize();
  const burstV = radial.clone().multiplyScalar(rand(2.5, 5.5)).addScaledVector(UP, rand(1.0, 2.6)).addScaledVector(BACK, rand(-1.2, 0.8));
  const spin = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(7, 15));
  return { i, cx, cy, d, arrive, launch: arrive - fly, qr, spall, buckle, burstV, spin, size: cell.size };
});
// the sword's slots, filled from the guard to the tip, and where each piece flies at the end
const KEEP = PIECES.filter((pc) => !pc.spall);
KEEP.forEach((pc) => { pc.key = pc.d + rand(0, 0.35); });
KEEP.sort((a, b) => a.key - b.key);
KEEP.forEach((pc, k) => {
  pc.along = 0.04 + 0.94 * (k / (KEEP.length - 1));
  pc.across = rand(-0.62, 0.62);
  pc.toSword = B.sword0 + 0.12 + (B.sword1 - B.sword0 - 0.2) * pc.along + rand(-0.02, 0.02);
  const tg = TARGETS[k % TARGETS.length];
  pc.target = tg;
  if (tg.rose) {
    const a = rand(0, Math.PI * 2), r = 2.6 * Math.sqrt(R0());
    pc.dest = new THREE.Vector3(HALL.rose[0] + Math.cos(a) * r, HALL.rose[1] + Math.sin(a) * r, HALL.roseZ + 0.1);
    pc.destN = new THREE.Vector3(0, 0, 1);
  } else {
    pc.dest = new THREE.Vector3(tg.side * (HALL.glassX - 0.05), rand(3.1, 7.6), HALL.BAYS[tg.i] + (R0() < 0.5 ? -0.58 : 0.58) + rand(-0.3, 0.3));
    pc.destN = new THREE.Vector3(-tg.side, 0, 0);
  }
  pc.lands = tg.at + rand(-0.1, 0.22);
});
const FIRST_SLOT = Math.min(...KEEP.map((pc) => pc.toSword)), LAST_SLOT = Math.max(...KEEP.map((pc) => pc.toSword));
// precomputed: where each piece sits at the moments its path changes
const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
const slotOnShield = (pc, p, out) => shieldCentre(p, out).addScaledVector(RIGHT, pc.cx).addScaledVector(UP, pc.cy);
for (const pc of PIECES) {
  pc.atShatter = slotOnShield(pc, B.shatter, new THREE.Vector3());
  if (pc.buckle) pc.atShatter.addScaledVector(BACK, pc.buckle.dz);
  if (pc.spall) {
    // knocked out of the shield toward her, falling to the floor: a path worked out once (bounces, then lying flat)
    const p0 = slotOnShield(pc, pc.spall.t, new THREE.Vector3());
    const vel = BACK.clone().multiplyScalar(rand(1.5, 3.2)).add(new THREE.Vector3(rand(-1.2, 1.2), rand(0.3, 1.8), rand(-0.5, 0.5)));
    const HZ = 120, steps = Math.ceil((B.end - pc.spall.t) * HZ) + 2;
    const P = new Float32Array(steps * 3), Rq = new Float32Array(steps * 4);
    const pos = p0.clone(), q0 = SH_Q.clone(), w = pc.spin.clone();
    for (let s = 0; s < steps; s++) {
      P.set([pos.x, pos.y, pos.z], s * 3); Rq.set([q0.x, q0.y, q0.z, q0.w], s * 4);
      const dt = 1 / HZ;
      vel.y -= 9.8 * dt;
      pos.addScaledVector(vel, dt);
      const dq = new THREE.Quaternion(w.x * dt * 0.5, w.y * dt * 0.5, w.z * dt * 0.5, 0).multiply(q0);
      q0.set(q0.x + dq.x, q0.y + dq.y, q0.z + dq.z, q0.w + dq.w).normalize();
      if (pos.y < 0.016) {
        pos.y = 0.016;
        if (vel.y < 0) { vel.y = -vel.y * 0.25; vel.x *= 0.5; vel.z *= 0.5; w.multiplyScalar(0.4); }
        if (Math.abs(vel.y) < 0.3) {
          vel.set(vel.x * 0.85, 0, vel.z * 0.85); w.multiplyScalar(0.7);
          // lie flat: turn so the face points up or down
          const nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(q0);
          const want = new THREE.Quaternion().setFromUnitVectors(nrm, new THREE.Vector3(0, Math.sign(nrm.y) || 1, 0)).multiply(q0);
          q0.slerp(want, 0.15);
        }
      }
    }
    pc.path = { P, Rq, HZ, steps };
  } else {
    // where the burst has thrown it when it starts for the sword
    const tau = B.sword0 - B.shatter;
    pc.atSword0 = pc.atShatter.clone().addScaledVector(pc.burstV, (1 - Math.exp(-3 * tau)) / 3).add(new THREE.Vector3(0, -0.5 * 2.5 * tau * tau, 0));
    pc.qSword0 = SH_Q.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(pc.spin.clone().normalize(), pc.spin.length() * 0.35));
    pc.slot = swordPoint(pc.toSword, pc.along, new THREE.Vector3(), pc.across).addScaledVector(NS, 0.045);
    pc.slotQ = swordQuat(pc.toSword, new THREE.Quaternion());
    swordFrame(pc.toSword, SF);
    pc.axisAt = SF.hilt.clone(); pc.axis = SF.dir.clone();
    // where it bursts from at the end
    pc.atBurst = swordPoint(B.burst, pc.along, new THREE.Vector3(), pc.across);
    const out = new THREE.Vector3().crossVectors(SF.dir, UP).normalize().multiplyScalar(R0() < 0.5 ? -1 : 1).add(new THREE.Vector3(rand(-0.5, 0.5), rand(0.4, 1.4), rand(-0.5, 0.5))).normalize();
    pc.p1 = pc.atBurst.clone().addScaledVector(out, rand(1.5, 3.2));
    pc.p2 = pc.dest.clone().addScaledVector(pc.destN, rand(1.6, 3.2)).add(new THREE.Vector3(0, rand(0.5, 2.0), 0));
    bursts.push({ at: pc.dest.clone().addScaledVector(pc.destN, 0.05).toArray(), t: pc.lands, n: 6, speed: [0.6, 2.2], up: 0.2, life: [0.3, 0.7], kind: 1, color: [1, 0.92, 0.75], dir: pc.destN.toArray(), spread: 1.3 });
  }
}
const bez = (a, b, c, d, s, out) => { const u = 1 - s; return out.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * s).addScaledVector(c, 3 * u * s * s).addScaledVector(d, s * s * s); };
const qSpin = new THREE.Quaternion(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
const HITGLOW = { v: 0 };
for (const pc of PIECES) pc.near = Math.exp(-pc.d * 0.6);
// one piece at a fight time: position, turn, size, glow
function pieceAt(pc, p, T) {
  T.s = 0; T.glow = 0;
  if (p < pc.launch) return;
  const hitFlash = HITGLOW.v * pc.near;
  if (p < pc.arrive) {
    // out of her hands, curving out and in to its place
    const s = ease((p - pc.launch) / (pc.arrive - pc.launch));
    const slot = slotOnShield(pc, pc.arrive, tmpV);
    const mid = tmpV2.lerpVectors(HANDS0, slot, 0.5).addScaledVector(RIGHT, pc.cx * 0.9).addScaledVector(UP, pc.cy * 0.9 + 0.2).addScaledVector(FWD, -0.3);
    const u = 1 - s;
    T.pos.set(0, 0, 0).addScaledVector(HANDS0, u * u).addScaledVector(mid, 2 * u * s).addScaledVector(slot, s * s);
    T.q.slerpQuaternions(pc.qr, SH_Q, s);
    T.s = 0.35 + 0.65 * s; T.glow = 3.0 - 1.2 * s;
    return;
  }
  if (pc.spall && p >= pc.spall.t) {
    const a = (p - pc.spall.t) * pc.path.HZ, k = Math.min(pc.path.steps - 2, Math.floor(a)), f = Math.min(1, a - k);
    T.pos.fromArray(pc.path.P, k * 3).lerp(tmpV.fromArray(pc.path.P, k * 3 + 3), f);
    T.q.fromArray(pc.path.Rq, k * 4).slerp(tmpQ.fromArray(pc.path.Rq, k * 4 + 4), f);
    T.s = 1; T.glow = 0.35 + 2.5 * Math.exp(-(p - pc.spall.t) * 4);
    return;
  }
  if (p < B.shatter) {
    slotOnShield(pc, p, T.pos);
    // the glass ripples from every strike
    let dz = 0;
    for (let k = 0; k < SHIELD.hits.length; k++) {
      const a = p - B.hits[k];
      if (a <= 0) continue;
      const dd = Math.hypot(pc.cx - SHIELD.hits[k][0], pc.cy - SHIELD.hits[k][1]);
      dz += 0.06 * Math.exp(-a * 7) * Math.sin(30 * a - 18 * dd) * Math.exp(-dd * 1.8);
    }
    T.q.copy(SH_Q);
    if (pc.buckle && p > pc.buckle.t) { dz += pc.buckle.dz * ease((p - pc.buckle.t) / 0.05); T.q.multiply(tmpQ.identity().slerp(pc.buckle.q, ease((p - pc.buckle.t) / 0.05))); }
    T.pos.addScaledVector(BACK, dz);
    const set = p - pc.arrive;
    T.s = 1; T.glow = 1.0 + 2.2 * Math.exp(-set * 10) + hitFlash + 0.12 * Math.sin(p * 9 + pc.i);
    // it all burns brighter in the moment before she tears it apart
    T.glow += 2.5 * ease((p - B.shatter + 0.12) / 0.12);
    return;
  }
  if (p < B.sword0) {
    const tau = p - B.shatter;
    T.pos.copy(pc.atShatter).addScaledVector(pc.burstV, (1 - Math.exp(-3 * tau)) / 3).add(tmpV.set(0, -0.5 * 2.5 * tau * tau, 0));
    T.q.copy(SH_Q).premultiply(qSpin.setFromAxisAngle(tmpV.copy(pc.spin).normalize(), pc.spin.length() * tau * 1.4));
    T.s = 1; T.glow = 2.6 - 1.0 * (tau / (B.sword0 - B.shatter));
    return;
  }
  if (p < pc.toSword) {
    // a spiral in round the blade to its slot
    const s = sat((p - B.sword0) / (pc.toSword - B.sword0));
    const es = ease(s);
    const rel = tmpV.subVectors(pc.atSword0, pc.axisAt);
    const h0 = rel.dot(pc.axis);
    e1.copy(rel).addScaledVector(pc.axis, -h0);
    const r0 = e1.length();
    e1.normalize();
    e2.crossVectors(pc.axis, e1);
    const ang = 2 * Math.PI * 1.1 * s;
    const r = r0 * Math.pow(1 - s, 1.3);
    const h = h0 + (pc.along * SWORD.len - h0) * es;
    T.pos.copy(pc.axisAt).addScaledVector(pc.axis, h).addScaledVector(e1, Math.cos(ang) * r).addScaledVector(e2, Math.sin(ang) * r);
    T.pos.addScaledVector(tmpV2.copy(pc.slot).sub(pc.axisAt).addScaledVector(pc.axis, -pc.along * SWORD.len), es);
    T.q.slerpQuaternions(pc.qSword0, pc.slotQ, es);
    T.s = 1 - 0.35 * es; T.glow = 1.6 + 1.8 * s;
    return;
  }
  if (p < pc.toSword + 0.07) {
    T.pos.copy(pc.slot); T.q.copy(pc.slotQ);
    T.s = 0.65 * (1 - (p - pc.toSword) / 0.07); T.glow = 4;
    return;
  }
  if (p < B.burst) return;
  if (p < pc.lands) {
    const s = sat((p - B.burst) / (pc.lands - B.burst));
    bez(pc.atBurst, pc.p1, pc.p2, pc.dest, 1 - Math.pow(1 - s, 1.6), T.pos);
    T.q.copy(pc.slotQ).premultiply(qSpin.setFromAxisAngle(tmpV.copy(pc.spin).normalize(), pc.spin.length() * (p - B.burst)));
    T.s = 0.9; T.glow = 2.4 + 1.5 * Math.exp(-(p - B.burst) * 6);
  }
}

// ================================================================ the effects, all decided now
const radial = (k, n, jit = 0.4) => { const a = (k / n) * Math.PI * 2 + (R0() - 0.5) * jit; return new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); };
// the slam: the dais breaks, slabs of it thrown up, a ring of dust rolling out, sparks, a ring of force
for (let k = 0; k < 14; k++) {
  const d = radial(k, 14);
  dust.push({ at: SLAM_AT.clone().addScaledVector(d, rand(0.5, 1.1)).setY(0.75).toArray(), t: B.slam + rand(0, 0.05), vel: d.clone().multiplyScalar(rand(3, 5.5)).setY(rand(0.2, 0.7)).toArray(),
    life: rand(2.2, 3.2), size: [0.35, rand(1.1, 1.6)], warm: 0.5, dark: 0.45, rise: 0.22, drag: 2.0 });
}
for (let k = 0; k < 4; k++) dust.push({ at: SLAM_AT.clone().add(new THREE.Vector3(rand(-0.5, 0.5), 0.9, rand(-0.5, 0.5))).toArray(), t: B.slam + 0.03 * k, vel: [rand(-0.5, 0.5), rand(2, 3.5), rand(-0.5, 0.5)], life: 2.6, size: [0.5, 1.4], warm: 0.8, dark: 0.5, rise: 0.3, drag: 2.2 });
for (let k = 0; k < 12; k++) {
  const d = radial(k, 12, 0.8);
  slabs.push({ at: SLAM_AT.clone().addScaledVector(d, rand(0.2, 0.9)).setY(0.62).toArray(), vel: d.clone().multiplyScalar(rand(1.2, 3.2)).setY(rand(3.5, 7)).toArray(), t: B.slam, size: rand(0.14, 0.32), spin: rand(4, 9), floorAt, rest: 0.22 });
}
bursts.push({ at: SLAM_AT.clone().setY(0.7).toArray(), t: B.slam, n: 140, speed: [3, 10], up: 1.0, life: [0.4, 1.1], kind: 0, color: [1, 0.7, 0.4], spread: 1.4, floor: 0.6 });
flashes.push({ at: SLAM_AT.clone().setY(0.9).toArray(), t: B.slam, size: 3.2, life: 0.28, color: [1, 0.6, 0.3], rays: 8, core: 0.6 });
// every cluster: slabs flung, sparks, a burst of dust round its foot
for (const s of PLAN) {
  const at = new THREE.Vector3(s.x, 0, s.z);
  const toHer = new THREE.Vector3(MAGE.x - s.x, 0, MAGE.z - s.z).normalize();
  for (let k = 0; k < 5; k++) {
    const d = radial(k, 5, 1.0);
    slabs.push({ at: at.clone().addScaledVector(d, rand(0.15, 0.45)).setY(0.05).toArray(), vel: d.clone().multiplyScalar(rand(1.0, 2.6)).addScaledVector(toHer, 0.8).setY(rand(3, 6)).toArray(), t: s.t, size: rand(0.1, 0.24), spin: rand(5, 10), floorAt, rest: 0.22 });
  }
  for (let k = 0; k < 3; k++) {
    const d = radial(k, 3, 1.2);
    dust.push({ at: at.clone().addScaledVector(d, 0.3).setY(0.3).toArray(), t: s.t + 0.02 * k, vel: d.clone().multiplyScalar(rand(1.5, 2.8)).setY(rand(0.4, 1.0)).toArray(), life: rand(1.8, 2.6), size: [0.25, rand(0.8, 1.1)], warm: 0.6, dark: 0.45, rise: 0.25, drag: 2.4 });
  }
  bursts.push({ at: at.clone().setY(0.15).toArray(), t: s.t, n: 26, speed: [2, 7], up: 1.2, life: [0.3, 0.8], kind: 0, color: [1, 0.7, 0.4], spread: 1.2 });
}
// the lances: they break out of the floor, and strike: glass splinters, sparks, a flash, a ring in the glass
for (const s of LANCES) {
  const at = new THREE.Vector3(s.x, 0, s.z);
  for (let k = 0; k < 4; k++) {
    const d = radial(k, 4, 1.0);
    slabs.push({ at: at.clone().addScaledVector(d, 0.3).setY(0.05).toArray(), vel: d.clone().multiplyScalar(rand(1.2, 2.5)).setY(rand(3, 5)).toArray(), t: s.t, size: rand(0.12, 0.24), spin: rand(5, 10), floorAt, rest: 0.22 });
  }
  dust.push({ at: at.clone().setY(0.3).toArray(), t: s.t, vel: [0, 1.2, 0], life: 2.0, size: [0.3, 1.1], warm: 0.6, dark: 0.45, rise: 0.3, drag: 2.4 });
  const hit = B.hits[s.lance], tip = s.tip;
  bursts.push({ at: tip.toArray(), t: hit, n: 60, speed: [2.5, 8], up: 0.3, life: [0.25, 0.6], kind: 0, color: [1, 0.85, 0.6], dir: FWD.toArray(), spread: 1.3, floor: 0 });
  bursts.push({ at: tip.toArray(), t: hit, n: 50, speed: [1.5, 5], up: 0.2, life: [0.6, 1.4], kind: 1, color: [0.7, 0.85, 1], dir: BACK.toArray(), spread: 1.2, floor: 0 });
  flashes.push({ at: tip.toArray(), t: hit, size: 1.1, life: 0.2, color: [0.8, 0.9, 1], rays: 6, core: 0.6 });
  rings.push({ at: tip.clone().addScaledVector(BACK, 0.05).toArray(), t: hit, life: 0.25, radius: 0.8, normal: FWD.toArray(), color: [0.8, 0.9, 1] });
  for (let k = 0; k < 5; k++) rocks.push({ at: tip.clone().addScaledVector(FWD, 0.1).toArray(), vel: FWD.clone().multiplyScalar(rand(1, 3)).add(new THREE.Vector3(rand(-1.5, 1.5), rand(0.5, 2), rand(-1.5, 1.5))).toArray(), t: hit, size: rand(0.04, 0.08), spin: rand(8, 14), floorAt });
}
// the spikes break: chunks of them fall, dust where they were
for (const s of SPIKES) {
  const d = new THREE.Vector3(...s.dir);
  const n = s.lance !== undefined ? 7 : s.main ? 4 : 2;
  for (let k = 0; k < n; k++) {
    const at = new THREE.Vector3(s.x, 0, s.z).addScaledVector(d, s.h * rand(0.25, 0.85));
    const out = new THREE.Vector3(rand(-1, 1), rand(0, 1), rand(-1, 1)).multiplyScalar(s.lance !== undefined ? 2.0 : 1.4);
    if (s.lance !== undefined) out.addScaledVector(FWD, 1.2);
    rocks.push({ at: at.toArray(), vel: out.toArray(), t: s.crumble, size: s.r * (s.lance !== undefined ? rand(0.25, 0.45) : rand(0.4, 0.7)), spin: rand(4, 9), floorAt });
  }
  if (s.main || s.lance !== undefined) {
    dust.push({ at: new THREE.Vector3(s.x, 0, s.z).addScaledVector(d, s.h * 0.4).toArray(), t: s.crumble, vel: [rand(-0.4, 0.4), 0.6, rand(-0.4, 0.4)], life: 2.2, size: [0.4, 1.2], warm: 0.2, dark: 0.55, rise: 0.15, drag: 2.0 });
  }
}
// tearing the shield apart: a flash in the glass, splinters everywhere
const SHATTER_AT = shieldCentre(B.shatter);
flashes.push({ at: SHATTER_AT.toArray(), t: B.shatter, size: 2.6, life: 0.2, color: [0.85, 0.92, 1], rays: 10, core: 0.6 });
bursts.push({ at: SHATTER_AT.toArray(), t: B.shatter, n: 220, speed: [2, 9], up: 0.4, life: [0.6, 1.6], kind: 1, color: [0.85, 0.9, 1], spread: 2.0, floor: 0 });
// each piece locking into the sword: a spark of light
for (const pc of KEEP) flashes.push({ at: pc.slot.toArray(), t: pc.toSword, size: 0.7, life: 0.16, color: [1, 0.95, 0.85], rays: 4, core: 0.5 });
const SWORD_DONE = swordPoint(B.sword1, 0.5, new THREE.Vector3());
flashes.push({ at: SWORD_DONE.toArray(), t: B.sword1 + 0.05, size: 3.2, life: 0.35, color: [1, 0.92, 0.8], rays: 8, core: 0.35 });
// the blade's tip bites the floor at the end of the swing
const TIP_END = swordPoint(B.swing1, 1, new THREE.Vector3()).setY(0.05);
bursts.push({ at: TIP_END.toArray(), t: B.swing1 - 0.02, n: 120, speed: [3, 10], up: 0.8, life: [0.3, 0.9], kind: 0, color: [1, 0.85, 0.6], dir: FWD.toArray(), spread: 1.0 });
// the trench: the crescent tears the floor open as it goes
const TRL = TR0.distanceTo(TR1);
for (let x = 0.3; x < TRL; x += 0.55) {
  const at = TR0.clone().lerp(TR1, x / TRL);
  const t = B.slashGo + x / slashSpeed;
  const side = new THREE.Vector3(FWD.z, 0, -FWD.x);
  for (const sg of [-1, 1]) {
    slabs.push({ at: at.clone().addScaledVector(side, sg * 0.18).setY(floorAt(at.x, at.z) + 0.05).toArray(), vel: side.clone().multiplyScalar(sg * rand(1.5, 3.5)).addScaledVector(FWD, rand(0.5, 2.5)).setY(rand(2.5, 5.5)).toArray(), t, size: rand(0.1, 0.22), spin: rand(5, 11), floorAt, rest: 0.22 });
    dust.push({ at: at.clone().addScaledVector(side, sg * 0.3).setY(floorAt(at.x, at.z) + 0.25).toArray(), t: t + 0.02, vel: side.clone().multiplyScalar(sg * rand(1.2, 2.2)).setY(rand(0.6, 1.2)).toArray(), life: rand(2, 2.8), size: [0.25, rand(0.8, 1.1)], warm: 0.5, dark: 0.4, rise: 0.25, drag: 2.4 });
  }
  bursts.push({ at: at.clone().setY(floorAt(at.x, at.z) + 0.05).toArray(), t, n: 18, speed: [2, 6], up: 1.4, life: [0.3, 0.8], kind: 0, color: [1, 0.8, 0.5], spread: 0.9 });
}
// the cut: a white flash, the zoom, molten sparks pouring out along it, glass dust, smoke rising off it
const CUT_ALONG = new THREE.Vector3().crossVectors(CUT_N, FWD).normalize();
flashes.push({ at: CUT_AT.toArray(), t: B.slashHit, size: 2.2, life: 0.22, color: [1, 0.95, 0.88], rays: 8, core: 0.5 });
for (let k = -3; k <= 3; k++) {
  const at = CUT_AT.clone().addScaledVector(CUT_ALONG, k * 0.28);
  bursts.push({ at: at.toArray(), t: B.slashHit, n: 50, speed: [2, 9], up: 0.6, life: [0.5, 1.4], kind: 0, color: [1, 0.6, 0.25], dir: FWD.toArray(), spread: 1.3, floor: 0.6 });
  bursts.push({ at: at.toArray(), t: B.slashHit + 0.3, n: 16, speed: [0.5, 2.2], up: 0.2, life: [0.8, 1.8], kind: 0, color: [1, 0.55, 0.2], dir: CUT_N.clone().negate().toArray(), spread: 0.8, floor: 0.6, jitter: 0.8 });
  dust.push({ at: at.toArray(), t: B.slashHit + 0.05 + 0.04 * (k + 3), vel: [rand(-0.3, 0.3), rand(0.8, 1.4), rand(-0.3, 0.3)], life: 3.2, size: [0.25, rand(0.9, 1.2)], warm: 1.0, dark: 0.7, rise: 0.4, drag: 2.0 });
}
bursts.push({ at: CUT_AT.toArray(), t: B.slashHit, n: 80, speed: [3, 10], up: 0.3, life: [0.6, 1.4], kind: 1, color: [1, 0.9, 0.75], dir: FWD.toArray(), spread: 1.5, floor: 0.6 });
// smoke off the lower half's cut for the rest of the piece
for (let k = 0; k < 18; k++) {
  const t = B.slashHit + 0.6 + k * 0.32;
  if (t > B.dip) break;
  const at = CUT_AT.clone().addScaledVector(CUT_ALONG, rand(-0.6, 0.6)).addScaledVector(CUT_N, -0.05);
  dust.push({ at: at.toArray(), t, vel: [rand(-0.15, 0.15), rand(0.6, 0.9), rand(-0.15, 0.15)], life: 3.0, size: [0.15, 0.9], warm: 0.7, dark: 0.75, rise: 0.35, drag: 1.5, dense: 0.7 });
}
// the upper half lands on the dais
for (let k = 0; k < 10; k++) {
  const d = radial(k, 10);
  dust.push({ at: landC.clone().addScaledVector(d, 0.5).setY(0.85).toArray(), t: LANDS + 0.01, vel: d.clone().multiplyScalar(rand(2, 3.8)).setY(rand(0.3, 0.8)).toArray(), life: rand(2.2, 3), size: [0.35, rand(1.0, 1.4)], warm: 0.5, dark: 0.5, rise: 0.25, drag: 2.0 });
  slabs.push({ at: landC.clone().addScaledVector(d, rand(0.3, 0.8)).setY(0.62).toArray(), vel: d.clone().multiplyScalar(rand(1, 2.6)).setY(rand(2.5, 4.5)).toArray(), t: LANDS, size: rand(0.1, 0.22), spin: rand(5, 10), floorAt, rest: 0.22 });
}
bursts.push({ at: landC.clone().setY(0.7).toArray(), t: LANDS, n: 90, speed: [2, 7], up: 0.9, life: [0.4, 1.0], kind: 0, color: [1, 0.65, 0.3], spread: 1.4, floor: 0.6 });
// the sword bursts
const BURST_AT = swordPoint(B.burst, 0.45, new THREE.Vector3());
flashes.push({ at: BURST_AT.toArray(), t: B.burst, size: 7, life: 0.4, color: [1, 0.93, 0.82], rays: 10, core: 0.6 });
bursts.push({ at: BURST_AT.toArray(), t: B.burst, n: 260, speed: [2, 9], up: 0.6, life: [0.8, 2.2], kind: 1, color: [1, 0.85, 0.6], spread: 2.2, floor: 0 });

const IMPACTS = [
  { t: W.slam, at: SLAM_AT.clone().setY(1.0), white: 0, blast: 0.22, expo: 0.3 },
  { t: W.hits[0], at: LANCES[0].tip, white: 0, blast: 0.2, expo: 0.35 },
  { t: W.shatter, at: SHATTER_AT, white: 0, blast: 0.2, expo: 0.3 },
  { t: W.slashHit, at: CUT_AT, white: 0.35, blast: 0.5, expo: 0 },
  { t: W.burst, at: BURST_AT, white: 0, blast: 0.18, expo: 0.25 },
];
const fxBursts = createBursts(bursts, uTime);
const fxFlash = createFlashes(flashes, uTime);
const shock = createShockRings(rings, uTime);
const fxSlabs = createDebris(slabs, B.end + 0.1, { shape: 'slab', color: [0.24, 0.235, 0.23], heatFade: 0.6, glow: 0.6, grain, noiseTex: noise3 });
const fxRocks = createDebris(rocks, B.end + 0.1, { shape: 'rock', color: [0.11, 0.1, 0.095], heatFade: 1.6, glow: 3.0, noiseTex: noise3 });
const fxDust = createDust(dust, { time: uTime, noiseTex: noise3, through: windows.through, moonDir: MOON });
scene.add(fxBursts.mesh, fxFlash.mesh, ...shock.meshes, ...fxSlabs.meshes, ...fxRocks.meshes, fxDust.mesh);

// ---- picture: scene, moonlight in the air (half size), zoom streaks and white-out on the heavy hits, bloom, tone map
const pipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera);
const col = scenePass.getTextureNode('output');
const depth = scenePass.getTextureNode('depth');
const shafts = createShafts({ depth, camera, through: windows.through, noiseTex: noise, time: uTime, moonDir: MOON });
const shaftTex = q.has('direct') ? shafts.node : convertToTexture(shafts.node, null, null, { resolutionScale: q.has('fullshafts') ? 1 : 0.5 });
shafts.U.density.value = 0.042;
shafts.U.color.value.set(0.5, 0.64, 1.0);
const uTexel = uniform(new THREE.Vector2(1 / 960, 1 / 540));
const tap = (dx, dy) => shaftTex.sample(screenUV.add(uTexel.mul(vec2(dx, dy))));
const ringTaps = [[2.2, 0.7], [-0.7, 2.2], [-2.2, -0.7], [0.7, -2.2], [1.1, 1.6], [-1.6, 1.1], [-1.1, -1.6], [1.6, -1.1]];
const shaftSoft = q.has('direct') ? shaftTex : ringTaps.reduce((acc, [x, y]) => acc.add(tap(x, y).mul(0.1)), tap(0, 0).mul(0.2));
const uBlast = uniform(0), uWhite = uniform(0), uBlastAt = uniform(new THREE.Vector3());
const projM = uniform(camera.projectionMatrix), viewM = uniform(camera.matrixWorldInverse);
const clipP = projM.mul(viewM.mul(vec4(uBlastAt, 1)));
const centre = vec2(clipP.x.div(clipP.w).mul(0.5).add(0.5), clipP.y.div(clipP.w).mul(-0.5).add(0.5));
const blastPic = Fn(() => {
  const pic = col.sample(screenUV).toVar();
  If(uBlast.greaterThan(0.002), () => {
    const sum = vec4(0).toVar();
    Loop(10, ({ i }) => { sum.addAssign(col.sample(mix(screenUV, centre, float(i).add(1).div(10).mul(0.32).mul(uBlast)))); });
    pic.assign(mix(pic, pic.add(sum).div(11), uBlast.min(1)));
  });
  return pic;
})();
const uExposure = uniform(1);
const lit = (q.has('noshafts') ? blastPic : blastPic.add(shaftSoft)).add(vec3(1.0, 0.97, 0.92).mul(uWhite));
const glow = bloom(lit, 0.34, 0.5, 0.92);
const uBloomOn = uniform(q.has('nobloom') ? 0 : 1);
pipeline.outputColorTransform = false;
pipeline.outputNode = fxaa(renderOutput(vec4(mix(lit, lit.add(glow), uBloomOn).rgb.mul(uExposure), 1)));

// ---- the camera: shots cut together, each a smooth glide in time through its own keys (viewer's clock)
// keep: on a narrow (portrait) screen the aim moves part of the way toward this, so the shot's subject stays in
const HER = [MAGE.x, 1.3, MAGE.z + 0.25], HIM = [GOLEM.x, 2.3, GOLEM.z];
const SHOTS = [
  { to: 1.25, keep: HER, keys: [[0.0, [3.9, 3.3, 9.8], [-1.3, 4.3, -6.0]], [1.25, [3.3, 2.9, 6.2], [-0.4, 3.4, -9.5]]] },                          // the hall at night
  { to: 2.42, keep: HIM, keys: [[1.25, [3.4, 1.5, -6.2], [0.2, 2.6, -12.0]], [2.42, [2.9, 1.35, -7.0], [0.2, 2.2, -12.0]]] },                        // it wakes, fists up, the slam
  { to: 2.8, keys: [[2.42, [4.3, 0.9, -5.4], [0.0, 0.9, -9.4]], [2.8, [4.15, 0.95, -3.6], [-0.05, 0.95, -6.9]]] },                                  // running with the wave
  { to: 3.14, keys: [[2.8, [2.1, 1.35, -3.0], [-0.45, 1.6, 0.0]], [3.14, [1.95, 1.4, -2.8], [-0.45, 1.6, 0.0]]] },                                  // her shield builds itself
  { to: 4.55, keep: HER, keys: [[3.14, [2.8, 1.8, 1.9], [-0.35, 1.55, -0.4]], [4.55, [2.95, 1.85, 1.55], [-0.35, 1.55, -0.4]]] },                   // the lances strike (through the glass)
  { to: 5.85, fov: 52, keep: HER, keys: [[4.55, [2.6, 1.5, -2.7], [-0.5, 1.8, 0.0]], [5.85, [4.6, 1.4, -7.4], [-0.3, 4.8, 0.8]]] },                // shatter; pull back as the sword builds
  { to: 6.55, fov: 50, keys: [[5.85, [0.75, 0.85, -1.3], [-0.5, 2.1, 1.55]], [6.55, [0.65, 0.9, -1.1], [-0.5, 2.2, 1.55]]] },                      // her face under it
  { to: 7.72, fov: 64, keep: HER, keepK: 0.55, keys: [[6.55, [5.5, 3.6, -2.4], [-0.8, 3.0, -2.6]], [7.72, [5.4, 3.0, -3.4], [-0.8, 2.2, -3.6]]] },  // the swing, slow
  { to: 8.45, keep: HIM, keys: [[7.72, [4.4, 2.2, -8.2], [0.0, 2.2, -11.0]], [8.45, [4.0, 2.1, -8.7], [0.1, 2.2, -11.6]]] },                        // the crescent; the cut
  { to: 9.35, fov: 42, keep: HIM, keys: [[8.45, [-4.6, 1.6, -7.4], [-0.5, 2.0, -12.0]], [9.35, [-4.4, 1.5, -7.8], [-0.6, 1.5, -12.0]]] },          // the upper half falls
  { to: 10.6, fov: 62, keys: [[9.35, [0.25, 1.15, 4.8], [-0.6, 4.6, -10.0]], [10.6, [0.2, 1.35, 4.2], [-0.6, 5.0, -10.0]]] },                       // the shards reach the windows, past her
  { to: W.end + 0.01, keys: [[10.6, [3.9, 3.5, -2.2], [-0.8, 4.8, -11.0]], [12.6, [2.9, 2.6, -4.4], [-0.2, 2.6, -12.0]], [W.end, [3.5, 2.7, 7.6], [-1.15, 3.8, -9.2]]] },
];
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), shake = new THREE.Vector3(), keepPt = new THREE.Vector3();
const CAM = { free: false };
const LENS = { base: 46 };
function placeCamera(t) {
  if (CAM.free) return;
  const shot = SHOTS.find((s) => t < s.to) || SHOTS[SHOTS.length - 1];
  const K = shot.keys;
  let k = 0;
  while (k < K.length - 2 && t >= K[k + 1][0]) k++;
  const t0 = K[k][0], t1 = K[k + 1][0], dt = t1 - t0;
  const tan = (i, j, c) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(K.length - 1, i + 1)]; return (b[j][c] - a[j][c]) / Math.max(1e-3, b[0] - a[0]); };
  const u = Math.min(1, Math.max(0, (t - t0) / dt)), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  for (let c = 0; c < 3; c++) {
    camPos.setComponent(c, h00 * K[k][1][c] + h10 * dt * tan(k, 1, c) + h01 * K[k + 1][1][c] + h11 * dt * tan(k + 1, 1, c));
    camLook.setComponent(c, h00 * K[k][2][c] + h10 * dt * tan(k, 2, c) + h01 * K[k + 1][2][c] + h11 * dt * tan(k + 1, 2, c));
  }
  // narrow screens: aim part of the way toward the shot's subject
  if (shot.keep) {
    const narrow = sat((1.3 - camera.aspect) / 0.8) * (shot.keepK ?? 0.4);
    if (narrow > 0) camLook.lerp(keepPt.set(...shot.keep), narrow);
  }
  // shakes, on the viewer's clock so a stopped moment still shakes
  let amp = 0;
  const kick = (at, a0, k0) => { const a = t - at; if (a > 0) amp += a0 * Math.exp(-a * k0); };
  kick(W.slam, 0.07, 5);
  for (const h of W.hits) kick(h, 0.035, 9);
  for (let i = 0; i < W.nSpikes; i++) kick(W.wave0 + i * W.step, 0.008, 12);
  kick(W.shatter, 0.03, 8);
  kick(W.slashHit, 0.09, 4.5);
  kick(W.topLands, 0.05, 6);
  shake.set(Math.sin(t * 61) * amp, Math.sin(t * 47 + 1) * amp, Math.sin(t * 53 + 2) * amp * 0.5);
  camera.position.copy(camPos).add(shake);
  camera.lookAt(camLook);
  const fov = LENS.base * (shot.fov ?? 46) / 46;
  if (Math.abs(camera.fov - fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

// ---- every frame
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), qA = new THREE.Quaternion();
function beats(t) {
  const p = pt(t);
  uTime.value = p;
  placeCamera(t);
  camera.updateMatrixWorld();
  posed(p);
  windows.update(p);
  const out = 1 - ease((p - B.dip) / 0.5);
  uExposure.value = ease(t / 0.45) * (0.08 + 0.92 * out);

  spikes.update(p);
  fxSlabs.update(p);
  fxRocks.update(p);
  shock.update(p);
  cleave.update(p);
  fxBursts.U.power.value = out; fxFlash.U.power.value = out; fxDust.U.power.value = out;

  // ---- the glass
  HITGLOW.v = 0;
  for (const h of B.hits) { const a = p - h; if (a > 0) HITGLOW.v += 2.2 * Math.exp(-a * 9); }
  for (const pc of PIECES) pieceAt(pc, p, shards.T[pc.i]);
  shards.commit();
  shards.U.crack.value = p < B.shatter ? 1 : 0;
  shards.U.power.value = out;
  const shieldUp = p > B.shield0 && p < B.shatter ? ease((p - B.shield0) / 0.4) : 0;
  shieldCentre(p, shieldLight.position).addScaledVector(BACK, 0.5);
  let hf = 0; for (const h of B.hits) { const a = p - h; if (a > 0) hf += Math.exp(-a * 9); }
  shieldLight.intensity = (14 * shieldUp + 30 * hf * shieldUp + (p > B.shatter ? 40 * Math.exp(-(p - B.shatter) * 7) : 0)) * out;

  // ---- the sword: built from the guard up, raised, brought down; gone when it bursts
  const swordOn = p >= B.sword0 && p < B.burst;
  sword.group.visible = swordOn;
  if (swordOn) {
    swordFrame(p, SF);
    sword.group.position.copy(SF.hilt);
    sword.group.quaternion.copy(swordQuat(p, qA));
    sword.U.reveal.value = sat((p - FIRST_SLOT) / (LAST_SLOT - FIRST_SLOT)) * 1.02;
    sword.hiltScale(ease((p - FIRST_SLOT + 0.06) / 0.18));
    const done = p - B.sword1;
    sword.U.power.value = (0.75 + 0.25 * ease(done / 0.3) + (p > B.swing0 ? 0.3 : 0) + 0.12 * Math.sin(p * 7)) * out;
    sword.U.flash.value = done > 0 ? 0.6 * Math.exp(-done * 6) : 0;
    swordPoint(p, 0.25, swordLights[0].position).addScaledVector(SF.face, 0.6);
    swordPoint(p, 0.7, swordLights[1].position).addScaledVector(SF.face, 0.6);
    const lp = sword.U.reveal.value;
    swordLights[0].intensity = 26 * sat(lp * 3) * out;
    swordLights[1].intensity = 30 * sat(lp * 1.5 - 0.5) * out;
  } else swordLights.forEach((l) => { l.intensity = 0; });
  // the smear of the swing
  const sw = p - B.swing0;
  smear.U.power.value = sw > 0 ? 0.75 * sat(sw / 0.06) * (1 - sat((p - B.swing1) / 0.1)) * out : 0;
  smear.mesh.visible = smear.U.power.value > 0.002;
  if (smear.mesh.visible) smear.place((age, along, o) => swordPoint(Math.max(B.swing0, p - age), along, o), Math.min(sw, 0.17));

  // ---- the crescent: down the nave to him, through him, gone
  const cs = (p - B.slashGo) / (B.slashHit - B.slashGo);
  const cOn = cs > 0 && cs < 1.45;
  if (cOn) {
    slashAt(p, vA);
    crescent.place(vA, E, FWD, ease(cs / 0.1) * (1 - sat((cs - 1.0) / 0.45)) * out, camera);
    slashLight.position.copy(vA);
    slashLight.intensity = 30 * (1 - sat((cs - 1) / 0.45)) * out;
  } else { crescent.place(vA.set(0, -50, 0), E, FWD, 0, camera); slashLight.intensity = 0; }

  // ---- the cut
  const ah = p - B.slashHit;
  // every heavy hit: a white pop and the picture streaking toward it (viewer's clock: a stopped moment keeps them)
  let white = 0, blast = 0, expo = 1;
  for (const im of IMPACTS) {
    const a = t - im.t;
    if (a <= 0 || a > 1.5) continue;
    white += im.white * Math.exp(-a * 40);
    expo += im.expo * Math.exp(-a * 14);
    // streaks only toward a hit that is in the picture (one behind the camera or far off its edge would smear in steps)
    const ndc = vB.copy(im.at).project(camera);
    const seen = ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < 1.1 && Math.abs(ndc.y) < 1.1;
    const b = seen ? im.blast * Math.min(1, a / 0.02) * Math.exp(-a * 6) : 0;
    if (b > blast) { blast = b; uBlastAt.value.copy(im.at); }
  }
  uWhite.value = white * out;
  uBlast.value = blast;
  uExposure.value *= expo;
  cutLight.position.copy(CUT_AT).addScaledVector(GAHEAD, 0.8);
  cutLight.intensity = ah > 0 ? (30 * Math.exp(-ah * 6) + 7 * Math.exp(-ah * 0.5)) * out : 0;
  cleave.U.furnace.value = ah > 0 ? Math.exp(-ah * 0.6) : 1;
  cleave.U.eyes.value = ah > 0 ? Math.exp(-ah * 2.5) : 1;
  cleave.U.power.value = out;

  // ---- the slam's light, the glow running along the crack
  const as = p - B.slam;
  slamLight.intensity = as > 0 ? (55 * Math.exp(-as * 5) + 10 * Math.exp(-as * 0.7)) * out : 0;
  const run = sat((p - B.slam) / (lastWave.t - B.slam));
  waveLight.position.set(SLAM_AT.x + (lastWave.x - SLAM_AT.x) * run, 0.6, SLAM_AT.z + (lastWave.z - SLAM_AT.z) * run);
  waveLight.intensity = p > B.slam && p < lastWave.t + 1 ? 30 * (1 - ease((p - lastWave.t) / 1)) * out : 0;
  const G = cast.G;
  G.furnace.value = (p < B.wake ? 0.12 : 0.12 + 0.55 * ease((p - B.wake) / 0.4) + (as > 0 ? 1.2 * Math.exp(-as * 3) : 0)) * out;
  G.flicker.value = 0.9 + 0.1 * Math.sin(p * 17.3) * Math.sin(p * 6.1);
  G.eyes.value = ease((p - B.wake) / 0.35) * out;

  // ---- the glass gathers the moonlight as it fills
  let filled = 0;
  for (let i = 0; i < 5; i++) filled += sat((windows.frontL.array[i] - 2.6) / 8.3) / 5;
  moon.intensity = 2.1 * (1 + 1.1 * filled) * out;
  shafts.U.power.value = (1 + 0.2 * filled) * out;
  const rose = sat(windows.U.rose.value / 3.5);
  roseLights.forEach((l, i) => { l.intensity = rose * [55, 35, 35][i] * out; });

  // the candles
  const fl = 0.92 + 0.05 * Math.sin(p * 19.1) + 0.03 * Math.sin(p * 7.7);
  hall.lights.forEach((l, i) => { l.intensity = 6.5 * (fl + 0.02 * Math.sin(p * 13 + i)) * out; });
  hall.U.power.value = out;

  applyLabEffects({
    sceneRefs: { windows, shards, spikes, motes, fxDust, shafts, sword, smear, crescent, fxBursts, fxFlash, shock },
    swordWasOn: p >= B.sword0 && p < B.burst,
    uBloomOn,
    audio,
  });
}

function resize() {
  const w = Math.max(8, canvas.clientWidth), h = Math.max(8, canvas.clientHeight);
  const dpr = window.devicePixelRatio || 1;
  let ratio = Math.min(dpr, 1.5, Math.sqrt(2.0e6 / (w * h)));
  if (q.has('film')) ratio = dpr;
  renderer.setPixelRatio(Math.max(0.75, ratio));
  renderer.setSize(w, h, false);
  uTexel.value.set(2 / (w * renderer.getPixelRatio()), 2 / (h * renderer.getPixelRatio()));
  camera.aspect = w / h;
  LENS.base = camera.aspect >= 1.5 ? 46 : Math.min(70, 46 * Math.pow(1.5 / camera.aspect, 0.7));
  camera.fov = LENS.base;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

const draw = () => pipeline.render();

// ---- controls: pause, again, time bar, quarter speed, sound
const RUN = { playing: true, speed: 1 };
let T = 0;
const ui = { play: $('play'), again: $('again'), slow: $('slow'), fill: $('fill'), scrub: $('scrub'), sound: $('sound'), track: $('track') };
const setPlay = (p) => { RUN.playing = p; ui.play.dataset.on = p ? '1' : '0'; ui.play.setAttribute('aria-label', p ? 'Pause' : 'Play'); };
ui.play.addEventListener('click', () => setPlay(!RUN.playing));
ui.again.addEventListener('click', () => { T = 0; setPlay(true); });
ui.slow.addEventListener('click', () => { RUN.speed = RUN.speed === 1 ? 0.25 : 1; ui.slow.dataset.on = RUN.speed === 1 ? '0' : '1'; });
ui.scrub.max = String(W.end - 0.01);
let scrubbing = false;
ui.scrub.addEventListener('input', () => { scrubbing = true; T = Number(ui.scrub.value); });
ui.scrub.addEventListener('change', () => { scrubbing = false; });
const audio = manual ? null : createAudio();
ui.sound.addEventListener('click', async () => {
  if (!audio) return;
  if (audio.on) audio.disable(); else await audio.enable();
  ui.sound.dataset.on = audio.on ? '1' : '0';
  ui.sound.setAttribute('aria-label', audio.on ? 'Turn sound off' : 'Turn sound on');
});
document.addEventListener('visibilitychange', () => { if (document.hidden && audio) audio.hush(); });

let last = 0, frameNo = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (RUN.playing && !scrubbing && canvas.clientWidth > 8) {
    T += dt * RUN.speed;
    if (T >= W.end) T -= W.end;
  }
  const part = T / W.end;
  ui.fill.style.transform = `scaleX(${part})`;
  ui.track.style.setProperty('--p', String(part));
  if (!scrubbing) ui.scrub.value = String(T);
  beats(T);
  if (audio) audio.sync(T, RUN.playing && !scrubbing, RUN.speed);
  if ((frameNo++ & 1) === 0 || !RUN.playing || scrubbing) moon.shadow.needsUpdate = true;
  draw();
}

window.__fx = {
  ready: false, THREE, renderer, scene, camera, windows, cast, moon, RUN, W, B, pt, MOON, shafts, SHOTS, CAM, audio, motes, ground, hall, DEBUG, LAB,
  spikes, fxSlabs, fxRocks, fxDust, fxBursts, fxFlash, SPIKES, LANCES, SH_C, shards, sword, crescent, smear, cleave, PIECES, LANDS, CUT_AT, TR0, TR1,
  get T() { return T; },
  runTo(t) { T = t; beats(T); moon.shadow.needsUpdate = true; return T; },
  draw,
  async settle() { for (let i = 0; i < 2; i++) { draw(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); } },
  view(pos, look) { CAM.free = true; camera.position.set(...pos); camera.lookAt(new THREE.Vector3(...look)); },
};
// build every material's shader now, so nothing hitches the first time it appears: the effects that start hidden
// are shown for the build and hidden again by the first frame
const hidden = [...shock.meshes, sword.group, smear.mesh, crescent.group, crescent.edge, cleave.upper, cleave.lower];
if (!q.has('lazy')) hidden.forEach((m) => { m.visible = true; });
loader.progress(0.85);
await renderer.compileAsync(scene, camera);
// and one real frame with them all showing, so their shadow versions are built too (they cast into the moon's map)
if (!q.has('lazy')) { moon.shadow.needsUpdate = true; draw(); }
beats(0);
moon.shadow.needsUpdate = true;
draw();
window.__fx.ready = true;
document.body.classList.add('ready');
// the loader ends on Enter (the click lets the browser start the sound) or Enter without sound; the fight starts
// from its first frame then, not behind the loader
if (!manual) loader.ready((withSound) => {
  T = 0;
  renderer.setAnimationLoop(frame);
  if (withSound) ui.sound.click();
});
else {
  T = 0;
  document.body.classList.add('ready');
  renderer.setAnimationLoop(frame);
}
