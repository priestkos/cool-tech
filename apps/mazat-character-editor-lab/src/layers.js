import { decode, convertIndexedToRgb } from "fast-png";
import { stream, syncBounds } from "./fit.js";

// A cylindrical depth map around the waist. Distances are in Astrid's
// bind-space metres. Both fitted rigs use the same garment topology.
const columns = 96,
  rows = 106,
  start = 0.52,
  step = 0.006,
  // The origin is almost on the back seam of fitted blouses. Centre the
  // rays inside the waist so that seam is sampled like the rest of the hem.
  centerZ = 0.034;
const angle = (x, z) => (Math.atan2(x, z) * columns) / (2 * Math.PI);
const wrap = (x) => (x + columns) % columns;
const clamp = (x, max) => Math.max(0, Math.min(x, max));
const ring = (y) => (y - start) / step;

function coverage(png) {
  const image = decode(png),
    { width, height } = image;
  const data = image.palette ? convertIndexedToRgb(image) : image.data;
  const stride = data.length / (width * height);
  if (stride !== 4 && stride !== 2) return () => true;
  return (u, v) => {
    const x = clamp(Math.floor(u * width), width - 1),
      y = clamp(Math.floor(v * height), height - 1);
    return data[(y * width + x + 1) * stride - 1] >= 115;
  };
}

// Rasterize only visible cloth. Many short garments are made by painting
// transparent areas on a full-length coat or pair of trousers.
function project(depth, { pos, uv, index, map }, scale) {
  const visible = coverage(map);
  const corners = [];
  for (let i = 0; i < pos.length / 3; i++) {
    const x = pos[i * 3] / scale,
      z = pos[i * 3 + 2] / scale - centerZ;
    corners.push({
      x: angle(x, z),
      y: ring(pos[i * 3 + 1] / scale),
      r: Math.hypot(x, z),
      u: uv[i * 2],
      v: uv[i * 2 + 1],
    });
  }
  for (let j = 0; j < index.length; j += 3) {
    const a = corners[index[j]],
      b = corners[index[j + 1]],
      c = corners[index[j + 2]];
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
      y1 = Math.min(rows - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    if (y1 < y0 || Math.min(a.r, b.r, c.r) < 0.035) continue;
    const bx = b.x - a.x - Math.round((b.x - a.x) / columns) * columns,
      cx = c.x - a.x - Math.round((c.x - a.x) / columns) * columns;
    const by = b.y - a.y,
      cy = c.y - a.y;
    const det = bx * cy - by * cx;
    if (Math.abs(det) < 1e-7) continue;
    const x0 = Math.ceil(a.x + Math.min(0, bx, cx)),
      x1 = Math.floor(a.x + Math.max(0, bx, cx));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const t = ((x - a.x) * cy - (y - a.y) * cx) / det,
          s = ((y - a.y) * bx - (x - a.x) * by) / det,
          w = 1 - t - s;
        if (Math.min(t, s, w) < -1e-6) continue;
        const r = w * a.r + t * b.r + s * c.r;
        const k = y * columns + wrap(x);
        if (
          r > depth[k] &&
          r < 0.3 &&
          visible(w * a.u + t * b.u + s * c.u, w * a.v + t * b.v + s * c.v)
        )
          depth[k] = r;
      }
  }
}

// Share a smooth adjustment across adjacent folds and UV seams, rather
// than pulling individual shirt vertices through the pleats of a skirt.
function spread(field, across, width) {
  const out = new Float32Array(field.length);
  const limit = Math.ceil(width * 2.5);
  for (let d = -limit; d <= limit; d++) {
    const weight = Math.exp(-((d / width) ** 2));
    for (let y = 0; y < rows; y++) {
      if (!across && (y + d < 0 || y + d >= rows)) continue;
      for (let x = 0; x < columns; x++) {
        const i = y * columns + x,
          j = across ? y * columns + wrap(x + d) : i + d * columns;
        out[i] = Math.max(out[i], field[j] * weight);
      }
    }
  }
  return out;
}

// When a skirt spans both thighs, bind the overlapping ends of long
// shirts to the same hip and thigh blend as the skirt. Keep trousers,
// cropped shirts and the upper torso on their authored weights.
function matchDrape(model, layers, top, bottom, scale) {
  const band = Math.round(ring(0.765)) * columns;
  const skirt =
    bottom[band] > 0.1 - centerZ &&
    bottom[band + columns / 2] > 0.09 + centerZ &&
    bottom[band + columns / 4] > 0.155 &&
    bottom[band + (3 * columns) / 4] > 0.155;
  if (!skirt) return;
  const longTop = top
    .subarray(0, Math.round(ring(0.85)) * columns)
    .some((r) => r > 0);
  const { doc } = model;
  const body = doc.nodes.find((n) => n.name === "Body");
  const names = doc.skins[body.skin].joints.map((i) => doc.nodes[i].name);
  const hips = names.indexOf("J_Bip_C_Hips"),
    left = names.indexOf("J_Bip_L_UpperLeg"),
    right = names.indexOf("J_Bip_R_UpperLeg");
  if (Math.min(hips, left, right) < 0) return;
  for (const { pos, attributes, outer } of layers) {
    if (outer && !longTop) continue;
    const joints = stream(model, attributes.JOINTS_0),
      weights = stream(model, attributes.WEIGHTS_0);
    for (let i = 0; i < pos.length / 3; i++) {
      const h = pos[3 * i + 1] / scale,
        x = pos[3 * i] / scale;
      if (h > 0.84 || h < 0.56 || Math.abs(x) > 0.3) continue;
      const j = 4 * i;
      const main = joints[j];
      if (main !== hips && main !== left && main !== right) continue;
      const amount = 0.66 * clamp((0.84 - h) / 0.17, 1),
        side = 0.5 + 0.5 * Math.tanh(x / 0.085);
      joints.set([hips, left, right, 0], j);
      weights.set([1 - amount, amount * side, amount * (1 - side), 0], j);
    }
  }
}

// A cached PNG may be used on several different meshes. Cache only their
// small depth maps and let the worker evict them with the source texture.
const profiles = new WeakMap();
function profile(model, primitive, file, map, scale) {
  let files = profiles.get(map);
  if (!files) profiles.set(map, (files = new Map()));
  if (!files.has(file)) {
    const depth = new Float32Array(columns * rows);
    project(
      depth,
      {
        pos: stream(model, primitive.attributes.POSITION),
        uv: stream(model, primitive.attributes.TEXCOORD_0),
        index: stream(model, primitive.indices),
        map,
      },
      scale,
    );
    files.set(file, depth);
  }
  return files.get(file);
}

export function fitWaist(model, maps, rig, parts) {
  const garments = parts.filter((part) => !part.belt);
  if (garments.some((p) => p.outer) && garments.some((p) => !p.outer))
    fitLayer(model, maps, rig, garments, false);
  // A belt rides on top of the fitted shirt hem and the waistband. Measure
  // the deformed shirt again because it depends on the particular bottoms.
  if (parts.some((p) => p.belt)) fitLayer(model, maps, rig, parts, true);
}
function fitLayer(model, maps, rig, parts, beltPass) {
  const { doc } = model,
    scale = rig === "Rimor" ? 1.17 : 1;
  const layers = [];
  const top = new Float32Array(columns * rows),
    bottom = new Float32Array(columns * rows);
  for (const partInfo of parts) {
    const { primitive, file } = partInfo;
    const outer = beltPass ? partInfo.belt : partInfo.outer;
    const { attributes, material } = primitive;
    let part;
    if (beltPass && partInfo.outer) {
      part = new Float32Array(rows * columns);
      project(
        part,
        {
          pos: stream(model, attributes.POSITION),
          uv: stream(model, attributes.TEXCOORD_0),
          index: stream(model, primitive.indices),
          map: maps.get(material),
        },
        scale,
      );
    } else part = profile(model, primitive, file, maps.get(material), scale);
    const depth = outer ? top : bottom;
    for (let i = 0; i < part.length; i++)
      depth[i] = Math.max(depth[i], part[i]);
    layers.push({
      pos: stream(model, attributes.POSITION),
      attributes,
      accessor: doc.accessors[attributes.POSITION],
      outer,
    });
  }
  // Leave room for the cel outline and motion. Cap the correction so
  // outlying trim can't turn a fitted sleeve or a belt into a bulge.
  const field = new Float32Array(top.length);
  let peak = 0;
  for (let i = 0; i < field.length; i++) {
    if (!top[i] || !bottom[i]) continue;
    field[i] = clamp(
      bottom[i] + (beltPass ? 0.018 : 0.011) - top[i],
      beltPass ? 0.046 : 0.085,
    );
    peak = Math.max(peak, field[i]);
  }
  // Wide shorts also fill the waist ring. They have two independently
  // skinned legs, so only rebind the hem for a confirmed skirt panel.
  if (
    !beltPass &&
    parts.some(
      ({ primitive }) =>
        doc.materials[primitive.material].extras?.mazatFabric?.skirt,
    )
  )
    matchDrape(model, layers, top, bottom, scale);
  if (peak === 0) return;
  const smooth = spread(spread(field, true, 5), false, 11);
  for (const { pos, accessor, outer } of layers) {
    // Tight trousers sit directly on the body. Shrinking the waistband for
    // a long top can push it through the skin, especially under a raised belt.
    if (!outer) continue;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        z = pos[i + 2] - centerZ * scale,
        r = Math.hypot(x, z);
      const y = ring(pos[i + 1] / scale),
        a = angle(x, z);
      if (y < 0 || y >= rows - 1 || r < 0.04 * scale) continue;
      const col = Math.floor(a),
        u = a - col,
        row = Math.floor(y),
        v = y - row;
      const at = (j) =>
        smooth[j * columns + wrap(col)] * (1 - u) +
        smooth[j * columns + wrap(col + 1)] * u;
      const amount = (at(row) * (1 - v) + at(row + 1) * v) * scale;
      const factor = 1 + (amount * 1.16) / r;
      pos[i] *= factor;
      pos[i + 2] += z * (factor - 1);
    }
    syncBounds(accessor, pos);
  }
}
