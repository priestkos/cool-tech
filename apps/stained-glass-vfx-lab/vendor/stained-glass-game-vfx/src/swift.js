// A glass swift: a flat sickle-winged bird that flies the cut, and the hot streak it leaves.
// Its whole path is a function of the time (the pane's flight), so it can be drawn at any moment.
import * as THREE from 'three/webgpu';
import { attribute, vec3, vec4, float, uniform, positionGeometry, sin, cos, abs, smoothstep, uv, mix } from 'three/tsl';

const bez = (a, b, c, t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]];

function planform(scale) {
  // local x: right wing, z: forward. Flat, like a cut-out.
  const pos = [], col = [];
  const tri = (p, q, r, cp, cq, cr) => { pos.push(p[0], 0, p[1], q[0], 0, q[1], r[0], 0, r[1]); col.push(...cp, ...cq, ...cr); };
  const CORE = [1, 1, 1], ROOT = [0.85, 0.9, 1], TIP = [0, 0, 0];   // TIP is replaced by the wing colour in the shader
  // body: nose to forked tail
  const body = [[0, 0.1], [0.026, 0.03], [0.02, -0.06], [0.05, -0.15], [0, -0.095], [-0.05, -0.15], [-0.02, -0.06], [-0.026, 0.03]];
  for (let i = 1; i < body.length - 1; i++) tri(body[0], body[i], body[i + 1], CORE, CORE, CORE);
  // wings: long swept sickles
  for (const side of [1, -1]) {
    const lead0 = [0.02 * side, 0.03], leadC = [0.15 * side, 0.075], tip = [0.27 * side, -0.085];
    const trail0 = [0.02 * side, -0.02], trailC = [0.13 * side, 0.015];
    const N = 10;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      const a0 = bez(lead0, leadC, tip, t0), a1 = bez(lead0, leadC, tip, t1);
      const b0 = bez(trail0, trailC, tip, t0), b1 = bez(trail0, trailC, tip, t1);
      const c0 = t0 < 0.15 ? ROOT : TIP.map((v, k) => (1 - t0) * ROOT[k] * 0.4);
      const c1 = TIP.map((v, k) => (1 - t1) * ROOT[k] * 0.4);
      tri(a0, b0, a1, c0, c0, c1);
      tri(a1, b0, b1, c1, c0, c1);
    }
  }
  for (let i = 0; i < pos.length; i++) pos[i] *= scale;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function createSwift({ wing = new THREE.Color(1, 0.6, 0.2), scale = 1.25 }) {
  const U = { flap: uniform(0), alpha: uniform(0), wing: uniform(wing), power: uniform(1) };
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const p = positionGeometry;
  // wings beat about the body's long axis
  const ax = abs(p.x);
  const onWing = smoothstep(0.02 * scale, 0.04 * scale, ax);
  const a = U.flap.mul(onWing);
  mat.positionNode = vec3(p.x.mul(cos(a)), p.y.add(ax.mul(sin(a))), p.z);
  const c = attribute('aCol', 'vec3');
  // white-hot at the body, the pane's colour toward the tips
  const tipness = float(1).sub(c.x.div(0.4).min(1));
  const colr = mix(vec3(1.0, 0.95, 0.84).mul(2.6), U.wing.mul(1.9), smoothstep(0.1, 0.8, tipness.mul(onWing)));
  mat.colorNode = colr.mul(U.power);
  mat.opacityNode = U.alpha;
  const mesh = new THREE.Mesh(planform(scale), mat);
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;

  // the streak: a ribbon through the bird's last few hundredths of a second
  const N = 30;
  const tPos = new Float32Array((N + 1) * 2 * 3);
  const tUv = new Float32Array((N + 1) * 2 * 2);
  const idx = [];
  for (let i = 0; i <= N; i++) {
    tUv.set([i / N, 0, i / N, 1], i * 4);
    if (i < N) { const a0 = i * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(tUv, 2));
  tg.setIndex(idx);
  const TU = { alpha: uniform(0), wing: U.wing };
  const tm = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const tu = uv();
  const across = float(1).sub(abs(tu.y.sub(0.5)).mul(2));
  const fadeAlong = float(1).sub(tu.x).pow(1.6);
  const core = smoothstep(0.55, 0.95, across);
  tm.colorNode = mix(TU.wing.mul(1.1), vec3(1.0, 0.94, 0.8).mul(2.2), core).mul(across.pow(1.5)).mul(fadeAlong).mul(TU.alpha);
  tm.opacityNode = float(1);
  const trail = new THREE.Mesh(tg, tm);
  trail.frustumCulled = false;
  trail.renderOrder = 7;

  const m = new THREE.Matrix4(), fwd = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  const a0 = new THREE.Vector3(), b0 = new THREE.Vector3();
  // place the bird: flight(t) -> { pos }, normal = the pane's facing (the bird's back faces it)
  function update(t, flight, normalIn) {
    const here = flight(t), ahead = flight(t + 0.004);
    const normal = here.normal || normalIn;
    fwd.subVectors(ahead.pos, here.pos);
    const speed = fwd.length() / 0.004;
    fwd.normalize();
    side.crossVectors(normal, fwd).normalize();
    up.crossVectors(fwd, side).normalize();
    m.makeBasis(side, up, fwd).setPosition(here.pos);
    mesh.matrix.copy(m);
    mesh.matrixWorldNeedsUpdate = true;
    // visible from just before it enters until it is well clear
    const vis = here.vis ?? (here.over > 0 ? 1 - smoothstep01((here.over - 0.55) / 0.5) : 1);
    U.alpha.value = vis;
    // gliding along the cut, beating hard on the way in and out
    const beat = here.on ? 0.12 : 0.55;
    U.flap.value = 0.18 + beat * Math.sin(t * 2 * Math.PI * 12);
    // streak along the last 0.09 s
    for (let i = 0; i <= N; i++) {
      const f = flight(t - (i / N) * 0.09);
      const nrm = f.normal || normal;
      const f2 = flight(t - (i / N) * 0.09 + 0.003);
      fwd.subVectors(f2.pos, f.pos).normalize();
      side.crossVectors(nrm, fwd).normalize();
      const w = 0.07 * (1 - i / N) ** 0.8 + 0.01;
      a0.copy(f.pos).addScaledVector(side, w);
      b0.copy(f.pos).addScaledVector(side, -w);
      tPos.set([a0.x, a0.y, a0.z, b0.x, b0.y, b0.z], i * 6);
    }
    tg.attributes.position.needsUpdate = true;
    TU.alpha.value = U.alpha.value * Math.min(1, speed / 3);
  }
  return { mesh, trail, update, U };
}

function smoothstep01(x) { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }
