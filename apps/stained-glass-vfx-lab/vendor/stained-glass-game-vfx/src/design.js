// The pattern of one pane of stained glass, worked out from the position alone, so the same sums draw
// the glass in the air and the light it throws on the floor (with the floor's blur), and need no texture.
//
// A pane is a crescent: the part of a big circle (radius R1, centre at the origin) left outside a smaller
// one (radius R2, centre e below). It reads as the cut a swift flew. Inside it, like a real leadlight:
// a narrow border of short pieces along both edges; between them hand-cut pieces that run along the cut,
// palest and hottest on its middle line and deepening to the edges; round jewels set along the middle.
// Every change of colour sits under a lead came, as in real glass.
import { vec2, vec3, float, length, atan, sin, cos, fract, floor, min, max, clamp, smoothstep, mix, dot, sqrt, texture, normalize } from 'three/tsl';

// the crescent's own numbers, for code that runs on the CPU (paths, lights)
export function crescent(cfg) {
  const { R1, R2, e } = cfg;
  const yTip = (R2 * R2 - R1 * R1 - e * e) / (2 * e);       // where the two circles cross
  const xTip = Math.sqrt(R1 * R1 - yTip * yTip);
  const psiTip = Math.atan2(xTip, yTip);                       // angle of a tip, measured from straight up
  const yc = (R1 + yTip) / 2;                                  // halfway up the pane: its origin in the world
  const rIn = (psi) => -e * Math.cos(psi) + Math.sqrt(R2 * R2 - e * e * Math.sin(psi) ** 2);
  // the middle of the band at an angle; past the tips, the outer circle
  const rMid = (psi) => (Math.abs(psi) < psiTip ? (rIn(psi) + R1) / 2 : R1);
  return { yTip, xTip, psiTip, yc, rIn, rMid };
}

const hash = (x) => fract(sin(x).mul(43758.5453));
const hash2 = (p) => fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))).mul(43758.5453));

// Voronoi with the exact distance to the nearest cell wall (two passes), unrolled into the node graph.
function voronoi(x, jitter) {
  const n = floor(x), f = fract(x);
  let md = float(8), mr = vec2(0), mg = vec2(0);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const g = vec2(i, j);
    const o = hash2(n.add(g)).mul(jitter).add((1 - jitter) / 2);
    const r = g.add(o).sub(f);
    const d = dot(r, r);
    const closer = d.lessThan(md);
    md = closer.select(d, md); mr = closer.select(r, mr); mg = closer.select(g, mg);
  }
  let wall = float(8);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const g = mg.add(vec2(i, j));
    const o = hash2(n.add(g)).mul(jitter).add((1 - jitter) / 2);
    const r = g.add(o).sub(f);
    const dr = r.sub(mr);
    const w = dot(mr.add(r).mul(0.5), normalize(dr.add(vec2(1e-5, 0))));
    wall = dot(dr, dr).greaterThan(1e-5).select(min(wall, w), wall);
  }
  return { wall, cell: n.add(mg), seed: n.add(mg).add(hash2(n.add(mg)).mul(jitter).add((1 - jitter) / 2)) };
}

// Returns a function of a design-space point P (metres) and a filter radius k (metres): what is there.
//   inside: 0..1 coverage of the crescent · lead: 0..1 cover of the cames · glass: the colour light takes through it
//   keyRaw: 0..1 along the swift's flight (for the cames) · keyPiece: the same, one value per piece (for the glass)
export function makeDesign(cfg, noiseTex) {
  const g = crescent(cfg);
  const { R1, R2, e, B, lead: W, rim: RIM, seg: SEG, cell: CELL = 0.085, squash = 0.6, seed = 0, dir = 1 } = cfg;
  const psiA = -g.psiTip;
  const span = 2 * g.psiTip;
  const C = (c) => vec3(c[0], c[1], c[2]);
  const pal = cfg.pal;
  const JSTEP = cfg.jewelStep ?? 0.34;

  return (P, k) => {
    const r = length(P);
    const d1 = r.sub(R1);                                     // < 0 inside the big circle
    const q = P.add(vec2(0, e));
    const d2 = length(q).sub(R2);                             // < 0 inside the small one
    const dC = max(d1, d2.negate());                          // < 0 inside the crescent
    const toOut = d1.negate(), toIn = d2;
    const edgeD = min(toOut, toIn);
    const psi = atan(P.x, P.y);
    const inBorder = edgeD.lessThan(B);
    const cps = cos(psi), sps = sin(psi);
    const rIn = cps.mul(-e).add(sqrt(float(R2 * R2).sub(sps.mul(sps).mul(e * e))));
    const thick = float(R1).sub(rIn).max(1e-3);              // width of the band here
    const s = psi.mul(R1);                                     // metres along the outer edge

    // the border: short pieces along whichever edge is nearer
    const nearOut = toOut.lessThan(toIn);
    const sb = nearOut.select(s, atan(q.x, q.y).mul(R2));
    const fs = fract(sb.div(SEG));
    const dSeg = min(fs, float(1).sub(fs)).mul(SEG);
    const jB = floor(sb.div(SEG));
    const jMod = jB.sub(floor(jB.div(6)).mul(6));

    // hand-cut pieces: cells drawn longer along the cut than across it
    const shift = seed * 3.17;
    const Q = vec2(s.mul(squash), toOut).div(CELL);
    const v = voronoi(Q.add(shift), 0.85);
    const dWall = v.wall.mul(CELL);
    const seedQ = v.seed.sub(shift).mul(CELL);
    const seedAcross = clamp(seedQ.y.div(thick), 0, 1);       // 0 at the outer edge, 1 at the inner
    const hC = hash(dot(v.cell, vec2(7.13, 3.71)).add(seed));
    const core = float(1).sub(seedAcross.mul(2).sub(1).abs()); // 1 on the middle of the cut
    const tone0 = clamp(core.add(hC.sub(0.5).mul(0.42)), 0, 1);
    const tone = hC.lessThan(0.14).select(tone0.mul(0.15), tone0);       // a few deep pieces anywhere, as real windows have
    const ramp = mix(mix(C(pal.edge), C(pal.mid), smoothstep(0.0, 0.42, tone)), C(pal.core), smoothstep(0.74, 1.0, tone));

    // a few roundels of crown glass along the middle of the cut, each with its bullseye
    const jI = floor(s.div(JSTEP));
    const psiJ = jI.add(0.5).mul(JSTEP).div(R1);
    const cj = cos(psiJ), sj = sin(psiJ);
    const rInJ = cj.mul(-e).add(sqrt(float(R2 * R2).sub(sj.mul(sj).mul(e * e))));
    const rMJ = rInJ.add(R1).mul(0.5);
    const rho = clamp(float(R1).sub(rInJ).sub(2 * B).mul(0.32), 0, cfg.jewelMax ?? 0.11);
    const hasJ = rho.greaterThan(0.06).and(psiJ.abs().lessThan(g.psiTip));
    const J = vec2(sj, cj).mul(rMJ);
    const dJr = length(P.sub(J));
    const dJ = hasJ.select(dJr.sub(rho), float(9));
    const inJ = dJ.lessThan(0);

    // distance to the nearest came, then how much of a came a filter of radius k sees
    const dBorderLine = edgeD.sub(B).abs();
    const dInterior = inJ.select(dJ.abs(), min(min(dWall, dJ.abs()), dBorderLine));
    const dl = inBorder.select(min(dSeg, dBorderLine), dInterior);
    const cover = (d, w) => clamp(min(float(w / 2), d.add(k)).sub(max(float(-w / 2), d.sub(k))).div(k.mul(2)), 0, 1);
    const lead = max(cover(dl, W), cover(dC.add(RIM / 2).abs(), RIM));
    const inside = clamp(k.sub(dC).div(k.mul(2)), 0, 1);

    // colour of the piece
    const hB = hash(jB.mul(39.346).add(nearOut.select(float(3.1), float(9.7))).add(seed));
    const borderCol = jMod.equal(1).select(C(pal.accent), C(pal.border));
    const jewelCol = C(pal.jewel ?? pal.core);
    const base = inBorder.select(borderCol, inJ.select(jewelCol, ramp));
    const h = inBorder.select(hB, inJ.select(hash(jI.mul(3.7).add(seed + 11)), hC));
    // antique glass: each piece a touch lighter or darker, with streaks running one way through it
    const ang = h.mul(6.2832);
    const streak = texture(noiseTex, vec2(dot(P, vec2(cos(ang), sin(ang))).mul(1.7), h.mul(5.3))).g;
    const rr = dJr.div(rho.max(0.01));
    const bullseye = float(1.05).add(cos(rr.mul(19)).mul(0.16)).add(smoothstep(0.2, 0.0, rr).mul(0.9)).sub(rr.pow(3).mul(0.35));
    const jewelShade = inJ.select(bullseye, float(1));
    const matting = mix(float(0.55), float(1), smoothstep(W / 2, W / 2 + 0.028, dl));     // painted shading by the lead
    const glass = base.mul(h.mul(0.24).add(0.88)).mul(streak.mul(0.4).add(0.8)).mul(jewelShade).mul(matting);

    // the order the swift lays it in
    const along = psi.sub(psiA).div(span);
    const keyRaw = dir > 0 ? along : float(1).sub(along);
    const psiSeed = seedQ.x.div(squash).div(R1);
    const alongPiece = inBorder.select(along, inJ.select(psiJ, psiSeed).sub(psiA).div(span));
    const keyPiece = (dir > 0 ? alongPiece : float(1).sub(alongPiece)).add(h.mul(0.06));
    return { inside, lead, glass, keyRaw, keyPiece, dl };
  };
}
