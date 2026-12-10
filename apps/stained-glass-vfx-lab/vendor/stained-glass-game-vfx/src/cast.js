// The two characters (slimmed): the mage and the furnace golem. Every
// pose is a pure function of the piece's clock: a list of clip segments with crossfades, so any moment can
// be drawn on its own. Both take the colour of the moonlight they stand in (tint). The golem's round furnace
// door holds embers until the end, when it becomes a small rose window lit by his own fire.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Fn, positionGeometry, positionWorld, vec2, vec3, float, uniform, uniformArray, smoothstep, length, texture, dot, max, mix, atan, floor, fract, abs, min, uv, sin, sqrt, Loop, int, normalize } from 'three/tsl';

const hash2 = (q) => fract(sin(vec2(dot(q, vec2(127.1, 311.7)), dot(q, vec2(269.5, 183.3)))).mul(43758.5453));
// distance to the nearest wall of a Voronoi cell (two passes), for crack lines
export function cellWall(x) {
  const n = floor(x), f = fract(x);
  let md = float(8), mr = vec2(0), mg = vec2(0);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const g = vec2(i, j), r = g.add(hash2(n.add(g))).sub(f), d = dot(r, r), c = d.lessThan(md);
    md = c.select(d, md); mr = c.select(r, mr); mg = c.select(g, mg);
  }
  let w = float(8);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const g = mg.add(vec2(i, j)), r = g.add(hash2(n.add(g))).sub(f), dr = r.sub(mr);
    w = dot(dr, dr).greaterThan(1e-5).select(min(w, dot(mr.add(r).mul(0.5), normalize(dr.add(vec2(1e-5, 0))))), w);
  }
  return w;
}

// where things are on the golem, in body heights (x right, y up from the feet, z depth); found by looking
export const GOLEM_MARKS = { fx: 0, fy: 0.642, fz: 0.2, fr: 0.07, ex: 0.031, ey: 0.923, ez: 0.12, er: 0.02 };

function dress(skin, tint, extra = null) {
  const old = skin.material;
  const m = new THREE.MeshStandardNodeMaterial();
  m.normalMap = old.normalMap; m.roughnessMap = old.roughnessMap; m.metalnessMap = old.metalnessMap;
  m.metalness = old.metalness; m.roughness = old.roughness;
  if (old.normalScale) m.normalScale = old.normalScale;
  const base = old.map ? texture(old.map).rgb : vec3(old.color.r, old.color.g, old.color.b);
  m.colorNode = tint ? base.mul(tint(positionWorld)) : base;
  if (extra) extra(m, old);
  skin.material = m;
  return m;
}

function prepare(gltf, height) {
  const root = gltf.scene;
  let skin = null;
  root.traverse((o) => {
    if (o.isSkinnedMesh) { skin = o; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } else if (o.isMesh) o.visible = false;
  });
  skin.geometry.computeBoundingBox();
  const bb = skin.geometry.boundingBox;
  const h = bb.max.y - bb.min.y;
  const holder = new THREE.Group();
  holder.add(root);
  root.scale.setScalar(height / h);
  root.position.y = -bb.min.y * height / h;
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip);
    a.play(); a.setEffectiveWeight(0); a.setEffectiveTimeScale(0);
    actions[clip.name] = { action: a, duration: clip.duration };
  }
  const bones = {};
  root.traverse((o) => { if (o.isBone) bones[o.name.replace('mixamorig:', '').replace('mixamorig', '')] = o; });
  return { holder, root, skin, mixer, actions, bones, bb, unit: h, scale: height / h, track: [] };
}

const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

// track: [{ clip, at, fade, speed = 1, from = 0, loop = false }], in order of `at`.
// At time t the latest segment that has started is in charge; it fades in over `fade` from the one before.
function pose(ch, t) {
  for (const k in ch.actions) ch.actions[k].action.setEffectiveWeight(0);
  let cur = 0;
  for (let i = 0; i < ch.track.length; i++) if (t >= ch.track[i].at) cur = i;
  const set = (seg, w) => {
    if (!seg || w <= 0) return;
    const a = ch.actions[seg.clip];
    let ct = (seg.from || 0) + (t - seg.at) * (seg.speed ?? 1);
    ct = seg.loop ? ((ct % a.duration) + a.duration) % a.duration : Math.min(Math.max(ct, 0), a.duration - 1e-3);
    a.action.time = ct;
    a.action.setEffectiveWeight(a.action.getEffectiveWeight() + w);
  };
  const seg = ch.track[cur];
  const w = seg.fade > 0 ? ease((t - seg.at) / seg.fade) : 1;
  set(seg, w);
  set(ch.track[cur - 1], 1 - w);
  ch.mixer.update(0);
}

export async function createCast({ tint, roseTex, time }) {
  const loader = new GLTFLoader();
  const [mg, gg] = await Promise.all([loader.loadAsync('./models/mage.glb'), loader.loadAsync('./models/golem.glb')]);
  const mage = prepare(mg, 1.72);
  const golem = prepare(gg, 3.1);
  dress(mage.skin, tint);

  // the golem's furnace and eyes: embers asleep; at the end, glass in the door lit by the fire behind it
  const G = { furnace: uniform(0.12), eyes: uniform(0), flicker: uniform(1), rose: uniform(0), flash: uniform(0) };
  // damage: up to 32 hits (where on the body, in body heights, and when), and a spread of cracks from the chest
  const MAXH = 32;
  const D = { at: uniformArray(new Array(MAXH).fill(0).map(() => new THREE.Vector3(0, -9, 0)), 'vec3'), when: uniformArray(new Array(MAXH).fill(99), 'float'),
    spread: uniform(0), centre: uniform(new THREE.Vector3(0, 0.64, 0.2)), since: uniform(99), n: MAXH };
  for (const k in GOLEM_MARKS) G[k] = uniform(GOLEM_MARKS[k]);
  dress(golem.skin, tint, (m, old) => {
    const bb = golem.bb, H = bb.max.y - bb.min.y;
    const p = positionGeometry.sub(vec3(0, bb.min.y, 0)).div(H);          // model space, in body heights, feet at 0
    const rel = p.xy.sub(vec3(G.fx, G.fy, 0).xy);
    const front = smoothstep(0.0, 0.02, G.fz.sub(p.z).sub(0.12));
    const dF = length(rel).add(front);
    const inside = float(1).sub(smoothstep(G.fr.mul(0.8), G.fr, dF));
    const lum = dot(texture(old.map).rgb, vec3(0.3, 0.5, 0.2));
    const hollow = float(1).sub(smoothstep(0.02, 0.09, lum));             // the dark behind the bars, not the bars
    const fire = mix(vec3(1.0, 0.2, 0.02), vec3(1.0, 0.62, 0.18), hollow).mul(inside).mul(hollow.mul(0.85).add(0.15)).mul(G.furnace).mul(G.flicker).mul(5.0);
    // the rose in the door: the rose window's own pattern, seen small, lit from behind by the fire
    const ruv = rel.div(G.fr.mul(0.86)).mul(0.5).add(0.5);
    const glass = texture(roseTex, ruv).rgb;
    const rosePart = glass.mul(inside).mul(hollow.mul(0.7).add(0.3)).mul(G.rose).mul(G.flicker).mul(7.0);
    const eL = length(p.sub(vec3(G.ex, G.ey, G.ez))), eR = length(p.sub(vec3(G.ex.negate(), G.ey, G.ez)));
    const eye = float(1).sub(smoothstep(G.er.mul(0.6), G.er, max(float(0), max(eL, eR).min(eL).min(eR))));
    const lamp = vec3(1.0, 0.75, 0.38).mul(eye).mul(G.eyes).mul(5.0);
    // cracks: a network of fine lines in the stone, opened round each hit and, after the beam, over the whole body
    const q = vec2(p.x.add(p.z.mul(0.7)), p.y);
    const wallA = cellWall(q.div(0.042));
    const wallB = cellWall(q.div(0.017).add(7.3));
    const lines = smoothstep(0.075, 0.015, wallA).add(smoothstep(0.06, 0.012, wallB).mul(0.22));
    const damage = Fn(() => {
    const reach = float(0).toVar(), heat = float(0).toVar();
    Loop(MAXH, ({ i }) => {
      const age = time.sub(D.when.element(i));
      const r = float(0.085).mul(smoothstep(0.0, 0.22, age));
      const d = length(p.sub(D.at.element(i)));
      const inDisc = smoothstep(r, r.sub(0.02), d).mul(age.greaterThan(0).select(float(1), float(0)));
      reach.assign(max(reach, inDisc));
      heat.assign(max(heat, inDisc.mul(age.max(0).div(-1.2).exp().mul(0.8).add(0.2))));
    });
    const sinceBeam = time.sub(D.since);
    const dC = length(p.sub(D.centre));
    const big = smoothstep(D.spread, D.spread.sub(0.05), dC).mul(sinceBeam.greaterThan(0).select(float(1), float(0)));
    reach.assign(max(reach, big));
    heat.assign(max(heat, big.mul(sinceBeam.max(0).div(-1.5).exp().mul(0.75).add(0.22))));
    return vec2(reach, heat);
    })();
    const reach = damage.x, heat = damage.y;
    const pulse = sin(time.mul(3.1).add(p.y.mul(23))).mul(0.15).add(0.85);
    const hot = heat.mul(pulse);
    const crackCol = mix(mix(vec3(0.6, 0.06, 0.01), vec3(1.0, 0.38, 0.06), smoothstep(0.25, 0.6, hot)), vec3(1.0, 0.9, 0.7), smoothstep(0.7, 1.0, hot));
    const crack = lines.min(1).mul(reach).mul(hot).mul(6.5);
    m.colorNode = m.colorNode.mul(float(1).sub(reach.mul(0.35)));        // stone scorched round the cracks
    m.emissiveNode = fire.mul(float(1).sub(G.rose.mul(0.85))).add(rosePart).add(lamp).add(vec3(1, 0.9, 0.7).mul(inside).mul(G.flash).mul(12)).add(crackCol.mul(crack));
  });
  golem.furnaceLocal = (out = new THREE.Vector3()) => {
    const bb = golem.bb, H = bb.max.y - bb.min.y;
    return out.set(G.fx.value * H, G.fy.value * H + bb.min.y, G.fz.value * H);
  };
  return { mage, golem, G, D, pose };
}
