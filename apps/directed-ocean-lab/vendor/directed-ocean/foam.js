// Generates a seamless, tileable procedural sea-foam texture (R: macro web, G: fine bubbles, B: mist).
const OceanFoam = (() => {
  function hash(x, y, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function smoothstep(a, b, x) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  // Periodic value noise on a cells x cells grid.
  function periodicNoise(u, v, cells, seed) {
    const x = u * cells, y = v * cells;
    const x0 = Math.floor(x) % cells, y0 = Math.floor(y) % cells;
    const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
    const fx = x - Math.floor(x), fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(x0, y0, seed), b = hash(x1, y0, seed);
    const c = hash(x0, y1, seed), d = hash(x1, y1, seed);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }

  // Periodic Worley F1 and F2 distances on a cells x cells grid.
  function makeWorley(cells, seed) {
    const px = new Float32Array(cells * cells);
    const py = new Float32Array(cells * cells);
    for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
      const i = y * cells + x;
      px[i] = 0.12 + 0.76 * hash(x, y, seed);
      py[i] = 0.12 + 0.76 * hash(x, y, seed + 97);
    }
    return (u, v) => {
      const gx = u * cells, gy = v * cells;
      const ix = Math.floor(gx), iy = Math.floor(gy);
      const fx = gx - ix, fy = gy - iy;
      let d1 = 9, d2 = 9;
      for (let oy = -1; oy <= 1; oy++) {
        const cy = (iy + oy + cells) % cells;
        for (let ox = -1; ox <= 1; ox++) {
          const cx = (ix + ox + cells) % cells;
          const idx = cy * cells + cx;
          const dx = ox + px[idx] - fx;
          const dy = oy + py[idx] - fy;
          const d = dx * dx + dy * dy;
          if (d < d1) { d2 = d1; d1 = d; }
          else if (d < d2) { d2 = d; }
        }
      }
      return [Math.sqrt(d1), Math.sqrt(d2)];
    };
  }

  function generate(size = 256) {
    const wA = makeWorley(7, 11);
    const wB = makeWorley(15, 29);
    const wC = makeWorley(28, 53);
    const wD = makeWorley(48, 83);
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) / size;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size;
        // Domain warp keeps bubble webs organic instead of grid-like.
        const warpX = (periodicNoise(u, v, 8, 101) - 0.5) * 0.055 + (periodicNoise(u, v, 16, 131) - 0.5) * 0.02;
        const warpY = (periodicNoise(u, v, 8, 173) - 0.5) * 0.055 + (periodicNoise(u, v, 16, 199) - 0.5) * 0.02;
        const wu = (u + warpX + 1) % 1;
        const wv = (v + warpY + 1) % 1;

        const [a1, a2] = wA(wu, wv);
        const [b1, b2] = wB(wu, wv);
        const [c1, c2] = wC(wu, wv);
        const [d1] = wD(wu, wv);

        const fbm = 0.52 * periodicNoise(wu, wv, 8, 211)
          + 0.30 * periodicNoise(wu, wv, 16, 241)
          + 0.18 * periodicNoise(wu, wv, 32, 277);

        // R: Macro sea-foam web — dark open-water pockets framed by bright lacy veins.
        const largeHoles = smoothstep(0.24, 0.58, a1);
        const medWeb = 1.0 - smoothstep(0.03, 0.22, b2 - b1);
        const medHoles = smoothstep(0.22, 0.56, b1);
        const macro = Math.min(1, Math.max(0,
          0.52 * largeHoles + 0.32 * medHoles + 0.34 * medWeb + 0.26 * fbm - 0.22));

        // G: Fine bubble foam — crisp small foam cells + frothy filaments.
        const fineRims = 1.0 - smoothstep(0.02, 0.18, c2 - c1);
        const microBubbles = smoothstep(0.18, 0.54, d1);
        const fine = Math.min(1, Math.max(0,
          0.48 * microBubbles + 0.42 * fineRims + 0.28 * fbm - 0.14));

        // B: Soft wispy mist/spray breakup density.
        const mist = Math.min(1, Math.max(0, 0.65 * fbm + 0.35 * smoothstep(0.15, 0.65, c1)));

        const i = 4 * (y * size + x);
        data[i] = Math.round(macro * 255);
        data[i + 1] = Math.round(fine * 255);
        data[i + 2] = Math.round(mist * 255);
        data[i + 3] = 255;
      }
    }
    return data;
  }

  // Build full CPU box-filtered mip chain for immediate WebGPU upload.
  function mipChain(base, size) {
    const levels = [{ size, data: base }];
    let prev = base, prevSize = size;
    while (prevSize > 1) {
      const nextSize = prevSize >> 1;
      const next = new Uint8Array(nextSize * nextSize * 4);
      for (let y = 0; y < nextSize; y++) for (let x = 0; x < nextSize; x++) {
        const i00 = 4 * ((2 * y) * prevSize + (2 * x));
        const i10 = i00 + 4;
        const i01 = i00 + 4 * prevSize;
        const i11 = i01 + 4;
        const o = 4 * (y * nextSize + x);
        for (let c = 0; c < 4; c++) {
          next[o + c] = (prev[i00 + c] + prev[i10 + c] + prev[i01 + c] + prev[i11 + c] + 2) >> 2;
        }
      }
      levels.push({ size: nextSize, data: next });
      prev = next; prevSize = nextSize;
    }
    return levels;
  }

  return { generate, mipChain };
})();
