// The golem's spike wave: jagged spikes of dark stone that burst up through the floor one after another, lit from
// inside by thin magma veins that cool as they age, and break up again after the wave has spent itself. And the
// marks such things leave in the floor: craters with glowing cracks, and cracks that race along a path.
import * as THREE from 'three/webgpu';
import {
  attribute, vec2, vec3, vec4, float, uniform, uniformArray, positionGeometry, positionWorld, texture3D, smoothstep, exp, max, min, mix, clamp,
  length, atan, fract, sin, abs, floor, dot, Loop, Fn, int, If,
} from 'three/tsl';

const rngOf = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

// a spike: a broken shard of dark stone, base at y = 0, tip at y = 1, about radius 1 at the base. Six uneven faces,
// stepped where it narrows, a little bent; flat-shaded, so every facet catches the light on its own.
function spikeGeometry(seed) {
  const r = rngOf(seed);
  const rings = [1, 0.8 + 0.1 * r(), 0.6 + 0.12 * r(), 0.4 + 0.1 * r(), 0.2 + 0.08 * r(), 0.0];
  const hts = [0, 0.18 + 0.05 * r(), 0.38 + 0.06 * r(), 0.58 + 0.06 * r(), 0.8 + 0.05 * r(), 1];
  const sides = 6;
  const ph = r() * 6.28, bend = (r() - 0.5) * 0.12;
  const sq = Array.from({ length: sides }, () => 0.75 + 0.45 * r());
  const pos = [];
  const ring = (k) => Array.from({ length: sides }, (_, j) => {
    const a = ph + (j / sides) * Math.PI * 2 + (r() - 0.5) * 0.25;
    const rr = rings[k] * sq[j] * (0.92 + 0.16 * r());
    return [Math.cos(a) * rr + bend * hts[k] * hts[k], hts[k] + (k > 0 && k < 5 ? (r() - 0.5) * 0.04 : 0), Math.sin(a) * rr];
  });
  const R = rings.map((_, k) => ring(k));
  for (let k = 0; k < 5; k++) for (let j = 0; j < sides; j++) {
    const a = R[k][j], b = R[k][(j + 1) % sides], c = R[k + 1][j], d = R[k + 1][(j + 1) % sides];
    if (k < 4) pos.push(...a, ...c, ...b, ...b, ...c, ...d); else pos.push(...a, ...c, ...b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// list of { x, z, t, h, r, dir: [x,y,z] (unit, the way it grows), crumble (when it breaks up), geo } on the fight clock
export function createSpikes(list, { noiseTex, castShadow = true }) {
  const n = list.length;
  const groups = [spikeGeometry(3), spikeGeometry(17), spikeGeometry(41)];
  const noise = texture3D(noiseTex);
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.72, metalness: 0.02 });
  mat.flatShading = true;
  const heat = attribute('aHeat', 'float');
  const pg = positionGeometry;
  const vein = noise.sample(pg.mul(vec3(0.9, 0.42, 0.9)).add(vec3(0.13, 0.27, 0.41))).level(0).a;
  const vein2 = noise.sample(pg.mul(vec3(2.1, 1.1, 2.1)).add(vec3(0.71, 0.33, 0.17))).level(0).a;
  const grain = noise.sample(pg.mul(vec3(2.4, 0.7, 2.4))).level(0).g;
  const strata = noise.sample(vec3(pg.x.mul(0.3), pg.y.mul(5.0), pg.z.mul(0.3))).level(0).g;
  const lines = smoothstep(0.84, 0.97, vein).add(smoothstep(0.88, 0.98, vein2).mul(0.6));
  // dark basalt with paler bands where it split, the veins burnt black where they are not glowing
  mat.colorNode = mix(vec3(0.05, 0.045, 0.042), vec3(0.2, 0.18, 0.16), grain.mul(0.6).add(strata.mul(0.4))).mul(float(1).sub(lines.mul(0.7)));
  mat.roughnessNode = mix(float(0.55), float(0.9), grain);
  // hot where it broke out of the floor and along its veins; cooling with age
  const base = smoothstep(0.28, 0.0, pg.y);
  mat.emissiveNode = vec3(1.0, 0.32, 0.05).mul(lines.mul(heat).mul(6)).add(vec3(1.0, 0.42, 0.08).mul(base.mul(heat).mul(2.2)));
  const meshes = groups.map((g) => {
    const geo = g.clone();
    geo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.castShadow = castShadow; m.receiveShadow = true; m.frustumCulled = false;
    return m;
  });
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  const outBack = (x) => { const c1 = 1.9, c3 = c1 + 1; const t = Math.min(1, Math.max(0, x)); return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };
  const spin = list.map((s, i) => new THREE.Quaternion().setFromAxisAngle(up, i * 2.399));
  const grow = 0.085;
  // the tip of a spike at time t (for what it strikes)
  function tipAt(s, t, out = new THREE.Vector3()) {
    const pop = outBack((t - s.t) / grow);
    return out.set(s.x, -0.04, s.z).addScaledVector(d.set(...s.dir), s.h * (0.15 + 0.85 * pop));
  }
  function update(t) {
    list.forEach((s, i) => {
      const gi = s.geo ?? i % 3, m = meshes[gi];
      for (let g = 0; g < 3; g++) if (g !== gi) meshes[g].setMatrixAt(i, zero);
      const age = t - s.t, ca = t - s.crumble;
      if (age < 0 || ca > 0.5) { m.setMatrixAt(i, zero); m.geometry.attributes.aHeat.array[i] = 0; return; }
      const pop = outBack(age / grow);
      const sink = ca > 0 ? Math.min(1, ca / 0.5) ** 1.4 : 0;
      const h = s.h * (0.15 + 0.85 * pop) * (1 - 0.5 * sink);
      const r = s.r * (0.6 + 0.4 * Math.min(1, age / grow)) * (1 - 0.6 * sink);
      d.set(...s.dir);
      pos.set(s.x, -0.04, s.z).addScaledVector(d, -sink * h * 0.6);
      q.setFromUnitVectors(up, d).multiply(spin[i]);
      mx.compose(pos, q, sc.set(r, h, r));
      m.setMatrixAt(i, mx);
      m.geometry.attributes.aHeat.array[i] = (Math.exp(-Math.max(0, age) / 0.8) * 0.85 + 0.15) * (1 - sink) + (ca > 0 ? 1.5 * Math.exp(-ca * 6) : 0);
    });
    for (const m of meshes) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aHeat.needsUpdate = true; }
  }
  return { meshes, update, tipAt };
}

// Marks in the floor. craters: [{ x, z, t, r }] (fight clock); lines: [{ a: [x,z], b: [x,z], t, speed, w }].
// at(wp) -> vec2(glow, dark): make it once per material and read both from the same node (it is worked out once).
// Every crater and line is skipped where it cannot reach, so most of the floor pays almost nothing.
export function floorMarks(craters, lines, time, noiseTex) {
  const CR = uniformArray(craters.map((c) => new THREE.Vector4(c.x, c.z, c.t, c.r)), 'vec4');
  const LA = uniformArray(lines.map((l) => new THREE.Vector4(l.a[0], l.a[1], l.b[0], l.b[1])), 'vec4');
  const LB = uniformArray(lines.map((l) => new THREE.Vector4(l.t, l.speed, l.w, l.cool ?? 1.6)), 'vec4');
  const noise = texture3D(noiseTex);
  const nC = craters.length, nL = lines.length;
  const marks = Fn(([wp, gate]) => {
    const glow = float(0).toVar(), dark = float(0).toVar();
    If(gate.greaterThan(0.001), () => {
      Loop(nC, ({ i }) => {
        const c = CR.element(i);
        const rel = wp.xz.sub(c.xy);
        const d = length(rel);
        const age = time.sub(c.z);
        If(age.greaterThan(0).and(d.lessThan(c.w.mul(2.5))), () => {
          const R = c.w.mul(smoothstep(0.0, 0.12, age));
          // the broken middle, cracks running out from it
          const a = atan(rel.y, rel.x);
          const jag = noise.sample(vec3(a.mul(0.6), d.mul(0.35), c.x.mul(0.1))).level(0).g;
          const hole = smoothstep(R.mul(0.75), R.mul(0.45), d.add(jag.sub(0.5).mul(R).mul(0.5)));
          const spokes = fract(a.mul(1.7).add(jag.mul(1.3)));
          const crack = smoothstep(0.035, 0.0, min(spokes, float(1).sub(spokes)).mul(d).sub(0.004)).mul(smoothstep(R.mul(2.4), R.mul(0.4), d)).mul(smoothstep(R.mul(0.3), R.mul(0.6), d));
          const heat = exp(age.div(-1.1)).mul(0.96).add(0.04);
          glow.addAssign(crack.mul(heat).mul(3).add(hole.mul(heat).mul(0.8)));
          dark.assign(max(dark, max(hole.mul(0.75), crack.mul(0.5))));
        });
      });
      Loop(nL, ({ i }) => {
        const la = LA.element(i), lb = LB.element(i);
        const A = la.xy, Bp = la.zw;
        const ab = Bp.sub(A);
        const L2 = dot(ab, ab).max(1e-4);
        const s = clamp(dot(wp.xz.sub(A), ab).div(L2), 0, 1);
        const side = vec2(ab.y.negate(), ab.x).div(L2.sqrt());
        const d0 = abs(dot(wp.xz.sub(A.add(ab.mul(s))), side));
        const age = time.sub(lb.x);
        If(age.greaterThan(0).and(d0.lessThan(lb.z.mul(3).add(0.5))), () => {
          const along = s.mul(L2.sqrt());
          // a fissure: it wanders at three scales and opens and narrows as it goes
          const n1 = noise.sample(vec3(along.mul(0.3), lb.x, 0.3)).level(0).g.sub(0.5);
          const n2 = noise.sample(vec3(along.mul(1.3), lb.x, 0.7)).level(0);
          const wob = n1.mul(0.6).add(n2.g.sub(0.5).mul(0.16)).add(n2.b.sub(0.5).mul(0.06));
          const dl = abs(dot(wp.xz.sub(A.add(ab.mul(s))), side).sub(wob));
          const wide = lb.z.mul(n2.r.mul(1.6).add(0.3));
          const front = age.mul(lb.y);
          const reached = smoothstep(front, front.sub(0.3), along);
          const heat = exp(age.sub(along.div(lb.y)).max(0).div(lb.w.negate()));
          const core = smoothstep(wide.mul(0.45), wide.mul(0.05), dl);
          const gash = smoothstep(wide.mul(1.6), wide.mul(0.5), dl);
          glow.addAssign(core.mul(reached).mul(heat).mul(4.5));
          dark.assign(max(dark, gash.mul(reached).mul(0.8)));
        });
      });
    });
    return vec2(glow, dark);
  });
  return {
    at: (wp, gate = float(1)) => marks(wp, gate),
    glow: (m, color) => vec3(1.0, 0.38, 0.08).mul(m.x).mul(color.mul(0.3).add(0.12)),
    shade: (m) => float(1).sub(m.y),
  };
}
