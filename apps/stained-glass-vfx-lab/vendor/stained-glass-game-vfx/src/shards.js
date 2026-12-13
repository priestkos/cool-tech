// Her shield and everything made of it: a rose window of glass broken into ~150 pieces (Voronoi cells of a disc,
// each a thin slab with its own piece of the rose's picture). The pieces pour out of her hands and lock into the
// disc; the lances crack it and knock pieces out; she tears it apart; the pieces swirl up into the sword; at the
// end they burst out of the sword again and fly into the windows. Every piece's path is decided at load, so its
// place is a function of the fight's clock. The pieces are moved on the CPU (one buffer, ~6k vertices).
import * as THREE from 'three/webgpu';
import {
  attribute, vec2, vec3, float, uniform, uniformArray, texture, smoothstep, mix, max, min, abs, length, atan, fract, sin, floor, exp, Fn, Loop,
  normalView, positionView, dot, normalize, frontFacing,
} from 'three/tsl';

const rngOf = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

// convex polygon clipped by the half-plane n.x <= c
function clip(poly, nx, ny, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * ny - c, db = b[0] * nx + b[1] * ny - c;
    if (da <= 0) out.push(a);
    if ((da < 0) !== (db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}

// the pieces: cells of a disc of radius R, smaller toward the middle (where it is struck hardest, in the end)
export function fracture(R, n, seed = 5) {
  const r = rngOf(seed);
  const seeds = [];
  while (seeds.length < n) {
    const a = r() * Math.PI * 2, rr = R * Math.sqrt(r()) * 1.02;
    const p = [Math.cos(a) * rr, Math.sin(a) * rr];
    if (seeds.every((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) > R * 0.11)) seeds.push(p);
  }
  const disc = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; disc.push([Math.cos(a) * R, Math.sin(a) * R]); }
  const cells = [];
  for (let i = 0; i < seeds.length; i++) {
    let poly = disc.slice();
    const [x, y] = seeds[i];
    for (let j = 0; j < seeds.length && poly.length; j++) {
      if (j === i) continue;
      const [x2, y2] = seeds[j];
      const nx = x2 - x, ny = y2 - y;
      poly = clip(poly, nx, ny, (nx * (x + x2) + ny * (y + y2)) / 2);
    }
    if (poly.length < 3) continue;
    let cx = 0, cy = 0;
    for (const p of poly) { cx += p[0]; cy += p[1]; }
    cx /= poly.length; cy /= poly.length;
    // a gap of lead between pieces
    const g = 0.007;
    const shrunk = poly.map(([px, py]) => { const dx = px - cx, dy = py - cy, l = Math.hypot(dx, dy); return [px - (dx / l) * g, py - (dy / l) * g]; });
    cells.push({ poly: shrunk, c: [cx, cy], size: Math.sqrt(area(poly)) });
  }
  return cells;
}
function area(poly) { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }

// cells -> one geometry; every vertex knows its piece, its place in the disc (for the picture) and whether it is
// on a face or an edge
export function createShards({ cells, R, thick = 0.028, roseTex, time, hits }) {
  const verts = [];          // [piece, lx, ly, lz, nx, ny, nz, u, v, edge]
  cells.forEach((cell, pi) => {
    const P = cell.poly, [cx, cy] = cell.c, m = P.length;
    const uvOf = (x, y) => [0.5 + x / (2 * R), 0.5 + y / (2 * R)];
    for (const side of [1, -1]) {
      for (let k = 1; k < m - 1; k++) {
        const tri = side > 0 ? [P[0], P[k], P[k + 1]] : [P[0], P[k + 1], P[k]];
        for (const [x, y] of tri) verts.push([pi, x - cx, y - cy, side * thick / 2, 0, 0, side, ...uvOf(x, y), 0]);
      }
    }
    for (let k = 0; k < m; k++) {
      const a = P[k], b = P[(k + 1) % m];
      const ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1;
      const nx = ey / l, ny = -ex / l;
      const q = [[a, 1], [b, 1], [b, -1], [a, 1], [b, -1], [a, -1]];
      for (const [[x, y], s] of q) verts.push([pi, x - cx, y - cy, s * thick / 2, nx, ny, 0, ...uvOf(x, y), 1]);
    }
  });
  const N = verts.length, n = cells.length;
  const local = new Float32Array(N * 3), lnorm = new Float32Array(N * 3), piece = new Uint16Array(N);
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uvs = new Float32Array(N * 2), edge = new Float32Array(N), glow = new Float32Array(N), pid = new Float32Array(N);
  const disc = new Float32Array(N * 2);
  verts.forEach((v, i) => {
    piece[i] = v[0]; pid[i] = v[0];
    local.set([v[1], v[2], v[3]], i * 3); lnorm.set([v[4], v[5], v[6]], i * 3);
    uvs.set([v[7], v[8]], i * 2); edge[i] = v[9];
    disc.set([v[1] + cells[v[0]].c[0], v[2] + cells[v[0]].c[1]], i * 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aPiece', new THREE.BufferAttribute(pid, 1));
  geo.setAttribute('aDisc', new THREE.BufferAttribute(disc, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);

  // ---- the look: each piece shows its bit of the rose, lit from within; the cut edges glow pale; cracks run out
  // from every strike (only while it is a shield)
  const U = { power: uniform(1), crack: uniform(0), shieldOn: uniform(0) };
  const HITS = uniformArray(hits.map((h) => new THREE.Vector4(h.x, h.y, h.t, 0)), 'vec4');
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, metalness: 0.0 });
  const u = attribute('uv', 'vec2'), e = attribute('aEdge', 'float'), gl = attribute('aGlow', 'float'), dp = attribute('aDisc', 'vec2'), pc = attribute('aPiece', 'float');
  // the rose picture is drawn upside down in its texture
  const ruv = vec2(u.x, float(1).sub(u.y)).sub(0.5).mul(R / 3.3).add(0.5);
  const pic = texture(roseTex, ruv);
    const hash = fract(sin(pc.mul(91.7)).mul(43758.5453));
  const cracks = Fn(() => {
    const c = float(0).toVar();
    Loop(hits.length, ({ i }) => {
      const h = HITS.element(i);
      const age = time.sub(h.z);
      const rel = dp.sub(h.xy);
      const d = length(rel);
      const a = atan(rel.y, rel.x);
      const reach = smoothstep(0.0, 0.06, age).mul(0.95);
      // jagged rays: the angle wanders with the distance
      const wob = sin(d.mul(31).add(a.mul(3))).mul(0.05).add(sin(d.mul(73).add(h.x.mul(9))).mul(0.025));
      const k = a.add(wob).div(Math.PI * 2).mul(11).add(h.x.mul(3.1));
      const f = fract(k);
      const ray = smoothstep(0.012, 0.0, min(f, float(1).sub(f)).mul(Math.PI * 2 / 11).mul(d).sub(0.0015)).mul(smoothstep(reach, reach.mul(0.6), d));
      const ring1 = smoothstep(0.009, 0.0, abs(d.sub(0.13).add(wob.mul(0.4)))).mul(smoothstep(0.0, 0.03, age));
      const ring2 = smoothstep(0.009, 0.0, abs(d.sub(0.3).add(wob.mul(0.7)))).mul(smoothstep(0.02, 0.06, age));
      const star = max(ray, max(ring1, ring2)).mul(age.greaterThan(0).select(float(1), float(0)));
      c.assign(max(c, star.mul(exp(age.max(0).mul(-0.6)).mul(0.6).add(0.4))));
    });
    return c;
  })();
  const fres = abs(dot(normalize(normalView), normalize(positionView.negate())));
  const face = float(1).sub(e);
  const crackLine = cracks.mul(U.crack).mul(face);
  // glass where the rose has glass, lead where it has stone; the colour deepened so it stays stained glass when lit
  const isGlass = smoothstep(0.2, 0.6, pic.a);
  const deepC = pic.rgb.mul(pic.rgb).mul(1.25).add(pic.rgb.mul(0.15));
  mat.colorNode = mix(vec3(0.025, 0.022, 0.02), deepC.mul(0.25), isGlass.mul(face));
  mat.emissiveNode = deepC.mul(isGlass).mul(face).mul(gl).mul(hash.mul(0.35).add(0.7)).mul(fres.mul(0.3).add(0.75)).mul(0.85)
    .add(vec3(0.7, 0.85, 1.0).mul(e).mul(gl).mul(0.9))
    .add(vec3(0.85, 0.93, 1.0).mul(crackLine).mul(3.2))
    .mul(U.power);
  mat.transparent = true;
  mat.depthWrite = true;
  mat.opacityNode = mix(float(1), float(0.78), isGlass.mul(face)).max(crackLine);
  mat.side = THREE.FrontSide;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.renderOrder = 6;

  // ---- moving them: a transform per piece, applied to its vertices
  const T = cells.map(() => ({ pos: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, glow: 0 }));
  const m3 = new THREE.Matrix3(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), sc = new THREE.Vector3();
  function commit() {
    let pi = -1, s = 0, g = 0;
    for (let i = 0; i < N; i++) {
      if (piece[i] !== pi) {
        pi = piece[i];
        const t = T[pi];
        s = t.s; g = t.glow;
        m4.compose(t.pos, t.q, sc.set(s, s, s));
        m3.setFromMatrix4(m4);
      }
      if (s <= 1e-4) { pos[i * 3] = 0; pos[i * 3 + 1] = -300; pos[i * 3 + 2] = 0; continue; }
      v.fromArray(local, i * 3).applyMatrix4(m4);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      w.fromArray(lnorm, i * 3).applyMatrix3(m3).normalize();
      nor[i * 3] = w.x; nor[i * 3 + 1] = w.y; nor[i * 3 + 2] = w.z;
      glow[i] = g;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    geo.attributes.aGlow.needsUpdate = true;
  }
  return { mesh, T, commit, U, cells };
}
