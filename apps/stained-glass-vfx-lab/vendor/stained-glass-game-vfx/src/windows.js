// The hall's own stained glass: every window is empty until the slam, then fills from the sill up.
// The patterns are drawn once into textures (one per wall, one for the rose) by a shader, so everything
// that needs them (the glass itself, the moonlight on the floor and on the characters, the light shafts in
// the air, the dust) reads the same picture, blurred as far as the moon's half-degree blurs it.
//
// Left and right walls: five lancet windows each, two lights with four medallions apiece and an oculus with
// a rosette. Colours run warm at the near end to cool by the rose, so the light down the nave is a sweep.
// The rose: a hub, twelve petals in three bands (gold, ruby, blue) and twelve foils.
import * as THREE from 'three/webgpu';
import {
  vec2, vec3, vec4, float, int, uv, length, atan, sin, cos, fract, floor, min, max, clamp, smoothstep, mix, dot,
  texture, uniform, uniformArray, round, abs, normalize, select, exp,
} from 'three/tsl';
import { HALL, B, windowFill, roseFill, ease, sat } from './stage.js';

const hash = (x) => fract(sin(x).mul(43758.5453));
const hash2 = (p) => fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))).mul(43758.5453));

// box-filtered cover of a came of width w at distance d, for a filter of radius k
const cover = (d, w, k) => clamp(min(float(w / 2), d.add(k)).sub(max(float(-w / 2), d.sub(k))).div(k.mul(2)), 0, 1);

function voronoi(x) {
  const n = floor(x), f = fract(x);
  let md = float(8), mr = vec2(0), mg = vec2(0);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const g = vec2(i, j), o = hash2(n.add(g)).mul(0.8).add(0.1), r = g.add(o).sub(f), d = dot(r, r), c = d.lessThan(md);
    md = c.select(d, md); mr = c.select(r, mr); mg = c.select(g, mg);
  }
  let wall = float(8);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const g = mg.add(vec2(i, j)), o = hash2(n.add(g)).mul(0.8).add(0.1), r = g.add(o).sub(f), dr = r.sub(mr);
    wall = dot(dr, dr).greaterThan(1e-5).select(min(wall, dot(mr.add(r).mul(0.5), normalize(dr.add(vec2(1e-5, 0))))), wall);
  }
  return { wall, cell: n.add(mg) };
}

// ---- palettes: [field, deep, accent, medA, medB, centre, border, borderAccent] per window
const P = (a) => a.map((c) => new THREE.Vector3(...c));
const WARM_TO_COOL = [
  P([[1, 0.55, 0.1], [0.72, 0.2, 0.02], [0.85, 0.05, 0.08], [0.85, 0.05, 0.1], [0.1, 0.25, 0.95], [1, 0.9, 0.6], [0.12, 0.25, 0.85], [1, 0.85, 0.4]]),
  P([[0.9, 0.08, 0.1], [0.48, 0.02, 0.05], [1, 0.7, 0.15], [1, 0.75, 0.2], [0.1, 0.3, 1], [1, 0.95, 0.75], [1, 0.65, 0.12], [0.1, 0.3, 1]]),
  P([[0.72, 0.12, 0.6], [0.34, 0.05, 0.45], [1, 0.75, 0.25], [0.15, 0.45, 1], [1, 0.6, 0.15], [1, 0.95, 0.8], [0.35, 0.08, 0.6], [1, 0.8, 0.3]]),
  P([[0.12, 0.28, 0.95], [0.04, 0.08, 0.5], [0.85, 0.06, 0.1], [0.9, 0.08, 0.12], [1, 0.75, 0.2], [1, 0.95, 0.8], [0.85, 0.06, 0.1], [1, 0.85, 0.4]]),
  P([[0.05, 0.6, 0.65], [0.02, 0.25, 0.4], [1, 0.7, 0.2], [0.12, 0.3, 1], [0.95, 0.5, 0.1], [1, 0.95, 0.8], [0.06, 0.2, 0.7], [1, 0.8, 0.3]]),
];

// ---- the texture area of a wall: z from ZA down to ZB, y from YA up to YB
const ZA = 7.2, ZB = -13.2, YA = 2.5, YB = 10.9;
const LI = { off: 0.58, w: 1.02, sill: 2.71, spring: 8.1 }, OC = { y: 9.62, r: 0.47 };

// the pattern of one wall at (z, y), with a filter radius k. side: -1 left, +1 right (palettes reversed)
function wallDesign(side, z, y, k, pal) {
  const iF = clamp(round(float(5.8).sub(z).div(4.4)), 0, 4);
  const pi = side < 0 ? iF : float(4).sub(iF);
  const col = (j) => pal.element(int(pi.mul(8).add(j)));
  const zc = float(5.8).sub(iF.mul(4.4));
  const lx = zc.sub(z);
  // which light, and where in it
  const right = lx.greaterThan(0);
  const qx = lx.sub(right.select(float(LI.off), float(-LI.off)));
  const below = y.lessThan(LI.spring);
  const dSide = max(abs(qx).sub(LI.w / 2), float(LI.sill).sub(y));
  const dHead = max(length(vec2(qx, y).sub(vec2(LI.w / 2, LI.spring))).sub(LI.w), length(vec2(qx, y).sub(vec2(-LI.w / 2, LI.spring))).sub(LI.w));
  const dL = below.select(dSide, dHead);
  const dO = length(vec2(lx, y.sub(OC.y))).sub(OC.r);
  const inOc = dO.lessThan(dL);
  const open = clamp(k.sub(min(dL, dO)).div(k.mul(2)), 0, 1);

  // --- inside a light
  const e = dL.negate();                                     // distance in from the edge
  const inBorder = e.lessThan(0.075);
  const sb = y.add(abs(qx).mul(0.5));
  const fsb = fract(sb.div(0.14));
  const dSeg = min(fsb, float(1).sub(fsb)).mul(0.14);
  const jB = floor(sb.div(0.14));
  const mk = clamp(round(y.sub(3.55).div(1.22)), 0, 3);
  const mc = float(3.55).add(mk.mul(1.22));
  const mv = vec2(qx, y.sub(mc));
  const mr = length(mv);
  const dm = mr.sub(0.33);
  const inMed = dm.lessThan(0);
  const ma = atan(mv.x, mv.y);
  const sec = ma.add(Math.PI).div(Math.PI / 3);
  const fsec = fract(sec);
  const dSecLine = min(fsec, float(1).sub(fsec)).mul(Math.PI / 3).mul(mr);
  const inCentre = mr.lessThan(0.125);
  // a ring of pearls just inside each medallion's rim
  const pa = ma.add(Math.PI).div(Math.PI / 9);
  const pc = vec2(sin(floor(pa).add(0.5).mul(Math.PI / 9).sub(Math.PI)), cos(floor(pa).add(0.5).mul(Math.PI / 9).sub(Math.PI))).mul(0.285);
  const dPearl = length(mv.sub(pc)).sub(0.03);
  const inPearl = dPearl.lessThan(0);
  const tv = vec2(qx, y.sub(LI.spring + 0.42));
  const dTre = length(tv).sub(0.2);
  const vor = voronoi(vec2(qx, y).div(0.15).add(pi.mul(7.3)).add(right.select(float(3.1), float(0))));
  const dWall = vor.wall.mul(0.15);
  const hc = hash(dot(vor.cell, vec2(7.13, 3.71)).add(pi.mul(1.7)));
  const dl = inBorder.select(min(dSeg, abs(e.sub(0.075))),
    inMed.select(min(min(abs(dm), inCentre.select(abs(mr.sub(0.125)), min(min(abs(mr.sub(0.125)), mr.greaterThan(0.24).select(abs(dPearl), dSecLine)), mr.greaterThan(0.24).select(abs(mr.sub(0.245)), float(9))))), float(9)),
      min(min(dWall, abs(dm)), min(abs(e.sub(0.075)), y.greaterThan(LI.spring + 0.1).select(abs(dTre), float(9))))));
  const lead = max(cover(dl, 0.02, k), cover(abs(e.sub(0.012)), 0.024, k));
  const field = hc.lessThan(0.12).select(col(2), mix(col(1), col(0), smoothstep(0.15, 0.85, hc)));
  const secOdd = floor(sec).sub(floor(floor(sec).div(2)).mul(2)).greaterThan(0.5);
  const medCol = inCentre.select(col(5), inPearl.select(vec3(1, 0.97, 0.88), secOdd.select(col(4).mul(0.8), col(3).mul(0.85))));
  const treCol = col(5);
  const bodd = jB.sub(floor(jB.div(3)).mul(3)).equal(1);
  let lightCol = inBorder.select(bodd.select(col(7), col(6)), inMed.select(medCol, y.greaterThan(LI.spring + 0.1).and(dTre.lessThan(0)).select(treCol, field)));

  // --- the oculus: a rosette of eight petals in a ring of sixteen
  const ov = vec2(lx, y.sub(OC.y));
  const orr = length(ov);
  const oa = atan(ov.x, ov.y);
  const osec = oa.add(Math.PI).div(Math.PI / 4);
  const ofs = fract(osec);
  const oRing = orr.greaterThan(0.38);
  const rsec = oa.add(Math.PI).div(Math.PI / 8);
  const rfs = fract(rsec);
  const odl = orr.lessThan(0.12).select(abs(orr.sub(0.12)),
    oRing.select(min(abs(orr.sub(0.38)), min(rfs, float(1).sub(rfs)).mul(Math.PI / 8).mul(orr)),
      min(min(abs(orr.sub(0.12)), abs(orr.sub(0.38))), min(ofs, float(1).sub(ofs)).mul(Math.PI / 4).mul(orr))));
  const oLead = max(cover(odl, 0.02, k), cover(abs(dO.negate().sub(0.012)), 0.024, k));
  const oOdd = floor(osec).sub(floor(floor(osec).div(2)).mul(2)).greaterThan(0.5);
  const ocCol = orr.lessThan(0.12).select(col(5), oRing.select(col(6), oOdd.select(col(3), col(4))));

  const leadAll = inOc.select(oLead, lead);
  const base = inOc.select(ocCol, lightCol);
  const h = inOc.select(hash(floor(osec).add(pi.mul(3.3))), inBorder.select(hash(jB.add(pi.mul(5.1))), inMed.select(hash(floor(sec).add(mk.mul(6)).add(pi)), hc)));
  const shade = mix(float(0.62), float(1), smoothstep(0.01, 0.04, inOc.select(odl, dl)));
  const glass = base.mul(h.mul(0.26).add(0.86)).mul(shade).mul(float(1).sub(leadAll));
  return { open, glass, lead: leadAll, win: iF };
}

// the rose, centred at (0, 10.5) in the end wall: (x, y) relative to its centre
function roseDesign(x, y, k) {
  const r = length(vec2(x, y));
  const a = atan(y, x);
  const step = Math.PI / 6;
  const pi = round(a.div(step));
  const da = a.sub(pi.mul(step));                             // angle from this petal's middle line
  const half = Math.PI / 12;
  const C = (c) => vec3(...c);
  // hub
  const inHub = r.lessThan(0.42);
  const hsec = a.add(Math.PI).div(Math.PI / 3);
  const hfs = fract(hsec);
  // petal
  const edge = r.mul(float(half).sub(abs(da))).sub(0.07);     // metres in from the spoke
  const rOut = float(2.1).add(cos(clamp(da.div(half - 0.07 / 2.1), -1, 1).mul(Math.PI / 2)).mul(0.12));
  const inPetal = r.greaterThan(0.64).and(r.lessThan(rOut)).and(edge.greaterThan(0));
  // foil
  const fv = vec2(x, y).sub(vec2(cos(pi.mul(step)), sin(pi.mul(step))).mul(2.72));
  const fr = length(fv);
  const inFoil = fr.lessThan(0.36);
  const dOpen = min(min(r.sub(0.42), max(max(float(0.64).sub(r), r.sub(rOut)), edge.negate())), fr.sub(0.36));
  const open = clamp(k.sub(dOpen).div(k.mul(2)), 0, 1);
  // cames
  const zoneD = min(abs(r.sub(1.12)), abs(r.sub(1.62)));
  const midLine = abs(da).mul(r);
  const fa = atan(fv.y, fv.x);
  const fsec = fa.add(Math.PI).div(Math.PI / 2);
  const ffs = fract(fsec);
  const dl = inHub.select(r.lessThan(0.16).select(abs(r.sub(0.16)), min(abs(r.sub(0.16)), min(hfs, float(1).sub(hfs)).mul(Math.PI / 3).mul(r))),
    inFoil.select(fr.lessThan(0.12).select(abs(fr.sub(0.12)), min(abs(fr.sub(0.12)), min(ffs, float(1).sub(ffs)).mul(Math.PI / 2).mul(fr))),
      min(zoneD, midLine)));
  const rim = min(abs(dOpen), float(9));
  const lead = max(cover(dl, 0.022, k), cover(rim.sub(0.012).abs(), 0.024, k));
  // colours
  const podd = pi.sub(floor(pi.div(2)).mul(2)).greaterThan(0.5);
  const side = da.greaterThan(0);
  const petalCol = r.lessThan(1.12).select(side.select(C([1, 0.78, 0.25]), C([1, 0.9, 0.6])),
    r.lessThan(1.62).select(podd.select(C([0.85, 0.05, 0.12]), C([0.7, 0.1, 0.5])), podd.select(C([0.1, 0.25, 0.95]), C([0.35, 0.12, 0.85]))));
  const hodd = floor(hsec).sub(floor(floor(hsec).div(2)).mul(2)).greaterThan(0.5);
  const hubCol = r.lessThan(0.16).select(C([1, 0.95, 0.75]), hodd.select(C([0.85, 0.05, 0.12]), C([0.1, 0.25, 0.95])));
  const fodd = floor(fsec).sub(floor(floor(fsec).div(2)).mul(2)).greaterThan(0.5);
  const foilCol = fr.lessThan(0.12).select(C([1, 0.85, 0.4]), fodd.select(C([0.05, 0.65, 0.3]), C([1, 0.55, 0.1])));
  const base = inHub.select(hubCol, inFoil.select(foilCol, petalCol));
  const h = hash(pi.mul(3.1).add(floor(r.mul(4))).add(side.select(float(1.7), float(0))));
  const shade = mix(float(0.62), float(1), smoothstep(0.01, 0.045, dl));
  return { open, glass: base.mul(h.mul(0.24).add(0.88)).mul(shade).mul(float(1).sub(lead)), lead, r };
}

// ---- draw the patterns into textures once
function bake(renderer, w, h, colorNode) {
  const rt = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  rt.texture.wrapS = rt.texture.wrapT = THREE.ClampToEdgeWrapping;
  const sc = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.NoBlending, premultipliedAlpha: false });
  m.colorNode = colorNode.rgb;
  m.opacityNode = colorNode.a;              // the opening: 1 where light gets through, 0 on the stone
  m.toneMapped = false;
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m));
  cam.position.z = 0.5;
  renderer.setRenderTarget(rt);
  renderer.render(sc, cam);
  renderer.setRenderTarget(null);
  return rt;
}

export function createWindows(renderer, { moonDir, time }) {
  const pal = uniformArray(WARM_TO_COOL.flat(), 'vec3');
  const TW = 2048, TH = 1024;
  const kTex = float((ZA - ZB) / TW * 0.8);
  const wallNode = (side) => {
    const z = float(ZA).sub(uv().x.mul(ZA - ZB));
    const y = float(YB).sub(uv().y.mul(YB - YA));      // drawn upside down: the texture is sampled flipped
    const d = wallDesign(side, z, y, kTex, pal);
    return vec4(d.glass, d.open);
  };
  const rtL = bake(renderer, TW, TH, wallNode(-1));
  const rtR = bake(renderer, TW, TH, wallNode(1));
  const RR = 3.3;
  const roseNode = (() => {
    const x = uv().x.sub(0.5).mul(2 * RR), y = float(0.5).sub(uv().y).mul(2 * RR);
    const d = roseDesign(x, y, float(2 * RR / 1024 * 0.8));
    return vec4(d.glass, d.open);
  })();
  const rtRose = bake(renderer, 1024, 1024, roseNode);

  // ---- how far each window has filled (the height of the glass front), and the rose (radius)
  const frontL = uniformArray([0, 0, 0, 0, 0].map(() => 0), 'float');
  const frontR = uniformArray([0, 0, 0, 0, 0].map(() => 0), 'float');
  const U = { rose: uniform(0), glow: uniform(1), fade: uniform(1), gain: uniform(2.3) };

  // ---- the glass in the walls: one sheet per wall at the tracery's middle, showing the texture where it is open
  const S = (side) => {
    const rt = side < 0 ? rtL : rtR;
    const fronts = side < 0 ? frontL : frontR;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const s = texture(rt.texture, uv());
    const z = float(ZA).sub(uv().x.mul(ZA - ZB));
    const y = float(YA).add(uv().y.mul(YB - YA));
    const i = clamp(round(float(5.8).sub(z).div(4.4)), 0, 4);
    const front = fronts.element(int(i));
    const set = smoothstep(0.0, 0.05, front.sub(y));                   // filled below the front
    const age = front.sub(y);                                           // metres since the front passed
    const hot = exp(age.max(0).div(-0.35));
    const lum = dot(s.rgb, vec3(0.3, 0.5, 0.2));
    const isLead = smoothstep(0.03, 0.005, lum).mul(s.a);
    const lit = side < 0 ? 1.0 : 0.62;                                  // the moon is behind the left windows
    const glass = s.rgb.mul(U.glow).mul(lit * 1.9).mul(hot.mul(1.6).add(1));
    const leadGlow = vec3(1.0, 0.75, 0.4).mul(hot.mul(2.5)).mul(isLead);
    m.colorNode = glass.add(leadGlow).add(vec3(1, 0.92, 0.75).mul(smoothstep(0.12, 0.0, abs(age)).mul(3)));
    m.opacityNode = s.a.mul(set).mul(U.fade);
    const g = new THREE.PlaneGeometry(ZA - ZB, YB - YA);
    const mesh = new THREE.Mesh(g, m);
    // the plane's +x along the wall toward -z, +y up; facing into the hall
    mesh.position.set(side * HALL.glassX, (YA + YB) / 2, (ZA + ZB) / 2);
    mesh.rotation.y = side < 0 ? Math.PI / 2 : Math.PI / 2;
    if (side > 0) mesh.scale.x = 1;
    mesh.renderOrder = 3;
    return mesh;
  };
  const glassL = S(-1), glassR = S(1);
  // the rose glass
  const roseMesh = (() => {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const s = texture(rtRose.texture, uv());
    const rr = length(uv().sub(0.5).mul(2 * RR));
    const age = U.rose.sub(rr);
    const set = smoothstep(0.0, 0.06, age);
    const hot = exp(age.max(0).div(-0.5));
    m.colorNode = s.rgb.mul(U.glow).mul(2.3).mul(hot.mul(1.6).add(1)).add(vec3(1, 0.92, 0.75).mul(smoothstep(0.15, 0.0, abs(age)).mul(3)));
    m.opacityNode = s.a.mul(set).mul(U.fade);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * RR, 2 * RR), m);
    mesh.position.set(HALL.rose[0], HALL.rose[1], HALL.roseZ);
    mesh.renderOrder = 3;
    return mesh;
  })();

  // ---- the light through the walls at a point: which wall the moon's ray leaves by, and what it passes through.
  // Returns { open (0..1, how much of the moon gets in along this line), tint (colour the light takes on) }.
  const L = vec3(moonDir.x, moonDir.y, moonDir.z);
  const MOON_R = 0.0045;
  const through = (p, sharp = 0) => {
    const tL = float(-HALL.glassX).sub(p.x).div(L.x);
    const tR = float(HALL.roseZ).sub(p.z).div(L.z);
    const useWall = tL.lessThan(tR);
    // left wall
    const H = p.add(L.mul(tL));
    const u = float(ZA).sub(H.z).div(ZA - ZB), v = H.y.sub(YA).div(YB - YA);
    const inL = u.greaterThan(0).and(u.lessThan(1)).and(v.greaterThan(0)).and(v.lessThan(1));
    const lodL = tL.mul(MOON_R).div((ZA - ZB) / TW).mul(2).max(1).log2().add(sharp);
    const sL = texture(rtL.texture, vec2(u, v)).level(lodL);
    const iL = clamp(round(float(5.8).sub(H.z).div(4.4)), 0, 4);
    const filledL = smoothstep(0.0, 0.05, frontL.element(int(iL)).sub(H.y));
    // rose
    const H2 = p.add(L.mul(tR));
    const ru = H2.x.sub(HALL.rose[0]).div(2 * RR).add(0.5), rv = H2.y.sub(HALL.rose[1]).div(2 * RR).add(0.5);
    const inR = ru.greaterThan(0).and(ru.lessThan(1)).and(rv.greaterThan(0)).and(rv.lessThan(1));
    const lodR = tR.mul(MOON_R).div(2 * RR / 1024).mul(2).max(1).log2().add(sharp);
    const sR = texture(rtRose.texture, vec2(ru, rv)).level(lodR);
    const rr = length(vec2(H2.x.sub(HALL.rose[0]), H2.y.sub(HALL.rose[1])));
    const filledR = smoothstep(0.0, 0.06, U.rose.sub(rr));
    const s = useWall.select(sL, sR);
    const ok = useWall.select(inL.select(float(1), float(0)), inR.select(float(1), float(0)));
    const filled = useWall.select(filledL, filledR).mul(U.fade);
    const open = s.a.mul(ok);
    // the glass sends its colours on brighter than the bare moon would (the glass gathers it)
    const glassTint = s.rgb.div(s.a.max(0.02)).mul(U.gain);
    const tint = mix(vec3(1), glassTint, filled);
    return { open, tint };
  };
  // as a multiplier on a surface's colour: only where the moon actually reaches through the glass
  const tintAt = (p) => {
    const t = through(p);
    return mix(vec3(1), t.tint, smoothstep(0.05, 0.4, t.open));
  };

  function update(t) {
    for (let i = 0; i < 5; i++) {
      frontL.array[i] = 2.2 + 8.7 * ease((t - windowFill(-1, i)) / B.fill);
      frontR.array[i] = 2.2 + 8.7 * ease((t - windowFill(1, i)) / B.fill);
    }
    U.rose.value = 3.5 * ease((t - roseFill()) / 1.1);
    U.fade.value = 1 - ease((t - B.dip) / 0.5);
  }

  return { glassL, glassR, roseMesh, through, tintAt, update, U, rtL, rtR, rtRose, frontL, frontR };
}
