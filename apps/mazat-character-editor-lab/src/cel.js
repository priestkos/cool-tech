import { decode, encode } from "fast-png";

// Solar racing uses neutral shade multipliers and a narrow ink line.
export function solarFabric(material) {
  const toon = material.extensions.VRMC_materials_mtoon;
  const shade = /Bottoms/i.test(material.name) ? 0.42128396 : 0.664425731;
  Object.assign(toon, {
    shadeColorFactor: [shade, shade, shade],
    shadingShiftFactor: 1,
    shadingToonyFactor: 1,
    giEqualizationFactor: 0.9,
    outlineWidthMode: "worldCoordinates",
    outlineWidthFactor: 0.0008,
    // Exposed reverse faces at folded sleeves use this ink directly.
    // Keep the warm trim on lower garments and shoes.
    outlineColorFactor: ["Tops", "Outerwear", "InnerTop", "Onepiece"].includes(
      material.extras?.mazatFabric?.slot,
    )
      ? [0.012, 0.011, 0.015]
      : [0.0612460561, 0.008568122, 0.014443838],
    outlineLightingMixFactor: 0,
  });
  toon.shadeMultiplyTexture.index =
    material.pbrMetallicRoughness.baseColorTexture.index;
}

// Find the most common fabric dyes, counting opaque texels more heavily.
// Group shades of the same dye more aggressively than changes in hue.
const light = (r, g, b) => (r + 2 * g + b) / 4;
function distance(r, g, b, p) {
  const dr = r - p.r,
    dg = g - p.g,
    db = b - p.b;
  const v = light(dr, dg, db);
  const ratio = (0.65 * v) / (p.y + 18);
  return (
    v * v +
    6 *
      ((dr - dg - ratio * (p.r - p.g)) ** 2 +
        (db - dg - ratio * (p.b - p.g)) ** 2)
  );
}
function swatches(data, c) {
  const bins = new Map();
  for (let i = 0; i < data.length; i += c) {
    const a = c === 4 ? data[i + 3] : 255;
    if (!a) continue;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2],
      key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let p = bins.get(key);
    if (!p) bins.set(key, (p = { r: 0, g: 0, b: 0, n: 0 }));
    p.r += a * r;
    p.g += a * g;
    p.b += a * b;
    p.n += a;
  }
  const colors = [];
  for (const p of [...bins.values()].sort((a, b) => b.n - a.n)) {
    p.r /= p.n;
    p.g /= p.n;
    p.b /= p.n;
    p.y = light(p.r, p.g, p.b);
    if (
      colors.every(
        (q) =>
          distance(p.r, p.g, p.b, q) >
          Math.min(q.y > 200 ? 42 : 68, 17 + 0.35 * q.y) ** 2,
      )
    )
      colors.push(p);
    if (colors.length >= 48) break;
  }
  return colors;
}

// Suppress weave and grain inside a panel without blurring printed edges.
function average(src, width, height, radius) {
  const tmp = new Float32Array(width * height),
    out = new Float32Array(tmp.length);
  const span = 2 * radius + 1;
  for (let y = 0; y < height; y++) {
    let s = 0;
    for (let x = -radius, i = y * width; x < width; x++) {
      s += src[i + Math.min(width - 1, x + radius)];
      if (x >= 0) {
        tmp[i + x] = s / span;
        s -= src[i + Math.max(0, x - radius)];
      } else s += src[i];
    }
  }
  for (let x = 0; x < width; x++) {
    let s = 0;
    for (let y = -radius; y < height; y++) {
      s += tmp[x + Math.min(height - 1, y + radius) * width];
      if (y >= 0) {
        out[x + y * width] = s / span;
        s -= tmp[x + Math.max(0, y - radius) * width];
      } else s += tmp[x];
    }
  }
  return out;
}
const bin = (v) => Math.min(255, Math.max(0, v)) >> 2;
const ramp = (t) => Math.min(1, Math.max(0, t + 0.5));
export function celFabric(png) {
  const { width, height, channels: c, data, depth } = decode(png);
  if (depth !== 8 || (c !== 3 && c !== 4))
    throw Error("Expected an RGB or RGBA garment texture");
  const colors = swatches(data, c);
  if (!colors.length) return png;
  const lum = new Float32Array(width * height);
  for (let i = 0; i < lum.length; i++)
    lum[i] = light(data[i * c], data[i * c + 1], data[i * c + 2]);
  const radius = Math.max(5, Math.round(Math.max(width, height) / 220));
  const near = average(lum, width, height, 3);
  const far = average(lum, width, height, radius);
  const power = average(
    lum.map((y) => y * y),
    width,
    height,
    radius,
  );
  const lookup = new Uint8Array(64 ** 3);
  for (let i = 0; i < data.length; i += c) {
    if (c === 4 && !data[i + 3]) continue;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const y = lum[i / c],
      local = near[i / c],
      deltaLocal = y - local;
    const soften = Math.min(1, Math.max(0, 2 - Math.abs(deltaLocal) / 10));
    const offset = deltaLocal * soften;
    const key =
      (bin(r - offset) << 12) | (bin(g - offset) << 6) | bin(b - offset);
    if (!lookup[key]) {
      let best = Infinity;
      for (let k = 0; k < colors.length; k++) {
        const d = distance(
          (key >> 12) * 4 + 1.5,
          ((key >> 6) & 63) * 4 + 1.5,
          (key & 63) * 4 + 1.5,
          colors[k],
        );
        if (d < best) {
          best = d;
          lookup[key] = k + 1;
        }
      }
    }
    const p = colors[lookup[key] - 1];
    // Directional folds now come from the MToon light. Retain local
    // seam contrast and small highlights on buckles and other hardware.
    const detail = y - far[i / c];
    // Local contrast restores stitching. Suppress it across high contrast print boundaries to avoid halos.
    const variance = power[i / c] - far[i / c] ** 2;
    const ink =
      ramp((260 - variance) / 250) *
      Math.max(-25, Math.min(12, detail * 1.5)) *
      ramp((Math.abs(detail) - 6) / 7) *
      ramp((40 - Math.abs(detail)) / 20);
    for (let k = 0; k < 3; k++) {
      const base = k === 0 ? p.r : k === 1 ? p.g : p.b;
      data[i + k] = Math.round(
        Math.max(0, Math.min(255, base * 0.96 + data[i + k] * 0.04 + ink)),
      );
    }
  }
  return encode({ width, height, channels: c, data }, { zlib: { level: 3 } });
}
