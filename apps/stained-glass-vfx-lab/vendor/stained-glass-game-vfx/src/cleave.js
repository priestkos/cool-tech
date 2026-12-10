// The golem cut in two. At the moment the crescent reaches it, its skinned body is frozen into a plain mesh and
// drawn twice, each copy keeping one side of the cut (a plane). Seen through the cut, the inside of its stone
// shell glows molten; the rim of the cut burns white and cools; cracks run out from it. The upper half is a rigid
// body: it slides down the slope of the cut, tips off and falls onto the dais, simulated once at load (gravity,
// contacts with the floor at every sample point, friction, a little bounce) and then looked up by time.
import * as THREE from 'three/webgpu';
import {
  positionGeometry, attribute, texture, vec2, vec3, float, uniform, dot, abs, smoothstep, mix, exp, frontFacing, max, sin,
} from 'three/tsl';
import { cellWall, GOLEM_MARKS } from './cast.js';

export function createCleave({ golem, plane, cutAt, time, tint, floorAt, slide = 0.2 }) {
  const skin = golem.skin;
  skin.updateMatrixWorld(true);
  skin.skeleton.update();
  const g0 = skin.geometry;
  const n = g0.attributes.position.count;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), body = new Float32Array(n * 3);
  const v = new THREE.Vector3(), v4 = new THREE.Vector4(), nm = new THREE.Matrix3().getNormalMatrix(skin.matrixWorld);
  const bb = golem.bb, H = bb.max.y - bb.min.y;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(g0.attributes.position, i);
    body.set([v.x / H, (v.y - bb.min.y) / H, v.z / H], i * 3);
    skin.applyBoneTransform(i, v);
    v.applyMatrix4(skin.matrixWorld);
    P.set([v.x, v.y, v.z], i * 3);
    v4.set(g0.attributes.normal.getX(i), g0.attributes.normal.getY(i), g0.attributes.normal.getZ(i), 0);
    skin.applyBoneTransform(i, v4);
    v.set(v4.x, v4.y, v4.z).applyMatrix3(nm).normalize();
    Nn.set([v.x, v.y, v.z], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  geo.setAttribute('uv', g0.attributes.uv);
  geo.setAttribute('aBody', new THREE.BufferAttribute(body, 3));
  geo.setIndex(g0.index);
  geo.computeBoundingSphere();
  // each half draws only the triangles on its side of the cut (and those across it)
  const sideOf = (i) => (P[i * 3] - plane.point.x) * plane.normal.x + (P[i * 3 + 1] - plane.point.y) * plane.normal.y + (P[i * 3 + 2] - plane.point.z) * plane.normal.z;
  const ix = g0.index.array, up = [], dn = [];
  for (let k = 0; k < ix.length; k += 3) {
    const a = sideOf(ix[k]), b = sideOf(ix[k + 1]), c = sideOf(ix[k + 2]);
    if (Math.max(a, b, c) > -0.02) up.push(ix[k], ix[k + 1], ix[k + 2]);
    if (Math.min(a, b, c) < 0.02) dn.push(ix[k], ix[k + 1], ix[k + 2]);
  }
  const half = (list) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(list); g.boundingSphere = geo.boundingSphere; return g; };
  const geoUp = half(up), geoDn = half(dn);

  // ---- the look of both halves
  const old = skin.material;
  const U = { eyes: uniform(1), furnace: uniform(1), power: uniform(1) };
  const pP = uniform(plane.point.clone()), pN = uniform(plane.normal.clone().normalize());
  const side = dot(positionGeometry.sub(pP), pN);
  const age = time.sub(cutAt).max(0);
  const heat = exp(age.div(-1.8)).mul(0.8).add(0.2);
  const bp = attribute('aBody', 'vec3');
  const q = vec2(bp.x.add(bp.z.mul(0.7)), bp.y);
  const lines = smoothstep(0.075, 0.015, cellWall(q.div(0.042))).add(smoothstep(0.06, 0.012, cellWall(q.div(0.017).add(7.3))).mul(0.25));
  const spread = smoothstep(age.mul(0.9).add(0.05).min(0.55), 0.0, abs(side));
  const rim = smoothstep(0.05, 0.0, abs(side));
  const hot = (k) => mix(mix(vec3(0.6, 0.06, 0.01), vec3(1.0, 0.4, 0.07), smoothstep(0.2, 0.55, k)), vec3(1.0, 0.92, 0.75), smoothstep(0.7, 1.0, k));
  const M = GOLEM_MARKS;
  const rel = vec2(bp.x.sub(M.fx), bp.y.sub(M.fy));
  const inFurnace = smoothstep(M.fr, M.fr * 0.8, rel.length().add(smoothstep(0.0, 0.02, float(M.fz).sub(bp.z).sub(0.12))));
  const eL = bp.sub(vec3(M.ex, M.ey, M.ez)).length(), eR = bp.sub(vec3(-M.ex, M.ey, M.ez)).length();
  const eye = smoothstep(M.er, M.er * 0.6, eL.min(eR));
  const make = (keepUpper) => {
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
    m.normalMap = old.normalMap; m.roughnessMap = old.roughnessMap; m.metalnessMap = old.metalnessMap;
    m.metalness = old.metalness; m.roughness = old.roughness;
    const base = old.map ? texture(old.map).rgb : vec3(0.3);
    const stone = tint ? base.mul(tint(positionGeometry)) : base;
    const scorch = float(1).sub(spread.mul(0.45));
    // inside the shell: molten, brightest near the cut
    const deep = smoothstep(0.45, 0.0, abs(side));
    const inner = hot(deep.mul(heat).mul(1.1)).mul(deep.mul(2.5).add(0.4)).mul(heat.mul(1.3));
    const outer = hot(heat).mul(rim.mul(4).add(lines.mul(spread).mul(2.2))).mul(heat)
      .add(vec3(1.0, 0.45, 0.08).mul(inFurnace).mul(U.furnace).mul(4))
      .add(vec3(1.0, 0.75, 0.38).mul(eye).mul(U.eyes).mul(5));
    m.colorNode = frontFacing.select(stone.mul(scorch), vec3(0.02, 0.01, 0.005));
    m.emissiveNode = frontFacing.select(outer, inner).mul(U.power);
    m.maskNode = keepUpper ? side.greaterThan(0) : side.lessThan(0);
    const mesh = new THREE.Mesh(keepUpper ? geoUp : geoDn, m);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    return mesh;
  };
  const upper = make(true), lower = make(false);

  // ---- the upper half as a rigid body
  const pts = [];
  for (let i = 0; i < n; i += 23) {
    v.fromArray(P, i * 3);
    if (v.clone().sub(plane.point).dot(plane.normal) > 0.02) pts.push(v.clone());
  }
  const c0 = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  const r0 = pts.map((p) => p.clone().sub(c0));
  const mass = 1;
  const Ib = new THREE.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0);
  {
    const e = Ib.elements, w = mass / r0.length;
    for (const r of r0) {
      const rr = r.lengthSq();
      e[0] += w * (rr - r.x * r.x); e[4] += w * (rr - r.y * r.y); e[8] += w * (rr - r.z * r.z);
      e[1] -= w * r.x * r.y; e[3] -= w * r.x * r.y; e[2] -= w * r.x * r.z; e[6] -= w * r.x * r.z; e[5] -= w * r.y * r.z; e[7] -= w * r.y * r.z;
    }
  }
  const IbInv = Ib.clone().invert();
  // down the slope of the cut, and the way it tips as it comes off
  const g = new THREE.Vector3(0, -9.8, 0);
  const nrm = plane.normal.clone().normalize();
  const downhill = g.clone().sub(nrm.clone().multiplyScalar(g.dot(nrm))).normalize();
  const slope = Math.acos(Math.min(1, Math.abs(nrm.y)));
  const acc = 9.8 * (Math.sin(slope) - 0.3 * Math.cos(slope));
  const hz = new THREE.Vector3(downhill.x, 0, downhill.z).normalize();
  const tipAxis = new THREE.Vector3(0, 1, 0).cross(hz).normalize();
  const HZ = 240, T = 8;
  const steps = Math.ceil(T * HZ);
  const C = new Float32Array(steps * 3), Q = new Float32Array(steps * 4);
  const c = c0.clone(), vel = new THREE.Vector3(), w = new THREE.Vector3(), qq = new THREE.Quaternion();
  const R = new THREE.Matrix3(), Iw = new THREE.Matrix3(), tmp = new THREE.Vector3(), r = new THREE.Vector3(), vp = new THREE.Vector3();
  let firstContact = -1, resting = false;
  for (let s = 0; s < steps; s++) {
    const t = s / HZ, dt = 1 / HZ;
    C.set([c.x, c.y, c.z], s * 3); Q.set([qq.x, qq.y, qq.z, qq.w], s * 4);
    if (t < slide) {
      // sliding on the cut
      const sNow = 0.5 * acc * t * t;
      c.copy(c0).addScaledVector(downhill, sNow + 0.5 * acc * (2 * t * dt + dt * dt));
      vel.copy(downhill).multiplyScalar(acc * (t + dt));
      const ang = 2.6 * Math.max(0, t - slide * 0.4) ** 2;
      qq.setFromAxisAngle(tipAxis, ang);
      w.copy(tipAxis).multiplyScalar(5.2 * Math.max(0, t + dt - slide * 0.4));
      continue;
    }
    if (resting) continue;
    vel.addScaledVector(g, dt);
    vel.multiplyScalar(Math.exp(-0.05 * dt));
    w.multiplyScalar(Math.exp(-0.25 * dt));
    c.addScaledVector(vel, dt);
    const dq = new THREE.Quaternion(w.x * dt * 0.5, w.y * dt * 0.5, w.z * dt * 0.5, 0).multiply(qq);
    qq.set(qq.x + dq.x, qq.y + dq.y, qq.z + dq.z, qq.w + dq.w).normalize();
    R.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(qq));
    Iw.copy(R).multiply(IbInv).multiply(R.clone().transpose());
    // contacts: every sample point below the floor gets an impulse (a few passes)
    for (let pass = 0; pass < 3; pass++) {
      let deepest = 0;
      for (const rb of r0) {
        r.copy(rb).applyMatrix3(R);
        tmp.copy(c).add(r);
        const fy = floorAt(tmp.x, tmp.z);
        const pen = fy - tmp.y;
        if (pen <= 0) continue;
        if (firstContact < 0) firstContact = t;
        deepest = Math.max(deepest, pen);
        vp.copy(w).cross(r).add(vel);
        if (vp.y >= 0) continue;
        const rn = new THREE.Vector3().crossVectors(r, new THREE.Vector3(0, 1, 0));
        const k = 1 / mass + new THREE.Vector3().crossVectors(rn.clone().applyMatrix3(Iw), r).y;
        const j = -(1 + 0.18) * vp.y / k;
        const J = new THREE.Vector3(0, j, 0);
        // friction against the sliding
        const vt = new THREE.Vector3(vp.x, 0, vp.z);
        const vtl = vt.length();
        if (vtl > 1e-4) J.addScaledVector(vt.normalize(), -Math.min(0.55 * j, vtl / k));
        vel.addScaledVector(J, 1 / mass);
        w.add(new THREE.Vector3().crossVectors(r, J).applyMatrix3(Iw));
      }
      if (deepest > 0) c.y += deepest * 0.6;
    }
    if (firstContact >= 0 && vel.length() < 0.05 && w.length() < 0.08 && t > firstContact + 0.4) resting = true;
  }
  const last = (steps - 1) * 3;
  for (let s = 1; s < steps; s++) if (C[s * 3] === 0 && C[s * 3 + 1] === 0 && C[s * 3 + 2] === 0) { C.set(C.slice(last, last + 3), s * 3); }
  // fill the frames after it came to rest
  for (let s = 1; s < steps; s++) {
    if (Q[s * 4 + 3] === 0 && Q[s * 4] === 0 && Q[s * 4 + 1] === 0 && Q[s * 4 + 2] === 0) { Q.set(Q.slice((s - 1) * 4, s * 4), s * 4); C.set(C.slice((s - 1) * 3, s * 3), s * 3); }
  }

  const mT = new THREE.Matrix4(), mR = new THREE.Matrix4(), mC = new THREE.Matrix4().makeTranslation(-c0.x, -c0.y, -c0.z);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ca = new THREE.Vector3(), cb = new THREE.Vector3();
  // where the upper half is (centre, turn) at a fight time
  function upperAt(p, outC, outQ) {
    const a = Math.max(0, (p - cutAt) * HZ);
    const s = Math.min(steps - 2, Math.floor(a)), f = Math.min(1, a - s);
    ca.fromArray(C, s * 3); cb.fromArray(C, s * 3 + 3);
    qa.fromArray(Q, s * 4); qb.fromArray(Q, s * 4 + 4);
    outC.lerpVectors(ca, cb, f);
    outQ.slerpQuaternions(qa, qb, f);
  }
  const cc = new THREE.Vector3(), qc = new THREE.Quaternion();
  function update(p) {
    const on = p >= cutAt;
    skin.visible = !on;
    upper.visible = on; lower.visible = on;
    if (!on) return;
    upperAt(p, cc, qc);
    mT.makeTranslation(cc.x, cc.y, cc.z);
    mR.makeRotationFromQuaternion(qc);
    upper.matrix.copy(mT).multiply(mR).multiply(mC);
    upper.matrixWorldNeedsUpdate = true;
    lower.matrix.identity();
    lower.matrixWorldNeedsUpdate = true;
  }
  return { upper, lower, update, U, c0, firstContact: firstContact >= 0 ? cutAt + firstContact : null, upperAt, pts: r0.length };
}
