// The panes: stained glass hanging in the air where a swift cut it, and the light each one pours on the floor.
// The glass gathers the moonlight and sends it on, coloured, along the moon's own direction; the lead blocks it.
import * as THREE from 'three/webgpu';
import { vec2, vec3, vec4, float, uniform, uv, dot, max, min, mix, exp, smoothstep, clamp, length, normalize, uniformArray } from 'three/tsl';
import { makeDesign, crescent } from './design.js';

const MOON_RADIUS = 0.0045;          // the moon is half a degree across: the blur a came gets per metre of throw
const FLIGHT = 0.55;                 // seconds for a swift to fly a pane from tip to tip
const HOT = vec3(1.0, 0.9, 0.72);    // white-hot glass, just set

export function createPanes(defs, { moonDir, noiseTex }) {
  const L = vec3(moonDir.x, moonDir.y, moonDir.z);           // towards the moon
  const panes = defs.map((def, idx) => {
    const geo = crescent(def);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(def.pitch || 0, def.yaw || 0, def.roll || 0, 'YXZ'));
    const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const ay = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const nn = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const C = new THREE.Vector3(...def.at);
    const core = new THREE.Vector3(...def.pal.core);
    const HOTP = vec3(core.x * 0.7 + 0.3, core.y * 0.7 + 0.3, core.z * 0.7 + 0.3);   // just-set glass glows in its own colour
    const U = {
      front: uniform(-10),          // where the swift is along the pane, 0 at the first tip, 1 at the other
      glow: uniform(def.glow ?? 2.4),
      fade: uniform(1),
      sweep: uniform(-9),           // the shine that runs across the pane once it is set
      C: uniform(C), ax: uniform(ax), ay: uniform(ay), n: uniform(nn), scale: uniform(1),
    };
    const design = makeDesign({ ...def, seed: idx * 17.3 }, noiseTex);
    // design-space point of a world point, and back
    const toWorld = (x, y, out = 0) => C.clone().addScaledVector(ax, x).addScaledVector(ay, y - geo.yc).addScaledVector(nn, out);

    // ---- the pane itself
    const S = 2 * def.R1 + 0.2;
    const P = uv().sub(0.5).mul(S).add(vec2(0, geo.yc));
    const px = max(length(P.dFdx()), length(P.dFdy())).mul(0.75).max(0.0006);
    const d = design(P, px);
    const age = (key) => U.front.sub(key).mul(FLIGHT);
    const ageLead = age(d.keyRaw);
    const ageGlass = age(d.keyPiece).sub(0.02);
    const leadOn = smoothstep(0.0, 0.015, ageLead);
    const glassOn = smoothstep(0.0, 0.05, ageGlass);
    const cool = smoothstep(0.0, 0.12, ageGlass);
    // the cames are drawn first, glowing, and go dark as the glass sets
    const leadCol = vec3(1.0, 0.72, 0.32).mul(exp(ageLead.div(-0.045)).mul(3)).add(vec3(0.01, 0.01, 0.014));
    const shine = exp(dot(P, vec2(0.86, 0.5)).sub(U.sweep).div(0.045).pow(2).negate());
    const flash = exp(ageGlass.max(0).div(-0.07));
    const glassCol = mix(d.glass.mul(U.glow), HOTP.mul(2), flash.mul(0.25)).mul(flash.mul(1.2).add(1)).add(HOT.mul(shine.mul(1.6)));
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
    mat.colorNode = mix(glassCol, leadCol, d.lead);
    mat.opacityNode = d.inside.mul(max(glassOn.mul(float(1).sub(d.lead)), leadOn.mul(d.lead))).mul(U.fade);
    mat.toneMapped = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(S, S), mat);
    mesh.position.copy(C);
    mesh.quaternion.copy(q);
    mesh.renderOrder = 4;

    // ---- the light it throws: from a floor (or air) point, look back along the moon to the pane
    const lightAt = (wp, footprint = float(0), spill = false) => {
      const t = dot(U.C.sub(wp), U.n).div(dot(L, U.n));
      const H = wp.add(L.mul(t));
      const loc = H.sub(U.C);
      const Pw = vec2(dot(loc, U.ax), dot(loc, U.ay)).div(U.scale).add(vec2(0, geo.yc));
      const k = max(t.mul(MOON_RADIUS * (def.soft ?? 1.0)), footprint).max(0.002);
      const dd = design(Pw, k);
      const ag = age(dd.keyPiece).sub(0.02);
      const vis = smoothstep(0.0, 0.05, ag).mul(dd.inside).mul(float(1).sub(dd.lead)).mul(t.greaterThan(0).select(float(1), float(0)));
      const fl = exp(ag.max(0).div(-0.07));
      const col = mix(dd.glass, HOTP.mul(1.3), fl.mul(0.25)).mul(fl.mul(1.2).add(1));
      if (!spill) return col.mul(vis).mul(U.fade);
      // light scattered round the patch: the same pane seen through a wide blur, so it spills soft past its edges
      const ds = design(Pw, k.mul(4).add(0.14));
      const as = age(ds.keyPiece).sub(0.02);
      const vs = smoothstep(0.0, 0.05, as).mul(ds.inside).mul(float(1).sub(ds.lead.mul(0.5))).mul(t.greaterThan(0).select(float(1), float(0)));
      return col.mul(vis).add(vec3(...def.lampColor).mul(vs).mul(0.3)).mul(U.fade);
    };

    // ---- the glow of the pane itself, as three soft lamps along the middle of the band
    const lamps = [0.2, 0.5, 0.8].map((key) => {
      const psi = (def.dir > 0 ? -1 : 1) * geo.psiTip + (def.dir > 0 ? 1 : -1) * key * 2 * geo.psiTip;
      const r = geo.rMid(psi);
      return { key, pos: toWorld(r * Math.sin(psi), r * Math.cos(psi)) };
    });

    // ---- the swift's flight: a pure function of the time, so any moment can be drawn
    const omega = (2 * geo.psiTip) / FLIGHT;
    const flight = (t) => {
      const s = (t - def.tA) * omega;                         // radians flown since the first tip
      const psi = def.dir > 0 ? -geo.psiTip + s : geo.psiTip - s;
      const over = Math.abs(psi) - geo.psiTip;                 // > 0 once past a tip
      const before = s < 0;
      let r = geo.rMid(psi), out = 0;
      if (over > 0) {
        r = def.R1 + 1.5 * over * over;                        // past a tip it curves away
        out = before ? -0.7 * over * over : 1.3 * over * over; // comes in from behind, leaves towards us
      }
      return { pos: toWorld(r * Math.sin(psi), r * Math.cos(psi), out), over, before, on: s >= 0 && s <= 2 * geo.psiTip };
    };

    // move the pane (and the light it throws) to a new place, turn and size
    const qq = new THREE.Quaternion();
    const place = (pos, quat, scale) => {
      mesh.position.copy(pos); mesh.quaternion.copy(quat); mesh.scale.setScalar(scale);
      U.C.value.copy(pos); U.scale.value = scale;
      U.ax.value.set(1, 0, 0).applyQuaternion(quat); U.ay.value.set(0, 1, 0).applyQuaternion(quat); U.n.value.set(0, 0, 1).applyQuaternion(quat);
    };
    const home = () => place(C, q, 1);
    return { def, geo, U, mesh, lightAt, lamps, flight, q, ax, ay, n: nn, C, toWorld, place, home };
  });

  // the pane lamps as one array the floor can loop over
  const lampPos = uniformArray(panes.flatMap((p) => p.lamps.map((l) => l.pos.clone())), 'vec3');
  const lampCol = uniformArray(panes.flatMap(() => [0, 1, 2].map(() => new THREE.Vector3())), 'vec3');

  function update(t) {
    let li = 0;
    for (const p of panes) {
      p.U.front.value = (t - p.def.tA) / FLIGHT;
      p.U.fade.value = 1 - smoothstep01((t - p.def.fade0) / 0.9);
      const g = p.def.glints.find((g0) => t >= g0 - 0.05 && t < g0 + 0.8);
      p.U.sweep.value = g === undefined ? -9 : -2.4 + (t - g) * 7.2;
      for (const l of p.lamps) {
        const on = smoothstep01(((t - p.def.tA) / FLIGHT - l.key) * FLIGHT / 0.5) * p.U.fade.value;
        lampCol.array[li++].set(...p.def.lampColor).multiplyScalar(on * (p.def.lampPower ?? 1));
      }
    }
  }

  // irradiance on a surface at wp with normal up, from every pane (moonlight through the glass + the panes' own glow)
  const floorLight = (wp, footprint) => {
    let sum = vec3(0);
    for (const p of panes) sum = sum.add(p.lightAt(wp, footprint, true).mul(p.def.gain ?? 7));
    sum = sum.mul(L.y);
    for (let i = 0; i < panes.length * 3; i++) {
      const dv = lampPos.element(i).sub(wp);
      const d2 = dot(dv, dv).add(0.15);
      sum = sum.add(lampCol.element(i).mul(max(dv.y, 0).div(d2.mul(d2.sqrt()))));
    }
    return sum;
  };
  // light caught by dust in the air: only the moonlight through the glass
  const airLight = (wp) => {
    let sum = vec3(0);
    for (const p of panes) sum = sum.add(p.lightAt(wp).mul(p.def.gain ?? 7));
    return sum;
  };

  return { panes, update, floorLight, airLight, FLIGHT };
}

function smoothstep01(x) { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }
