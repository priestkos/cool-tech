// The hall: the Blender kit (public/models/hall.glb) dressed in stone laid in courses, iron, wax and flame.
// The stone is worked out from the world position (blocks, joints, a different cut per block), so the kit
// needs no UVs; it takes the colour of whatever glass the moonlight came through (tint).
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  vec2, vec3, vec4, float, positionWorld, normalWorld, texture, length, floor, fract, min, max, mix, smoothstep, sin, cos, dot, abs,
  clamp, uniform, attribute, uv, cameraPosition, cross, normalize, exp,
} from 'three/tsl';

const hash = (x) => fract(sin(x).mul(43758.5453));

export function stoneMaterial({ grain, noiseTex, tint = null, base = [0.5, 0.46, 0.4], course = 0.42, block = 0.86, joints = true, rough = 0.82 }) {
  const p = positionWorld, n = normalWorld;
  const an = abs(n);
  const facesX = an.x.greaterThan(max(an.y, an.z));
  const facesZ = an.z.greaterThan(an.y).and(facesX.not());
  const q = facesX.select(vec2(p.z, p.y), facesZ.select(vec2(p.x, p.y), vec2(p.x, p.z)));
  const row = floor(q.y.div(course));
  const hr = hash(row.mul(17.13));
  const xs = q.x.div(block).add(hr.mul(3.7));
  const colI = floor(xs);
  const u = fract(xs), v = fract(q.y.div(course));
  const edge = min(min(u, float(1).sub(u)).mul(block), min(v, float(1).sub(v)).mul(course));
  const px = max(length(q.dFdx()), length(q.dFdy()));
  const joint = joints ? float(1).sub(smoothstep(0.004, px.mul(1.2).add(0.008), edge)) : float(0);
  const hb = hash(colI.mul(12.9898).add(row.mul(78.233)));
  const g = texture(grain, q.mul(0.37).add(vec2(hb.mul(9.1), hr.mul(5.3)))).rgb;
  const lum = dot(g, vec3(0.3, 0.5, 0.2));
  const blot = texture(noiseTex, q.mul(0.09)).r;
  let col = vec3(...base).mul(hb.mul(0.22).add(0.86)).mul(smoothstep(0.02, 0.45, lum).mul(0.45).add(0.68)).mul(blot.mul(0.25).add(0.85))
    .mul(mix(vec3(1.03, 1.0, 0.95), vec3(0.95, 0.97, 1.02), hash(hb.mul(3.1))));
  col = col.mul(mix(float(1), float(0.74), joint));
  // older, darker stone low down and in broad stains, so no wall reads as new brick
  const stain = texture(noiseTex, q.mul(0.035).add(vec2(0.37, 0.11))).g;
  col = col.mul(smoothstep(0.0, 1.6, p.y).mul(0.25).add(0.75)).mul(stain.mul(0.5).add(0.72));
  const m = new THREE.MeshStandardNodeMaterial();
  m.colorNode = tint ? col.mul(tint(p)) : col;
  m.roughnessNode = float(rough).add(joint.mul(0.1)).sub(lum.mul(0.08));
  m.metalnessNode = float(0);
  m.shadowSide = THREE.DoubleSide;
  return m;
}

export async function createHall({ grain, noiseTex, tint, time, marks = null }) {
  const gltf = await new GLTFLoader().loadAsync('./models/hall.glb');
  const meta = await (await fetch('./models/hall.json')).json();
  const stone = stoneMaterial({ grain, noiseTex, tint });
  if (marks) {
    // the floor's wounds carry on over the dais and its steps (upward faces near the floor only)
    const p = positionWorld;
    const where = smoothstep(0.6, 0.9, normalWorld.y).mul(smoothstep(0.9, 0.7, p.y)).mul(smoothstep(5.4, 5.0, abs(p.x))).mul(smoothstep(-9.0, -9.6, p.z));
    const mk = marks.at(p, where);
    stone.colorNode = stone.colorNode.mul(mix(float(1), marks.shade(mk), where));
    stone.emissiveNode = marks.glow(mk, vec3(0.4)).mul(where);
  }
  const tracery = stoneMaterial({ grain, noiseTex, tint, base: [0.56, 0.52, 0.46], course: 0.3, block: 0.5, joints: false, rough: 0.7 });
  const vault = stoneMaterial({ grain, noiseTex, tint, base: [0.4, 0.38, 0.36], course: 0.36, block: 0.7 });
  const iron = new THREE.MeshStandardNodeMaterial({ color: 0x15120f, metalness: 0.85, roughness: 0.42 });
  const wax = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0 });
  // wax: cream, glowing warm near the flame as the light passes into it
  const nearTop = smoothstep(meta.DAIS[2][1] + 2.38, meta.DAIS[2][1] + 2.6, positionWorld.y);
  wax.colorNode = vec3(0.86, 0.8, 0.66);
  wax.emissiveNode = vec3(1.0, 0.55, 0.18).mul(nearTop.mul(0.9));
  const pick = { Stone: stone, Tracery: tracery, Vault: vault, Iron: iron, Wax: wax };
  const group = gltf.scene;
  group.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material?.name || 'Stone';
    o.material = pick[name] || stone;
    o.castShadow = true;
    o.receiveShadow = true;
  });

  // ---- candle flames: small camera-facing teardrops that never sit still
  const wicks = meta.wicks;
  const N = wicks.length;
  const geo = new THREE.PlaneGeometry(1, 1);
  const seeds = new Float32Array(N * 4);
  wicks.forEach((w, i) => seeds.set([w[0], w[1], w[2], i * 0.37 + 0.11], i * 4));
  geo.setAttribute('aW', new THREE.InstancedBufferAttribute(seeds, 4));
  const A = attribute('aW', 'vec4');
  const U = { power: uniform(1) };
  const sway = vec3(sin(time.mul(7.1).add(A.w.mul(9))).mul(0.006).add(sin(time.mul(13.3).add(A.w.mul(4))).mul(0.003)), 0, sin(time.mul(5.3).add(A.w.mul(7))).mul(0.005));
  const centre = A.xyz.add(vec3(0, 0.045, 0)).add(sway);
  const toCam = normalize(cameraPosition.sub(centre));
  const right = normalize(cross(vec3(0, 1, 0), toCam));
  const c = uv().sub(vec2(0.5, 0.3));
  const fm = new THREE.NodeMaterial();
  fm.transparent = true; fm.depthWrite = false; fm.blending = THREE.AdditiveBlending;
  const hgt = float(0.11).mul(sin(time.mul(11).add(A.w.mul(5))).mul(0.12).add(1));
  fm.positionNode = centre.add(right.mul(c.x.mul(0.05))).add(vec3(0, 1, 0).mul(c.y.mul(hgt)));
  // teardrop: round at the bottom, drawn to a point at the top
  const yy = c.y.add(0.3);
  const wdt = mix(float(0.42), float(0.02), smoothstep(0.25, 1.0, yy)).mul(smoothstep(0.0, 0.18, yy).mul(0.5).add(0.5));
  const body = smoothstep(wdt, wdt.mul(0.4), abs(c.x)).mul(smoothstep(0.0, 0.08, yy)).mul(smoothstep(1.0, 0.75, yy));
  const core = smoothstep(wdt.mul(0.45), 0.0, abs(c.x)).mul(smoothstep(0.05, 0.2, yy)).mul(smoothstep(0.6, 0.25, yy));
  const flick = sin(time.mul(23).add(A.w.mul(11))).mul(0.08).add(0.95);
  fm.fragmentNode = vec4(mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.86, 0.55), core).mul(body.mul(2.4).add(core.mul(3))).mul(flick).mul(U.power), 1);
  const flames = new THREE.InstancedMesh(geo, fm, N);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < N; i++) flames.setMatrixAt(i, m4);
  flames.frustumCulled = false;
  flames.renderOrder = 9;

  // one warm light per stand, a little above the candles, breathing with them
  const lights = meta.CANDLES.map(([x, z]) => {
    const l = new THREE.PointLight(0xffa65a, 0, 0, 2);
    l.position.set(x, meta.DAIS[2][1] + 2.78, z);
    return l;
  });
  return { group, meta, flames, lights, U, stone, materials: pick };
}
