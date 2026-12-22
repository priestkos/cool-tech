import { decode, encode, convertIndexedToRgb } from "fast-png";
function pixels(bytes) {
  const image = decode(bytes);
  const data = image.palette ? convertIndexedToRgb(image) : image.data;
  const channels = data.length / (image.width * image.height);
  if (image.depth !== 8 || channels < 3)
    throw Error("Choose an RGB or RGBA PNG for recoloring.");
  return { ...image, channels, data };
}

// Region PNGs contain 1-based IDs. Keep the garment silhouette and the
// original cel shading when recoloring a panel or laying a print inside it.
export async function dyeRegions(
  png,
  row,
  p,
  load,
  fromBase64,
  unpainted = png,
) {
  const prefix = row.zone.key + ".";
  const changes = row.dyes
    .filter((d) => d.key.startsWith(prefix))
    .map(({ key, color }) => {
      const tint = p.tints[key],
        texture = p.textures[key];
      if (!tint && !texture) return null;
      return {
        print: texture ? pixels(fromBase64(texture)) : null,
        dye: tint?.match(/\w\w/g).map((c) => parseInt(c, 16)),
        mid: Math.max(...color.match(/\w\w/g).map((c) => parseInt(c, 16))),
      };
    });
  if (!changes.some(Boolean)) return png;
  const mask = decode(await load("pieces/" + row.zone.file));
  const { data, width, height, channels } = pixels(png);
  // A dark whole-fabric tint must not dim a light accent added on top.
  const source = unpainted === png ? data : pixels(unpainted).data;
  for (let y = 0; y < height; y++) {
    const line = Math.floor(((y + 0.5) * mask.height) / height) * mask.width;
    for (let x = 0; x < width; x++) {
      const edit =
        changes[
          mask.data[line + Math.floor(((x + 0.5) * mask.width) / width)] - 1
        ];
      if (!edit) continue;
      const i = (y * width + x) * channels;
      if (channels === 4 && !data[i + 3]) continue;
      const { dye, print, mid } = edit;
      const value = Math.max(source[i], source[i + 1], source[i + 2]);
      const shade = Math.min(1, (value + 8) / (mid + 8));
      const shine = Math.max(0, (value - mid) / Math.max(64, 255 - mid)) * 0.6;
      const j = print
        ? (Math.floor(((y + 0.5) * print.height) / height) * print.width +
            Math.floor(((x + 0.5) * print.width) / width)) *
          print.channels
        : 0;
      const opacity = print?.channels === 4 ? print.data[j + 3] / 255 : 1;
      for (let k = 0; k < 3; k++) {
        let color = dye?.[k] ?? 255;
        if (print) color = (color * print.data[j + k]) / 255;
        const painted = color * shade + (255 - color) * shine;
        data[i + k] = Math.round(
          data[i + k] * (1 - opacity) + painted * opacity,
        );
      }
    }
  }
  return encode({ width, height, channels, data }, { zlib: { level: 1 } });
}
