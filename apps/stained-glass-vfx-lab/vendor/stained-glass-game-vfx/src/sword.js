// The sword she makes of her shield: a blade of stained glass longer than the arches are high, its guard a small
// rose window, its grip iron. The blade's glass is drawn in the shader: diamond quarries in lead, a line of jewels
// down the middle, a border of beads, colours running from red at the guard to violet at the tip. It shows only as
// far as its pieces have arrived (reveal). Also here: the smear its edge leaves through the swing, and the crescent
// of light it throws down the nave.
import * as THREE from 'three/webgpu';
import {
  uv, vec2, vec3, float, uniform, texture, smoothstep, mix, max, min, abs, fract, floor, sin, length, dot, normalize, exp, clamp,
  normalView, positionView, attribute, time as _t,
} from 'three/tsl';

const hash2 = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
// a palette that runs along the blade: red, amber, gold, green, blue, violet
function palette(x) {
  const k = clamp(x, 0, 1).mul(5);
  const c0 = vec3(0.95, 0.1, 0.07), c1 = vec3(1.0, 0.45, 0.06), c2 = vec3(1.0, 0.78, 0.2), c3 = vec3(0.1, 0.75, 0.42), c4 = vec3(0.12, 0.36, 1.0), c5 = vec3(0.6, 0.18, 1.0);
  return mix(mix(mix(mix(mix(c0, c1, smoothstep(0, 1, k)), c2, smoothstep(1, 2, k)), c3, smoothstep(2, 3, k)), c4, smoothstep(3, 4, k)), c5, smoothstep(4, 5, k));
}

function bladeGeometry(len, wide, thick) {
  const NV = 96, NU = 10;
  const pos = [], uvs = [], idx = [];
  const hw = (v) => {
    const t0 = 0.83;
    if (v < t0) return (wide / 2) * (1 - 0.1 * v);
    const s = (v - t0) / (1 - t0);
    return (wide / 2) * (1 - 0.1 * t0) * Math.pow(Math.max(0, Math.cos(s * Math.PI / 2)), 0.75);
  };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NV; i++) {
      const v = i / NV, w = hw(v);
      for (let j = -NU; j <= NU; j++) {
        const u = j / NU;
        const z = side * (thick / 2) * Math.pow(1 - Math.abs(u), 0.9) * (0.25 + 0.75 * Math.min(1, w / (wide / 2) + 0.15));
        pos.push(u * w, v * len, z);
        uvs.push(u, v);
      }
    }
    const row = 2 * NU + 1;
    for (let i = 0; i < NV; i++) for (let j = 0; j < row - 1; j++) {
      const a = base + i * row + j, b = a + 1, c = a + row, d = c + 1;
      if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function createSword({ len, wide, roseTex }) {
  const U = { power: uniform(0), reveal: uniform(0), flash: uniform(0), heat: uniform(0) };
  const group = new THREE.Group();
  // ---- the blade
  const bm = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.0 });
  const c = uv();
  const X = c.x.mul(wide / 2), Y = c.y.mul(len);
  const ax = abs(c.x);
  // diamond quarries 0.21 m across, in lead
  const qd = vec2(X.add(Y), Y.sub(X)).div(0.21);
  const cell = floor(qd), f = fract(qd);
  const lead = smoothstep(0.075, 0.035, min(min(f.x, float(1).sub(f.x)), min(f.y, float(1).sub(f.y))));
  const h = hash2(cell);
  const tone0 = palette(c.y.add(h.sub(0.5).mul(0.22)));
  const tone = tone0.mul(tone0).mul(1.2).add(tone0.mul(0.1));
  const pane = mix(tone, vec3(1.0, 0.92, 0.7), smoothstep(0.93, 0.97, h)).mul(h.mul(0.35).add(0.75));
  // the spine: a line of jewels, gold beads between
  const sy = fract(Y.div(0.42)).sub(0.5).mul(0.42);
  const jewel = smoothstep(0.075, 0.06, length(vec2(X, sy)));
  const jewelRim = smoothstep(0.012, 0.0, abs(length(vec2(X, sy)).sub(0.08)));
  const spine = smoothstep(0.03, 0.018, abs(X)).mul(float(1).sub(jewel));
  // the border: a lead line, a band of beads, the bevelled glass edge
  const borderLead = smoothstep(0.02, 0.0, abs(ax.sub(0.8))).max(smoothstep(0.02, 0.0, abs(ax.sub(0.93))));
  const inBorder = smoothstep(0.8, 0.81, ax).mul(smoothstep(0.93, 0.92, ax));
  const by = fract(Y.div(0.16)).sub(0.5).mul(0.16);
  const bead = smoothstep(0.034, 0.024, length(vec2(ax.sub(0.865).mul(wide / 2), by)));
  const field = mix(pane.mul(float(1).sub(lead)), mix(vec3(0.5, 0.06, 0.08), vec3(1.0, 0.85, 0.5), bead).mul(float(1).sub(borderLead)), inBorder);
  const glass = mix(field, palette(c.y.add(0.5).mod(1)).mul(1.4).add(0.4), jewel).add(vec3(1.0, 0.8, 0.45).mul(spine.add(jewelRim).mul(0.8)));
  const edge = smoothstep(0.94, 1.0, ax);
  // shown only as far as its pieces have arrived; the front where they are setting burns white
  const shown = smoothstep(U.reveal, U.reveal.sub(0.02), c.y);
  const front = smoothstep(0.06, 0.0, abs(c.y.sub(U.reveal))).mul(U.reveal.lessThan(0.999).select(float(1), float(0)));
  const fres = abs(dot(normalize(normalView), normalize(positionView.negate())));
  bm.colorNode = mix(vec3(0.02, 0.02, 0.03), glass.mul(0.1), shown);
  bm.emissiveNode = glass.mul(shown).mul(fres.mul(0.3).add(0.7)).mul(U.power.mul(1.05))
    .add(vec3(0.85, 0.92, 1.0).mul(edge.mul(shown).mul(U.power).mul(1.1)))
    .add(vec3(1.0, 0.97, 0.9).mul(front.mul(U.power).mul(3)))
    .add(vec3(1.0, 0.95, 0.88).mul(U.flash.mul(shown).mul(1.6)));
  bm.opacityNode = shown.max(front);
  bm.alphaTest = 0.5;
  bm.side = THREE.DoubleSide;
  const blade = new THREE.Mesh(bladeGeometry(len, wide, 0.075), bm);
  blade.frustumCulled = false;
  group.add(blade);

  // ---- the guard: a little rose window on edge across the blade, an iron ring round it
  const gm = new THREE.MeshStandardNodeMaterial({ roughness: 0.2, metalness: 0.0, side: THREE.DoubleSide });
  const gu = uv();
  const rp = texture(roseTex, vec2(gu.x, float(1).sub(gu.y)));
  const gr = length(gu.sub(0.5)).mul(2);
  const ring = smoothstep(0.9, 0.93, gr);
  gm.colorNode = mix(rp.rgb.mul(0.1), vec3(0.06, 0.05, 0.04), ring);
  gm.emissiveNode = rp.rgb.mul(rp.rgb).mul(rp.a).mul(float(1).sub(ring)).mul(U.power.mul(1.6)).add(vec3(1, 0.9, 0.6).mul(U.flash.mul(1.2)));
  gm.opacityNode = smoothstep(1.0, 0.99, gr);
  gm.alphaTest = 0.5;
  const guard = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), gm);
  guard.rotation.x = Math.PI / 2;
  guard.position.y = -0.02;
  guard.frustumCulled = false;
  group.add(guard);
  const iron = new THREE.MeshStandardNodeMaterial({ color: 0x17130f, metalness: 0.85, roughness: 0.38 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 64), iron);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.02;
  group.add(rim);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.95, 12), iron);
  grip.position.y = -0.5;
  group.add(grip);
  const pm = new THREE.MeshStandardNodeMaterial({ roughness: 0.15 });
  pm.colorNode = vec3(0.25, 0.03, 0.04);
  pm.emissiveNode = vec3(0.9, 0.12, 0.1).mul(U.power.mul(0.6));
  const pommel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), pm);
  pommel.position.y = -1.02;
  group.add(pommel);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  // the guard, grip and pommel grow in with the first pieces
  const hilt = [guard, rim, grip, pommel];
  const hiltScale = (k) => { for (const o of hilt) { o.scale.setScalar(Math.max(1e-3, k)); o.visible = k > 0.002; } };
  return { group, blade, U, len, wide, hiltScale };
}

// The smear the blade leaves: a ribbon through where its edge has been over the last moments of the swing.
// f(age, along, out) gives a point on the blade `along` (0 guard .. 1 tip) as it was `age` seconds ago.
export function createSmear(K = 40) {
  const AL = [0.42, 0.62, 0.82, 1.0];
  const nA = AL.length;
  const pos = new Float32Array((K + 1) * nA * 3), uvs = new Float32Array((K + 1) * nA * 2), idx = [];
  for (let k = 0; k <= K; k++) for (let a = 0; a < nA; a++) {
    uvs.set([k / K, AL[a]], (k * nA + a) * 2);
    if (k < K && a < nA - 1) { const i0 = k * nA + a; idx.push(i0, i0 + 1, i0 + nA, i0 + 1, i0 + nA + 1, i0 + nA); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(idx);
  const U = { power: uniform(0) };
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const c = uv();
  const age = c.x, along = c.y;
  // bright and white along the leading edge of the sweep, the blade's colours behind it, fading into the past
  // a solid sweep of light: a hot band where the blade is now, the blade's colours fading into the past
  const lead = smoothstep(0.09, 0.0, age);
  const body = float(1).sub(age).pow(2.2);
  const tipward = smoothstep(0.42, 1.0, along);
  m.colorNode = mix(palette(along).mul(0.4).add(0.06), vec3(1.0, 0.95, 0.85).mul(1.1), lead).mul(body.mul(0.55).add(lead.mul(1.1))).mul(tipward).mul(U.power);
  m.opacityNode = float(1);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  const p = new THREE.Vector3();
  function place(f, span) {
    for (let k = 0; k <= K; k++) for (let a = 0; a < nA; a++) {
      f((k / K) * span, AL[a], p);
      pos.set([p.x, p.y, p.z], (k * nA + a) * 3);
    }
    g.attributes.position.needsUpdate = true;
  }
  return { mesh, place, U };
}

// The crescent: a sickle of light standing in the plane of the swing, running down the nave. It is drawn twice:
// as a flat blade (seen side on) and as a glowing edge that faces the camera (seen from anywhere).
export function createCrescent({ height = 2.6, depth = 0.9, thick = 0.55 }) {
  const NX = 48, NY = 6;
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= NX; i++) {
    const x = (i / NX) * 2 - 1;
    const bow = 1 - x * x;
    for (let j = 0; j <= NY; j++) {
      const y = j / NY;                                     // 0 trailing .. 1 leading
      pos.push(x * height, (bow * depth) - (1 - y) * thick * Math.pow(bow, 0.7), 0);
      uvs.push(x, y);
    }
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const a = i * (NY + 1) + j, b = a + 1, c = a + NY + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  const U = { power: uniform(0) };
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const c = uv();
  const tips = float(1).sub(c.x.mul(c.x)).pow(0.6);
  const lead = smoothstep(0.55, 1.0, c.y);
  const core = smoothstep(0.86, 1.0, c.y);
  const shimmer = sin(c.x.mul(40).add(c.y.mul(9))).mul(0.15).add(0.85);
  m.colorNode = mix(palette(c.x.mul(0.5).add(0.5)).mul(2.6), vec3(1.0, 0.97, 0.92).mul(9), core).mul(lead.add(c.y.mul(0.45))).mul(tips).mul(shimmer).mul(U.power);
  m.opacityNode = float(1);
  const blade = new THREE.Mesh(g, m);
  blade.frustumCulled = false;
  blade.renderOrder = 12;
  // the edge, facing the camera
  const N = 40;
  const ep = new Float32Array((N + 1) * 2 * 3), eu = new Float32Array((N + 1) * 2 * 2), ei = [];
  for (let i = 0; i <= N; i++) { eu.set([i / N, 0, i / N, 1], i * 4); if (i < N) { const a = i * 2; ei.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(ep, 3).setUsage(THREE.DynamicDrawUsage));
  eg.setAttribute('uv', new THREE.BufferAttribute(eu, 2));
  eg.setIndex(ei);
  const em = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ec = uv();
  const across = float(1).sub(abs(ec.y.sub(0.5)).mul(2));
  em.colorNode = mix(palette(ec.x).mul(2), vec3(1, 0.97, 0.92).mul(6), across.pow(3)).mul(across.pow(1.5)).mul(sin(ec.x.mul(Math.PI)).pow(0.5)).mul(U.power);
  em.opacityNode = float(1);
  const edge = new THREE.Mesh(eg, em);
  edge.frustumCulled = false;
  edge.renderOrder = 12;
  const group = new THREE.Group();
  group.add(blade);
  const q = new THREE.Quaternion(), basis = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), side = new THREE.Vector3(), tan = new THREE.Vector3();
  // centre, the long way (E), the way it runs (F), power, camera
  const n = new THREE.Vector3();
  function place(centre, E, F, power, cam) {
    n.crossVectors(E, F).normalize();
    basis.makeBasis(E, F, n);
    q.setFromRotationMatrix(basis);
    group.position.copy(centre);
    group.quaternion.copy(q);
    U.power.value = power;
    group.visible = power > 0.002;
    edge.visible = group.visible;
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * 2 - 1, bow = 1 - x * x;
      a.copy(centre).addScaledVector(E, x * height).addScaledVector(F, bow * depth);
      tan.copy(E).addScaledVector(F, -2 * x * depth / height).normalize();
      side.subVectors(cam.position, a).cross(tan).normalize();
      const w = 0.15 * Math.pow(bow, 0.5) + 0.015;
      b.copy(a).addScaledVector(side, w); a.addScaledVector(side, -w);
      ep.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    }
    eg.attributes.position.needsUpdate = true;
  }
  return { group, edge, place, U, height, depth };
}
