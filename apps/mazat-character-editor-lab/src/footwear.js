import { stream, syncBounds } from "./fit.js";
// The base feet are in a flat stance. Platform and heel cuts use a pitched
// last. Bend the forefoot into the toe box, tapering to zero above the ankle.
export function fitShoes(model, row, male) {
  if (!row) return;
  const cut = (row.family || row.id).slice(6);
  const flat = [
    "001",
    "007",
    "011",
    "025",
    "103",
    "108",
    "Initial_080",
    "Initial_1001",
  ].includes(cut);
  const open = [
    "016",
    "019",
    "022",
    "026",
    "104",
    "105",
    "107",
    "Initial_040",
    "Initial_060",
  ].includes(cut);
  const unit = male ? 1.17 : 1,
    { doc } = model;
  for (const mesh of doc.meshes)
    for (const p of mesh.primitives) {
      const material = doc.materials[p.material];
      const suit =
        material.extras?.mazatFabric?.key === "InnerTop-Initial_010.0";
      if (!suit && !/_Body_\d+_SKIN/.test(material.name)) continue;
      const a = p.attributes.POSITION,
        pos = stream(model, a);
      for (const v of new Set(stream(model, p.indices))) {
        let i = v * 3,
          x = pos[i] / unit,
          y = pos[i + 1] / unit,
          z = pos[i + 2] / unit;
        if (suit && !open && y < 0.178) {
          // The stocking is a separate, thicker shell around the ankle.
          const tuck = Math.min(1, (0.178 - y) / 0.075);
          pos[i] += unit * tuck * (Math.sign(x) * 0.079 - x) * 0.17;
          pos[i + 2] -= unit * tuck * (z + 0.01) * 0.12;
          pos[i + 1] += unit * tuck * (0.035 - y) * 0.12;
        }
        if (y > 0.125) continue;
        const center = Math.sign(x) * 0.079;
        const k = Math.min(1, (0.125 - y) / 0.072);
        const lift = Math.max(0, Math.min(1, (z + 0.04) / 0.115));
        const toe = flat
          ? 0.012
          : cut === "107"
            ? 0.002
            : open
              ? -0.003
              : -0.001;
        pos[i] +=
          unit *
          k *
          (center - x) *
          (cut === "107" ? 0.33 : flat ? 0.15 : open ? 0.18 : 0.23);
        pos[i + 1] +=
          unit * k * ((toe - 0.018) * lift + (0.029 - y) * (flat ? 0.1 : 0.22));
        pos[i + 2] -=
          unit *
          k *
          Math.max(0, z + 0.018) *
          (flat ? (male ? 0.15 : 0.05) : male ? 0.265 : 0.165);
      }
      syncBounds(doc.accessors[a], pos);
    }
}
// Each pair of toe nail surfaces occupies a separate strip on the foot atlas.
export function polish(data, width, height, hex) {
  if (!hex || hex === "none") return;
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16));
  for (const center of [0.359, 0.641])
    for (let y = Math.floor(0.791 * height); y < 0.995 * height; y++)
      for (
        let x = Math.floor((center - 0.014) * width);
        x < (center + 0.014) * width;
        x++
      ) {
        const i = 4 * (x + y * width);
        const shine = Math.abs(x / width - center - 0.005) < 0.0014 ? 0.35 : 0;
        for (let j = 0; j < 3; j++)
          data[i + j] = rgb[j] + (255 - rgb[j]) * shine;
      }
}
