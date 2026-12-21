import { decode, encode } from "fast-png";
import { enabled } from "./traits.js";
// Face texture coordinates in a 400-unit design space. Paint after skin tint,
// before shading so the same markings work across skin tones and exports.
export function markings(png, p, color) {
  const style = p.facePaint,
    hair = p.facialHair;
  if (!enabled(style) && !["stubble", "thin"].includes(hair)) return png;
  const { data, width, height, channels } = decode(png);
  const red = [185, 42, 49],
    cream = [255, 239, 206],
    ink = [72, 39, 37];
  const shade = (color || "#342327")
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
  function dab(
    x,
    y,
    w,
    h,
    fill,
    angle = 0,
    strength = 1,
    square = 2,
    soft = 0,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      r = Math.hypot(w, h) + 1;
    for (
      let j = Math.max(0, Math.floor(((y - r) * height) / 400));
      j < Math.min(height, ((y + r) * height) / 400);
      j++
    )
      for (
        let i = Math.max(0, Math.floor(((x - r) * width) / 400));
        i < Math.min(width, ((x + r) * width) / 400);
        i++
      ) {
        const dx = ((i + 0.5) * 400) / width - x,
          dy = ((j + 0.5) * 400) / height - y;
        const a = Math.abs((dx * c + dy * s) / w),
          b = Math.abs((dy * c - dx * s) / h);
        if (a > 1 || b > 1) continue;
        const d = (a ** square + b ** square) ** (1 / square);
        const amount =
          strength *
          Math.max(
            0,
            Math.min(1, (1 - d) / (soft || 400 / width / Math.min(w, h))),
          );
        let k = channels * (i + width * j);
        for (let n = 0; n < 3; n++)
          data[k + n] = Math.round(
            data[k + n] + (fill[n] - data[k + n]) * amount,
          );
      }
  }
  for (const side of [-1, 1]) {
    const x = 200 + side * 76;
    if (style === "fawn") {
      dab(x, 260, 39, 24, [222, 90, 52], 0, 0.45, 2, 1);
      for (const [u, y, w, h] of [
        [58, 256, 5.9, 6.4],
        [76, 250, 6.2, 6.5],
        [94, 245, 6.9, 6.3],
        [69, 270, 4.2, 4.4],
      ])
        dab(200 + side * u, y, w, h, cream, -side * 0.28);
    }
    if (style === "cat") {
      dab(200 + side * 4, 268, 6, 4, ink, -side * 0.45);
      for (let j = -1; j <= 1; j++)
        dab(x, 268 + j * 9, 24, 1.6, ink, j * 0.24 * side);
    }
    if (style === "freckles")
      for (let j = 1; j < 33; j++)
        dab(
          200 + side * (20 + Math.abs(Math.sin(j * 62)) * 70),
          263 + 13 * Math.cos(j * 39 + side),
          1.1 + (j % 3) * 0.43,
          1.6,
          ink,
          0,
          0.46,
        );
    if (style === "stars")
      for (let [u, y, r] of [
        [56, 264, 6],
        [78, 258, 10],
        [91, 269, 4],
      ]) {
        dab(200 + side * u, y, r * 0.33, r, cream, 0.2);
        dab(200 + side * u, y, r, r * 0.31, cream, 0.2);
      }
    if (hair === "thin")
      dab(200 + side * 12, 296, 12.3, 2.15, shade, side * 0.19, 0.96);
  }
  if (style === "war") {
    dab(200, 257, 122, 8.2, red, 0, 0.95, 9);
    dab(200, 268, 114, 1.7, red, 0, 0.9, 7);
  }
  if (style === "bindi") dab(200, 178, 6, 6, [162, 28, 36]);
  if (style === "bandage") {
    dab(274, 264, 24, 9, cream, -0.32, 1, 4);
    dab(274, 264, 10, 8, [226, 158, 108], -0.32, 1, 5);
    for (const i of [-18, -14, 14, 18])
      for (const j of [-3, 3])
        dab(274 + i, 264 - 0.32 * i + j, 1, 1, [156, 90, 53]);
  }
  if (style === "kiss") {
    dab(119, 257, 10, 4, red, -0.52);
    dab(133, 253, 10, 4, red, 0.09);
    dab(128, 263, 15, 4, red, -0.23);
    dab(126, 258, 18, 0.9, [231, 94, 96], -0.23, 0.74);
  }
  if (style === "scar" || style === "brow") {
    const [x, y] = style === "brow" ? [277, 185] : [127, 271];
    dab(x - 2, y, 2.4, 27, cream, 0.48, 0.66);
    dab(x, y, 1.9, 28, [143, 61, 54], 0.48, 0.9);
    if (style === "scar")
      for (let j = -1; j <= 1; j++)
        dab(x - j * 4, y + j * 8, 5, 0.9, ink, 0.38);
  }
  if (hair === "stubble") {
    for (let y = 295; y < 370; y += 1.6)
      for (let x = 78; x < 322; x += 1.7) {
        let u = Math.abs(x - 200);
        if (y < 326 - 0.0038 * u * u + 6 * Math.sin(u / 11)) continue;
        const t = Math.sin(x * 413 + y * 17);
        dab(x + t * 0.8, y + Math.sin(x * 31), 1.7, 1.9, shade, 0, 0.09);
        if (t > 0.13) dab(x, y, 0.55, 1.1, shade, -0.3, 0.37);
      }
  }
  return encode({ data, width, height, channels }, { zlib: { level: 1 } });
}
