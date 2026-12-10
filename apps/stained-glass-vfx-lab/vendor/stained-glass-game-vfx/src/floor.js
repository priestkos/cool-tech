// The hall floor: worn limestone flags laid in straight courses, dry and a little polished.
// Everything is computed from the world position, so the paving has no seams and no geometry cost.
import * as THREE from 'three/webgpu';
import {
  vec2, vec3, float, positionWorld, texture, length, floor, fract, min, max, mix, smoothstep,
  sin, dot, normalize, cameraViewMatrix, vec4, clamp,
} from 'three/tsl';

const TAU = Math.PI * 2;

// small wrapping 2D noise (R: broad, G: medium, B: fine)
export function noiseTexture(N = 256) {
  let s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const layer = (P) => {
    const g = new Float32Array(P * P);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    const out = new Float32Array(N * N);
    const f = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = x / N * P, py = y / N * P, ix = Math.floor(px), iy = Math.floor(py), u = f(px - ix), v = f(py - iy);
      const a = g[(iy % P) * P + (ix % P)], b = g[(iy % P) * P + ((ix + 1) % P)];
      const c = g[((iy + 1) % P) * P + (ix % P)], d = g[((iy + 1) % P) * P + ((ix + 1) % P)];
      out[y * N + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    return out;
  };
  const fbm = (P0) => { const a = layer(P0), b = layer(P0 * 2), c = layer(P0 * 4), d = layer(P0 * 8); return a.map((v, i) => v * 0.52 + b[i] * 0.26 + c[i] * 0.14 + d[i] * 0.08); };
  const A = fbm(4), B = fbm(8), C = fbm(32);
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { data[i * 4] = A[i] * 255; data[i * 4 + 1] = B[i] * 255; data[i * 4 + 2] = C[i] * 255; data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// light(wp3, footprint) -> irradiance (vec3) arriving at a floor point, added on top of the scene's own lights
export function createFloor({ light = null, tint = null, extra = null, shade = null, noiseTex }) {
  const tD = new THREE.TextureLoader().load('./tex/stone_diff.jpg');
  tD.wrapS = tD.wrapT = THREE.RepeatWrapping;
  tD.anisotropy = 8;
  tD.colorSpace = THREE.SRGBColorSpace;

  const wp = positionWorld.xz;
  // ---- courses run across the hall (along x), 0.62 m deep; slabs about a metre long, each course shifted
  const D = 0.62;
  const row = floor(wp.y.div(D));
  const hR = fract(sin(row.mul(12.9898)).mul(43758.5453));
  const Lx = hR.mul(0.3).add(0.82);
  const xs = wp.x.div(Lx).add(hR.mul(3.7));
  const col = floor(xs);
  const u = fract(xs), v = fract(wp.y.div(D));
  const du = min(u, float(1).sub(u)).mul(Lx), dv = min(v, float(1).sub(v)).mul(D);
  const edge = min(du, dv);
  // far away a 6 mm joint is thinner than a pixel: widen it to a pixel and fade it, or it sparkles
  const px = max(length(wp.dFdx()), length(wp.dFdy()));
  const near = clamp(float(0.02).div(px.max(1e-5)), 0, 1);
  const joint = float(1).sub(smoothstep(0.003, px.mul(1.2).add(0.008), edge)).mul(near);
  const h1 = fract(sin(dot(vec2(row, col), vec2(127.1, 311.7))).mul(43758.5453));
  const h2 = fract(h1.mul(57.31).add(0.37));

  // ---- the stone: each flag a different cut of the same limestone
  const sUV = wp.mul(0.32).add(vec2(h1.mul(13.7), h2.mul(7.3)));
  const rock = texture(tD, sUV).rgb;
  const lum = dot(rock, vec3(0.3, 0.5, 0.2));
  const blot = texture(noiseTex, wp.mul(0.07)).rgb;
  const wear = texture(noiseTex, wp.mul(0.23).add(vec2(0.31, 0.77))).g;
  const stone = mix(vec3(0.16, 0.165, 0.17), vec3(0.36, 0.355, 0.345), smoothstep(0.05, 0.4, lum).mul(0.7).add(blot.b.mul(0.3)))
    .mul(h2.mul(0.22).add(0.86))
    .mul(mix(vec3(1.02, 1.0, 0.97), vec3(0.95, 0.98, 1.03), h1));
  const color = stone.mul(mix(float(1), float(0.62), joint));
  // polished where feet have worn it, dull in the joints
  const rough = mix(mix(float(0.62), float(0.34), smoothstep(0.45, 0.7, wear)), float(0.9), joint).add(lum.mul(0.12));

  // ---- relief: a small bevel at every joint (slope worked out exactly), and the grain of the stone
  const BW = max(float(0.02), px.mul(3.0));
  const tB = clamp(edge.div(BW), 0, 1);
  const slope = tB.mul(float(1).sub(tB)).mul(6 * 0.004).div(BW);
  const gradU = vec2(u.lessThan(0.5).select(float(1), float(-1)), 0);
  const gradV = vec2(0, v.lessThan(0.5).select(float(1), float(-1)));
  const gradE = dv.lessThan(du).select(gradV, gradU);
  const grain = lum.mul(0.006).mul(smoothstep(0.0, 0.05, edge));
  const ax = wp.dFdx(), bx = wp.dFdy();
  const hx = grain.dFdx(), hy = grain.dFdy();
  const det = ax.x.mul(bx.y).sub(ax.y.mul(bx.x));
  const safe = det.abs().max(1e-9).mul(det.sign().add(det.equal(0).select(float(1), float(0))));
  const gx = clamp(hx.mul(bx.y).sub(hy.mul(ax.y)).div(safe), -1, 1);
  const gz = clamp(hy.mul(ax.x).sub(hx.mul(bx.x)).div(safe), -1, 1);
  const tilt = vec2(gx, gz).add(gradE.mul(slope)).mul(near);
  const nW = normalize(vec3(tilt.x.negate(), 1, tilt.y.negate()));

  const mat = new THREE.MeshStandardNodeMaterial();
  mat.colorNode = (tint ? color.mul(tint(positionWorld)) : color).mul(shade ? shade(positionWorld) : float(1));
  mat.roughnessNode = rough;
  mat.metalnessNode = float(0);
  mat.normalNode = normalize(cameraViewMatrix.mul(vec4(nW, 0)).xyz);
  if (light) {
    // the glass light falls on the flags; the joints, deeper, catch less of it
    const E = light(positionWorld, px.mul(0.7));
    mat.emissiveNode = E.mul(color).mul(1 / Math.PI).mul(mix(float(1), float(0.55), joint));
  }
  if (extra) mat.emissiveNode = (mat.emissiveNode || vec3(0)).add(extra(positionWorld, color));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return { mesh, mat };
}

// A night sky: deep blue overhead, a paler band at the horizon, a soft moon
export function nightSky(moonDir) {
  const W = 512, H = 256;
  const data = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = (y + 0.5) / H, uu = (x + 0.5) / W;
    const lat = (v - 0.5) * Math.PI, ph = (uu - 0.5) * TAU;     // three.js equirect: u = atan2(z, x), v = asin(y)
    const dir = [Math.cos(lat) * Math.cos(ph), Math.sin(lat), Math.cos(lat) * Math.sin(ph)];
    const up = Math.max(0, dir[1]);
    const hz = Math.exp(-up * 6.0);
    let c = [0.006 + 0.010 * hz, 0.010 + 0.014 * hz, 0.024 + 0.026 * hz];
    if (dir[1] < 0) c = [0.016, 0.024, 0.05];
    const m = dir[0] * moonDir.x + dir[1] * moonDir.y + dir[2] * moonDir.z;
    const halo = Math.pow(Math.max(0, m), 40) * 0.9 + Math.pow(Math.max(0, m), 700) * 40;
    c = [c[0] + halo * 0.66, c[1] + halo * 0.8, c[2] + halo * 1.0];
    const i = (y * W + x) * 4;
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 1;
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
