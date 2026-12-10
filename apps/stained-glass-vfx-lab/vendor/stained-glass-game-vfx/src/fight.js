// The fight's effects: stained-glass blades and their trails, sparks and glass splinters, star flashes, the prism
// beam with its rings, shockwave rings, stone chunks, smoke and the orb in her hands. Every system is a function of
// the piece's clock: bursts, flashes and smoke are worked out on the graphics card from when and where they start;
// blades, beam, rings and chunks are placed from the CPU each frame from paths decided once at load.
import * as THREE from 'three/webgpu';
import {
  attribute, vec2, vec3, vec4, float, uniform, uv, sin, cos, exp, max, min, mix, smoothstep, clamp, length, normalize, cross,
  cameraPosition, dot, abs, atan, fract, pow, floor, positionGeometry, normalView, positionView, instanceIndex, texture, texture3D,
} from 'three/tsl';

const rngOf = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

// ---------------------------------------------------------------- blades
// A long kite of stained glass: two coloured halves either side of a white-hot spine, a dark lead rim.
function bladeGeometry() {
  const L = 0.78, W = 0.15, T = 0.025;
  // tip (front, +z), tail (back, -z), widest a third of the way from the tail
  const P = [[0, 0, L * 0.62], [W / 2, 0, -L * 0.05], [0, 0, -L * 0.38], [-W / 2, 0, -L * 0.05], [0, T, 0.02], [0, -T, 0.02]];
  const pos = [], u = [];
  // each face carries (across, along) in uv: across -1..1 from the left edge to the right, along 0 tail .. 1 tip
  const UV = [[0, 1], [1, 0.4], [0, 0], [-1, 0.4], [0, 0.45], [0, 0.45]];
  const tri = (a, b, c) => { for (const i of [a, b, c]) { pos.push(...P[i]); u.push(...UV[i]); } };
  tri(0, 1, 4); tri(1, 2, 4); tri(2, 3, 4); tri(3, 0, 4);
  tri(0, 5, 1); tri(1, 5, 2); tri(2, 5, 3); tri(3, 5, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.computeVertexNormals();
  return g;
}

export function createBlades(count) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: true });
  const c = uv();
  const across = abs(c.x);
  const tint = attribute('aTint', 'vec3');
  const spine = smoothstep(0.22, 0.0, across);                  // the hot line down the middle
  const rim = smoothstep(0.78, 0.95, across);                    // lead at the edges
  const facet = sin(c.y.mul(23).add(c.x.mul(9))).mul(0.12).add(0.95);
  const body = tint.mul(2.2).mul(facet);
  mat.colorNode = mix(mix(body, vec3(1.0, 0.95, 0.85).mul(4.5), spine.mul(0.85)), vec3(0.04, 0.035, 0.03), rim.mul(0.8));
  mat.opacityNode = float(1);
  const geo = bladeGeometry();
  const tintAttr = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  geo.setAttribute('aTint', tintAttr);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, hide);

  // trails: one ribbon per blade through its last stretch of path, all in one mesh
  const N = 18;
  const tPos = new Float32Array(count * (N + 1) * 2 * 3), tUv = new Float32Array(count * (N + 1) * 2 * 2), tCol = new Float32Array(count * (N + 1) * 2 * 3);
  const idx = [];
  for (let b = 0; b < count; b++) for (let i = 0; i <= N; i++) {
    const v0 = (b * (N + 1) + i) * 2;
    tUv.set([i / N, 0, i / N, 1], v0 * 2);
    if (i < N) idx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(tUv, 2));
  tg.setAttribute('aCol', new THREE.BufferAttribute(tCol, 3));
  tg.setIndex(idx);
  const tm = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const tu = uv();
  const acr = float(1).sub(abs(tu.y.sub(0.5)).mul(2));
  const along = float(1).sub(tu.x);
  tm.colorNode = mix(attribute('aCol', 'vec3').mul(3.2), vec3(1, 0.95, 0.85).mul(4), smoothstep(0.62, 0.95, acr).mul(along)).mul(acr.pow(1.2)).mul(along.pow(1.1));
  tm.opacityNode = float(1);
  const trail = new THREE.Mesh(tg, tm);
  trail.frustumCulled = false;
  trail.renderOrder = 7;

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), cam = new THREE.Vector3();
  // place(i, pos, dir, roll, scale, color): dir = the way the tip points
  function place(i, pos, dir, roll, scale) {
    fwd.copy(dir).normalize();
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), fwd);
    const r = new THREE.Quaternion().setFromAxisAngle(fwd, roll);
    q.premultiply(r);
    m.compose(pos, q, sv.setScalar(scale));
    mesh.setMatrixAt(i, m);
  }
  function hideAll() { for (let i = 0; i < count; i++) mesh.setMatrixAt(i, hide); }
  // ribbon for blade b from a path function f(age) (age 0 = now), width w, fading if alpha < 1
  const rp = new THREE.Vector3(), rp2 = new THREE.Vector3();
  function ribbon(b, f, span, w, color, alpha, camera) {
    cam.copy(camera.position);
    for (let i = 0; i <= N; i++) {
      const p = f((i / N) * span, rp), p2 = f((i / N) * span + 0.004, rp2);
      fwd.subVectors(p, p2).normalize();
      side.subVectors(cam, p).cross(fwd).normalize();
      const ww = w * (1 - i / N) * alpha;
      const o = (b * (N + 1) + i) * 6;
      tPos.set([p.x + side.x * ww, p.y + side.y * ww, p.z + side.z * ww, p.x - side.x * ww, p.y - side.y * ww, p.z - side.z * ww], o);
      tCol.set([color.r, color.g, color.b, color.r, color.g, color.b], o);
    }
  }
  function clearRibbon(b) { const o = b * (N + 1) * 6; tPos.fill(0, o, o + (N + 1) * 6); }
  function commit() { mesh.instanceMatrix.needsUpdate = true; tintAttr.needsUpdate = true; tg.attributes.position.needsUpdate = true; tg.attributes.aCol.needsUpdate = true; }
  function setColor(i, c) { tintAttr.setXYZ(i, c.r, c.g, c.b); }
  return { mesh, trail, place, hideAll, ribbon, clearRibbon, commit, hide, setColor };
}

// ---------------------------------------------------------------- bursts: sparks and glass splinters
// list of { at: [x,y,z], t, n, speed: [lo,hi], up, life: [lo,hi], kind: 0 spark | 1 splinter, color: [r,g,b], dir: [x,y,z] (bias), spread, floor }
export function createBursts(list, time) {
  const total = list.reduce((a, b) => a + b.n, 0);
  const A = new Float32Array(total * 4), D = new Float32Array(total * 4), P = new Float32Array(total * 4), C = new Float32Array(total * 4);
  const r = rngOf(777);
  let k = 0;
  for (const b of list) {
    const bias = new THREE.Vector3(...(b.dir || [0, 1, 0])).normalize();
    for (let i = 0; i < b.n; i++, k++) {
      // a direction around the bias, spread wide
      const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(b.spread ?? 1).add(bias).normalize();
      v.y += b.up ?? 0.2;
      v.normalize();
      A.set([b.at[0], b.at[1], b.at[2], b.t + r() * (b.jitter ?? 0.02)], k * 4);
      D.set([v.x, v.y, v.z, b.speed[0] + (b.speed[1] - b.speed[0]) * Math.pow(r(), 1.6)], k * 4);
      P.set([b.life[0] + (b.life[1] - b.life[0]) * r(), 0.5 + r(), b.kind, b.floor ?? 0], k * 4);
      C.set([b.color[0], b.color[1], b.color[2], r()], k * 4);
    }
  }
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
  geo.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4));
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
  geo.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4));
  const a = attribute('aA', 'vec4'), d = attribute('aD', 'vec4'), p = attribute('aP', 'vec4'), cc = attribute('aC', 'vec4');
  const U = { power: uniform(1) };
  const age = time.sub(a.w);
  const kind = p.z;                                   // 0 spark, 1 glass splinter, 2 light drawn inward (no weight)
  const gather = kind.greaterThan(1.5);
  const kk = min(kind, float(1));
  const drag = gather.select(float(2.2), mix(float(2.2), float(1.3), kk));
  const grav = gather.select(float(0), mix(float(7.5), float(9.0), kk));
  const posAt = (t) => {
    const tt = max(t, 0);
    const fly = float(1).sub(exp(drag.mul(tt).negate())).div(drag);
    const q = a.xyz.add(d.xyz.mul(d.w).mul(fly)).add(vec3(0, -0.5, 0).mul(grav).mul(tt).mul(tt));
    return vec3(q.x, max(q.y, p.w.add(0.015)), q.z);
  };
  const head = posAt(age), tail = posAt(age.sub(gather.select(float(0.07), mix(float(0.03), float(0.012), kk))));
  const along = head.sub(tail);
  const sideV = normalize(cross(along.add(vec3(1e-4, 0, 0)), head.sub(cameraPosition)));
  const c = uv();
  const wide = mix(mix(float(0.009), float(0.024), p.y.sub(0.5)), float(0.018), kk);
  const life = age.div(p.x);
  const alive = smoothstep(0.0, 0.01, age).mul(float(1).sub(smoothstep(0.7, 1.0, life)));
  const mat = new THREE.NodeMaterial();
  mat.transparent = true; mat.depthWrite = false; mat.blending = THREE.AdditiveBlending; mat.side = THREE.DoubleSide;
  // splinters are short and tumble (a little width along the path), sparks are pure streaks
  const placed = mix(tail, head, c.x).add(sideV.mul(c.y.sub(0.5)).mul(wide)).add(along.mul(c.y.sub(0.5)).mul(kk.mul(0.6).mul(gather.select(float(0), float(1)))));
  mat.positionNode = age.greaterThan(0).and(life.lessThan(1)).select(placed, vec3(0, -200, 0));
  const hot = float(1).sub(life).max(0);
  const sparkCol = mix(vec3(1.0, 0.25, 0.04), vec3(1.0, 0.85, 0.55), hot.mul(hot)).mul(mix(float(1.2), float(6), hot));
  const twinkle = pow(sin(age.mul(38).add(cc.w.mul(30))).mul(0.5).add(0.5), 3).mul(3).add(0.6);
  const glassCol = cc.xyz.mul(2.2).mul(twinkle).add(vec3(0.6).mul(twinkle.sub(1).max(0)));
  const soft = float(1).sub(c.y.sub(0.5).abs().mul(2)).max(0).mul(c.x.mul(0.7).add(0.3));
  mat.fragmentNode = vec4(mix(sparkCol, glassCol, kk).mul(soft).mul(alive).mul(U.power), 1);
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, total));
  const m = new THREE.Matrix4();
  for (let i = 0; i < total; i++) mesh.setMatrixAt(i, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return { mesh, U, total };
}

// ---------------------------------------------------------------- star flashes
// list of { at, t, size, life, color, rays }
export function createFlashes(list, time) {
  const n = Math.max(1, list.length);
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
  list.forEach((f, i) => { A.set([...f.at, f.t], i * 4); B.set([f.size, f.life, f.rays ?? 6, i * 1.37], i * 4); C.set([...f.color, f.core ?? 1], i * 4); });
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
  geo.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
  geo.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4));
  const a = attribute('aA', 'vec4'), b = attribute('aB', 'vec4'), cc = attribute('aC', 'vec4');
  const U = { power: uniform(1) };
  const age = time.sub(a.w);
  const k = age.div(b.y);
  const on = smoothstep(-0.001, 0.0, age).mul(float(1).sub(smoothstep(0.6, 1.0, k)));
  const toCam = normalize(cameraPosition.sub(a.xyz));
  const right = normalize(cross(vec3(0, 1, 0), toCam));
  const upv = cross(toCam, right);
  const grow = float(0.55).add(float(0.45).mul(smoothstep(0.0, 0.25, k)));
  const c = uv().sub(0.5);
  const mat = new THREE.NodeMaterial();
  mat.transparent = true; mat.depthWrite = false; mat.blending = THREE.AdditiveBlending;
  const showing = age.greaterThan(0).and(k.lessThan(1)).select(float(1), float(0));     // dead ones collapse to nothing
  mat.positionNode = a.xyz.add(toCam.mul(0.2)).add(right.mul(c.x.mul(b.x).mul(grow).mul(showing))).add(upv.mul(c.y.mul(b.x).mul(grow).mul(showing)));
  const r = length(c).mul(2);
  const ang = atan(c.y, c.x).add(b.w);
  const rays = pow(abs(cos(ang.mul(b.z).mul(0.5))), 18).mul(smoothstep(1.0, 0.0, r)).mul(float(1).sub(k).max(0));
  const core = exp(r.mul(r).mul(-18)).mul(float(1.6).sub(k));
  const halo = exp(r.mul(-6)).mul(0.3);
  const fade = float(1).sub(k).max(0);
  mat.fragmentNode = vec4(mix(cc.xyz, vec3(1), 0.35).mul(rays.mul(5).add(halo)).add(vec3(1, 0.97, 0.9).mul(core.mul(cc.w).mul(8))).mul(on).mul(fade).mul(U.power), 1);
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  return { mesh, U };
}

// ---------------------------------------------------------------- smoke: hand-drawn puffs, toon shaded
// list of { at, t, vel, life, size: [s0, s1], dark, fire }
export function createSmoke(list, time, lightDir) {
  const n = Math.max(1, list.length);
  const A = new Float32Array(n * 4), V = new Float32Array(n * 4), Z = new Float32Array(n * 4);
  list.forEach((s, i) => { A.set([...s.at, s.t], i * 4); V.set([...s.vel, s.life], i * 4); Z.set([s.size[0], s.size[1], i * 0.731, s.fire ?? 0], i * 4); });
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
  geo.setAttribute('aV', new THREE.InstancedBufferAttribute(V, 4));
  geo.setAttribute('aZ', new THREE.InstancedBufferAttribute(Z, 4));
  const a = attribute('aA', 'vec4'), v = attribute('aV', 'vec4'), z = attribute('aZ', 'vec4');
  const U = { power: uniform(1) };
  const age = time.sub(a.w);
  const k = clamp(age.div(v.w), 0, 1);
  const tt = max(age, 0);
  const fly = float(1).sub(exp(tt.mul(-2.6))).div(2.6);
  const centre = a.xyz.add(v.xyz.mul(fly)).add(vec3(0, 0.35, 0).mul(tt));
  const size = mix(z.x, z.y, float(1).sub(pow(float(1).sub(k), 2.2)));
  const toCam = normalize(cameraPosition.sub(centre));
  const right = normalize(cross(vec3(0, 1, 0), toCam));
  const upv = cross(toCam, right);
  const c = uv().sub(0.5);
  const spin = z.z.mul(6.28).add(tt.mul(0.4));
  const cr = vec2(c.x.mul(cos(spin)).sub(c.y.mul(sin(spin))), c.x.mul(sin(spin)).add(c.y.mul(cos(spin))));
  const mat = new THREE.NodeMaterial();
  mat.transparent = true; mat.depthWrite = false;
  const showing = age.greaterThan(0).and(age.lessThan(v.w)).select(float(1), float(0));
  mat.positionNode = centre.add(right.mul(c.x.mul(size).mul(showing))).add(upv.mul(c.y.mul(size).mul(showing)));
  // a lumpy round shape that thins from its edge as it ages; three steps of shade lit from above
  const lump = sin(atan(cr.y, cr.x).mul(5).add(z.z.mul(9))).mul(0.05).add(sin(atan(cr.y, cr.x).mul(9).add(z.z.mul(4))).mul(0.03));
  const r = length(cr).mul(2).add(lump);
  const edge = float(0.92).sub(k.mul(k).mul(0.55));
  const shape = smoothstep(edge, edge.sub(0.06), r);
  const nz = vec3(cr.x.mul(2), cr.y.mul(2), float(1).sub(r.mul(r)).max(0).sqrt());
  const lit = dot(normalize(nz), normalize(vec3(-0.4, 0.8, 0.45)));
  const band = smoothstep(0.15, 0.2, lit).mul(0.5).add(smoothstep(0.6, 0.65, lit).mul(0.5));
  const base = mix(vec3(0.03, 0.028, 0.03), vec3(0.15, 0.135, 0.13), band);
  const fireGlow = vec3(1.0, 0.38, 0.07).mul(z.w).mul(exp(tt.mul(-3.2))).mul(smoothstep(0.25, -0.4, cr.y).add(0.1)).mul(1.0);
  const opacity = shape.mul(smoothstep(0.0, 0.08, k)).mul(float(1).sub(smoothstep(0.55, 1.0, k))).mul(0.92).mul(U.power);
  mat.colorNode = base.add(fireGlow);
  mat.opacityNode = opacity;
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return { mesh, U };
}

// ---------------------------------------------------------------- the beam
export function createBeam(time) {
  const U = { power: uniform(0), len: uniform(1), width: uniform(1) };
  const group = new THREE.Group();
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 28, 24, true);
  cyl.translate(0, 0.5, 0);                                    // from the base (her hands) to y = 1 (him)
  const c = uv();
  // core: white-hot, a touch of flicker running along it
  const coreM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const flick = sin(c.y.mul(U.len).mul(9).sub(time.mul(70))).mul(0.12).add(0.9);
  const fres = abs(dot(normalize(normalView), normalize(positionView.negate())));
  coreM.colorNode = vec3(1.0, 0.97, 0.92).mul(fres.pow(0.6)).mul(7).mul(flick).mul(U.power);
  coreM.opacityNode = float(1);
  const core = new THREE.Mesh(cyl, coreM);
  // sheath: prism bands round it, spirals running toward him, soft at its silhouette
  const sheathM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const hue = fract(c.x.add(c.y.mul(U.len).mul(0.35)).sub(time.mul(1.6)));
  const rainbow = vec3(
    clamp(abs(hue.mul(6).sub(3)).sub(1), 0, 1),
    clamp(float(2).sub(abs(hue.mul(6).sub(2))), 0, 1),
    clamp(float(2).sub(abs(hue.mul(6).sub(4))), 0, 1),
  );
  const spiral = pow(abs(sin(c.x.mul(Math.PI * 3).add(c.y.mul(U.len).mul(2.2)).sub(time.mul(26)))), 14);
  const rim = fres.pow(1.8);
  sheathM.colorNode = rainbow.mul(spiral.mul(3.5).add(0.5)).mul(rim).mul(1.6).mul(U.power);
  sheathM.opacityNode = float(1);
  const sheath = new THREE.Mesh(cyl, sheathM);
  core.renderOrder = 12; sheath.renderOrder = 12;
  core.frustumCulled = false; sheath.frustumCulled = false;
  group.add(core, sheath);
  // rings that run along it
  const ringGeo = new THREE.PlaneGeometry(1, 1);
  const ringM = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ru = uv().sub(0.5).mul(2);
  const rr = length(ru);
  const ringA = uniform(1);
  ringM.colorNode = vec3(0.85, 0.9, 1.0).mul(exp(rr.sub(0.86).div(0.05).pow(2).negate())).mul(3).mul(U.power);
  ringM.opacityNode = float(1);
  const rings = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(ringGeo, ringM); m.renderOrder = 12; m.frustumCulled = false; group.add(m); return m; });
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), q = new THREE.Quaternion();
  function place(from, to, power, t) {
    dir.subVectors(to, from);
    const L = dir.length();
    dir.normalize();
    q.setFromUnitVectors(up, dir);
    const w = 1 + 0.12 * Math.sin(t * 47) * Math.sin(t * 13);
    core.position.copy(from); core.quaternion.copy(q); core.scale.set(0.085 * w, L, 0.085 * w);
    sheath.position.copy(from); sheath.quaternion.copy(q); sheath.scale.set(0.36 * w, L, 0.36 * w);
    U.len.value = L; U.power.value = power;
    group.visible = power > 0.002;
    // four rings racing from her hands to him, each growing as it goes
    const qr = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    rings.forEach((m, i) => {
      const s = (t * 2.4 + i / 4) % 1;
      m.position.copy(from).addScaledVector(dir, s * L);
      m.quaternion.copy(qr);
      m.scale.setScalar(0.5 + 1.2 * s);
    });
  }
  return { group, place, U };
}

// ---------------------------------------------------------------- shockwave rings (flat, glowing edge)
export function createShockRings(list, time) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const meshes = list.map((r) => {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const U = { k: uniform(0) };
    const ru = uv().sub(0.5).mul(2);
    const rr = length(ru);
    const band = exp(rr.sub(0.9).div(mix(float(0.018), float(0.045), U.k)).pow(2).negate());
    const inner = smoothstep(0.9, 0.2, rr).mul(0.05);
    m.colorNode = vec3(...r.color).mul(band.mul(1.9).add(inner)).mul(float(1).sub(U.k).pow(1.8));
    m.opacityNode = float(1);
    const mesh = new THREE.Mesh(geo, m);
    mesh.renderOrder = 11;
    mesh.frustumCulled = false;
    mesh.visible = false;
    return { mesh, U, def: r };
  });
  const z = new THREE.Vector3(0, 0, 1);
  function update(t) {
    for (const { mesh, U, def } of meshes) {
      const k = (t - def.t) / def.life;
      mesh.visible = k > 0 && k < 1;
      if (!mesh.visible) continue;
      U.k.value = k;
      mesh.position.set(...def.at);
      mesh.quaternion.setFromUnitVectors(z, new THREE.Vector3(...def.normal).normalize());
      mesh.scale.setScalar(2 * def.radius * (1 - Math.pow(1 - k, 2.4)));
    }
  }
  return { meshes: meshes.map((m) => m.mesh), update };
}

// ---------------------------------------------------------------- stone chunks
// list of { at, vel, t, size, spin, floorAt(x,z) }; paths worked out once (gravity, bounces), then looked up by time
function rockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const r = rngOf(seed);
  const p = g.attributes.position;
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, 0.72 + 0.4 * r());
    const s = seen.get(key);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
// a broken flag of the floor: a flat, uneven slab with a jagged outline
function slabGeometry(seed) {
  const r = rngOf(seed);
  const n = 6 + Math.floor(r() * 3);
  const shape = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.5, rr = 0.7 + 0.45 * r();
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr * (0.6 + 0.3 * r());
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.38, bevelEnabled: false });
  g.translate(0, 0, -0.19);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (r() - 0.5) * 0.06);
  g.computeVertexNormals();
  return g;
}
export function createDebris(list, endTime, { shape = 'rock', color = [0.16, 0.13, 0.11], heatFade = 2.2, glow = 2.2, grain = null, noiseTex = null } = {}) {
  const HZ = 120;
  const paths = list.map((c, i) => {
    const r = rngOf(1000 + i * 17);
    const steps = Math.ceil((endTime - c.t) * HZ) + 2;
    const P = new Float32Array(steps * 3), R = new Float32Array(steps * 3);
    const p = new THREE.Vector3(...c.at), v = new THREE.Vector3(...c.vel);
    const w = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(c.spin);
    const rot = new THREE.Vector3(r() * 6, r() * 6, r() * 6);
    for (let s = 0; s < steps; s++) {
      P.set([p.x, p.y, p.z], s * 3); R.set([rot.x, rot.y, rot.z], s * 3);
      const dt = 1 / HZ;
      v.y -= 9.8 * dt;
      v.multiplyScalar(Math.exp(-0.15 * dt));
      p.addScaledVector(v, dt);
      rot.addScaledVector(w, dt);
      const fy = c.floorAt(p.x, p.z) + c.size * (c.rest ?? 0.55);
      if (p.y < fy) {
        p.y = fy;
        if (v.y < 0) { v.y = -v.y * 0.32; v.x *= 0.6; v.z *= 0.6; w.multiplyScalar(0.55); }
        if (Math.abs(v.y) < 0.25) {
          v.y = 0; v.x *= 0.9; v.z *= 0.9; w.multiplyScalar(0.8);
          // come to rest lying flat
          rot.x += (Math.round(rot.x / Math.PI) * Math.PI - rot.x) * 0.2;
          rot.z += (Math.round(rot.z / Math.PI) * Math.PI - rot.z) * 0.2;
        }
      }
    }
    return { P, R, steps, def: c };
  });
  const groups = shape === 'slab' ? [slabGeometry(11), slabGeometry(29), slabGeometry(47)] : [rockGeometry(11), rockGeometry(29), rockGeometry(47)];
  const U = { };
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0.05 });
  const heat = attribute('aHeat', 'float');
  // stone: the floor's own limestone for slabs (its grain laid across the slab), dark rock for the spikes' chunks
  const pg = positionGeometry;
  const g = grain ? texture(grain, pg.xz.mul(0.45).add(pg.y.mul(0.3))).rgb : vec3(0.5);
  const lum = dot(g, vec3(0.3, 0.5, 0.2));
  mat.colorNode = vec3(...color).mul(smoothstep(0.05, 0.5, lum).mul(0.6).add(0.6));
  // hot veins through the broken stone, cooling
  if (noiseTex) {
    const nz = texture3D(noiseTex).sample(pg.mul(0.8).add(vec3(0.3, 0.7, 0.1))).level(0);
    mat.colorNode = mat.colorNode.mul(nz.g.mul(0.7).add(0.55));
    mat.emissiveNode = vec3(1.0, 0.34, 0.06).mul(heat).mul(smoothstep(0.86, 0.97, nz.a)).mul(glow);
  } else mat.emissiveNode = vec3(0);
  const meshes = groups.map((g) => {
    const m = new THREE.InstancedMesh(g, mat, list.length);
    m.geometry = g.clone();
    m.geometry.setAttribute('aHeat', new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1));
    m.castShadow = true;
    m.frustumCulled = false;
    return m;
  });
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function update(t) {
    paths.forEach((path, i) => {
      const gi = i % 3, m = meshes[gi];
      for (let g = 0; g < 3; g++) if (g !== gi) meshes[g].setMatrixAt(i, zero);
      const a = (t - path.def.t) * HZ;
      if (a < 0) { m.setMatrixAt(i, zero); return; }
      const s = Math.min(path.steps - 2, Math.floor(a)), f = Math.min(1, a - s);
      pos.set(path.P[s * 3] + (path.P[s * 3 + 3] - path.P[s * 3]) * f, path.P[s * 3 + 1] + (path.P[s * 3 + 4] - path.P[s * 3 + 1]) * f, path.P[s * 3 + 2] + (path.P[s * 3 + 5] - path.P[s * 3 + 2]) * f);
      e.set(path.R[s * 3], path.R[s * 3 + 1], path.R[s * 3 + 2]);
      q.setFromEuler(e);
      mx.compose(pos, q, sc.setScalar(path.def.size));
      m.setMatrixAt(i, mx);
      m.geometry.attributes.aHeat.array[i] = Math.max(0, 1 - (t - path.def.t) / heatFade) ** 1.5;
    });
    for (const m of meshes) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aHeat.needsUpdate = true; }
  }
  return { meshes, update, U };
}

// ---------------------------------------------------------------- the orb in her hands
export function createOrb(time) {
  const U = { power: uniform(0) };
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const fres = abs(dot(normalize(normalView), normalize(positionView.negate())));
  const swirl = sin(positionGeometry.y.mul(9).add(atan(positionGeometry.z, positionGeometry.x).mul(3)).sub(time.mul(14))).mul(0.5).add(0.5);
  const hue = fract(atan(positionGeometry.z, positionGeometry.x).div(6.2832).add(time.mul(0.6)));
  const rainbow = vec3(clamp(abs(hue.mul(6).sub(3)).sub(1), 0, 1), clamp(float(2).sub(abs(hue.mul(6).sub(2))), 0, 1), clamp(float(2).sub(abs(hue.mul(6).sub(4))), 0, 1));
  m.colorNode = mix(rainbow.mul(swirl.mul(2).add(0.6)), vec3(1, 0.97, 0.9).mul(4), fres.pow(2.5)).mul(U.power);
  m.opacityNode = float(1);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m);
  mesh.renderOrder = 12;
  mesh.frustumCulled = false;
  return { mesh, U };
}
