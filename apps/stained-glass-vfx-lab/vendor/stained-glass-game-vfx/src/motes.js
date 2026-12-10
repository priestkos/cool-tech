// Dust in the air of the hall. A mote shows only where light through the glass passes, in that light's colour,
// so the beams from each pane down to the floor can be seen without a fog pass.
import * as THREE from 'three/webgpu';
import { attribute, vec3, vec4, float, uniform, uv, sin, cos, cameraPosition, cross, normalize, mix, smoothstep, length, positionGeometry, modelViewMatrix } from 'three/tsl';

export function createMotes({ count = 900, box = [[-3.2, 0.05, -1.6], [2.4, 3.2, 3.6]], time, airLight }) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const seed = new Float32Array(count * 4), seed2 = new Float32Array(count * 4);
  let s = 424242;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) {
    seed.set([box[0][0] + r() * (box[1][0] - box[0][0]), box[0][1] + r() ** 1.4 * (box[1][1] - box[0][1]), box[0][2] + r() * (box[1][2] - box[0][2]), r()], i * 4);
    seed2.set([r() * 6.28, r() * 6.28, 0.4 + r() * 0.9, r()], i * 4);
  }
  geo.setAttribute('aS', new THREE.InstancedBufferAttribute(seed, 4));
  geo.setAttribute('aT', new THREE.InstancedBufferAttribute(seed2, 4));
  const A = attribute('aS', 'vec4'), B = attribute('aT', 'vec4');
  const U = { power: uniform(1) };
  // slow drift and a little wander
  const t = time.mul(B.z);
  const centre = A.xyz.add(vec3(sin(t.mul(0.31).add(B.x)).mul(0.12), sin(t.mul(0.23).add(B.y)).mul(0.07).add(time.mul(0.012)), cos(t.mul(0.27).add(B.y)).mul(0.12)));
  const toCam = normalize(cameraPosition.sub(centre));
  const right = normalize(cross(vec3(0, 1, 0), toCam));
  const upv = cross(toCam, right);
  const size = mix(float(0.01), float(0.022), A.w);
  const c = uv().sub(0.5);
  const mat = new THREE.NodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.AdditiveBlending;
  mat.positionNode = centre.add(right.mul(c.x.mul(size))).add(upv.mul(c.y.mul(size)));
  const lit = airLight(centre);
  const twinkle = sin(time.mul(B.w.mul(3).add(1.5)).add(B.x.mul(7))).mul(0.35).add(0.75);
  const dot = smoothstep(0.5, 0.0, length(c));
  mat.fragmentNode = vec4(lit.mul(dot).mul(twinkle).mul(U.power).mul(1.1), 1);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return { mesh, U };
}
