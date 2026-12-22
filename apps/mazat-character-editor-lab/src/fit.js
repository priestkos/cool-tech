// Studio's merged meshes use common, armature-space coordinates in metres.
import { packAvatar } from "./avatar.js";
import { setAccessorProp } from "./safe-keys.js";

function typedArrayCtor(componentType) {
  switch (componentType) {
    case 5126:
      return Float32Array;
    case 5125:
      return Uint32Array;
    case 5123:
      return Uint16Array;
    case 5121:
      return Uint8Array;
    default:
      return undefined;
  }
}

function accessorTypeWidth(type) {
  switch (type) {
    case "VEC2":
      return 2;
    case "VEC3":
      return 3;
    case "VEC4":
      return 4;
    case "SCALAR":
      return 1;
    default:
      return undefined;
  }
}

export function stream(model, index) {
  const a = model.doc.accessors[index],
    v = model.doc.bufferViews[a.bufferView];
  const ctor = typedArrayCtor(a.componentType);
  const width = accessorTypeWidth(a.type);
  if (!ctor || width === undefined || a.sparse || v.byteStride)
    throw Error(
      "This model needs dense Studio vertex buffers for shape editing.",
    );
  return new ctor(
    model.binary.buffer,
    model.binary.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0),
    a.count * width,
  );
}
function box(data, ids) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const i of ids)
    for (let k = 0; k < 3; k++) {
      const x = data[3 * i + k];
      min[k] = Math.min(min[k], x);
      max[k] = Math.max(max[k], x);
    }
  return { min, max };
}
export function bounds(model, pattern) {
  for (const mesh of model.doc.meshes) {
    const p = mesh.primitives.find((p) =>
      pattern.test(model.doc.materials[p.material]?.name),
    );
    if (p)
      return box(
        stream(model, p.attributes.POSITION),
        stream(model, p.indices),
      );
  }
}
export function syncBounds(a, data) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i++) {
    const k = i % 3;
    min[k] = Math.min(min[k], data[i]);
    max[k] = Math.max(max[k], data[i]);
  }
  setAccessorProp(a, "min", min);
  setAccessorProp(a, "max", max);
}
function meshNode(model, kind) {
  return model.doc.nodes.find((n) => n.name === kind && n.mesh !== undefined);
}

// Reuse the outfit's complete rig, body mask and clothing weights. Move donor
// geometry into its scalp frame and remap face joints by bone name.
export function assemble(body, face, hair) {
  const { doc } = body;
  const chunks = [body.binary];
  let length = body.binary.length;
  function transplant(src, kind) {
    if (!src) return;
    const node = meshNode(body, kind),
      donor = meshNode(src, kind);
    const destSkin = doc.skins[node.skin],
      sourceSkin = src.doc.skins[donor.skin];
    const mesh = structuredClone(src.doc.meshes[donor.mesh]);
    const old = doc.meshes[node.mesh];
    const skull = body.scalp ?? bounds(body, /_HairBack_/),
      from = src.scalp ?? bounds(src, /_HairBack_/);
    const scale = (skull.max[0] - skull.min[0]) / (from.max[0] - from.min[0]);
    const shift = [
      0,
      skull.max[1] - from.max[1] * scale,
      skull.min[2] - from.min[2] * scale,
    ];
    const jointNames = destSkin.joints.map((j) => doc.nodes[j].name);
    const head = jointNames.indexOf("J_Bip_C_Head");
    const boneMap = sourceSkin.joints.map((j) =>
      jointNames.indexOf(src.doc.nodes[j].name),
    );
    const remap = new Map();
    function copy(index, semantic) {
      if (remap.has(index)) return remap.get(index);
      const a = structuredClone(src.doc.accessors[index]);
      const data = stream(src, index).slice();
      if (semantic === "POSITION" || semantic === "delta") {
        for (let i = 0; i < data.length; i++)
          data[i] =
            data[i] * scale + (semantic === "POSITION" ? shift[i % 3] : 0);
        if (a.min || semantic === "POSITION") syncBounds(a, data);
      }
      if (semantic === "JOINTS_0")
        for (let i = 0; i < data.length; i++) {
          const j = boneMap[data[i]];
          data[i] = kind === "Hair" || j < 0 ? head : j;
        }
      const offset = Math.ceil(length / 4) * 4;
      chunks.push(new Uint8Array(offset - length), new Uint8Array(data.buffer));
      length = offset + data.byteLength;
      a.byteOffset = 0;
      a.bufferView =
        doc.bufferViews.push({
          buffer: 0,
          byteOffset: offset,
          byteLength: data.byteLength,
        }) - 1;
      const newIndex = doc.accessors.push(a) - 1;
      remap.set(index, newIndex);
      return newIndex;
    }
    for (const [i, p] of mesh.primitives.entries()) {
      p.material = old.primitives[kind === "Hair" ? 0 : i].material;
      p.indices = copy(p.indices, "indices");
      for (const k in p.attributes) p.attributes[k] = copy(p.attributes[k], k);
      for (const t of p.targets || [])
        for (const k in t) t[k] = copy(t[k], k === "POSITION" ? "delta" : k);
    }
    doc.meshes[node.mesh] = mesh;
  }
  transplant(face, "Face");
  transplant(hair, "Hair");
  return packAvatar(doc, chunks, length);
}

// The closed expressions squeeze the folds across each other (up to
// 3.7 mm in Angry), burying the ink. Give both edges the same motion,
// then ease back into the original expression over the next few rows.
function lipRows(model, mesh, skin) {
  const pos = stream(model, skin.attributes.POSITION);
  const uv = stream(model, skin.attributes.TEXCOORD_0);
  const columns = new Map();
  const rows = [];
  for (const i of new Set(stream(model, skin.indices))) {
    const u = uv[2 * i] * 1024,
      v = uv[2 * i + 1] * 1024;
    if (Math.abs(u - 512) > 63 || Math.abs(v - 775.8) > 18) continue;
    const side = v < 775.8 ? 0 : 1;
    if (Math.abs(v - 775.8) < 1) {
      const key = Math.round(u);
      if (!columns.has(key)) columns.set(key, []);
      columns.get(key)[side] = i;
    }
    rows.push({ i, u, v, side });
  }
  // The mouth lining has separate UVs but shares positions along the edge.
  const rim = new Map();
  for (const row of rows)
    if (Math.abs(row.v - 775.8) < 1)
      rim.set(pos.subarray(3 * row.i, 3 * row.i + 3).join(), row);
  const inside = mesh.primitives.find((p) =>
    /_FaceMouth_/.test(model.doc.materials[p.material].name),
  );
  for (const i of new Set(stream(model, inside.indices))) {
    const row = rim.get(pos.subarray(3 * i, 3 * i + 3).join());
    if (row) rows.push({ ...row, i });
  }
  const pairs = [...columns.entries()].filter(
    ([, pair]) => pair[0] != null && pair[1] != null,
  );
  const center = columns.get(512);
  if (center?.[0] == null || center[1] == null)
    throw Error("Missing Studio lip seam.");
  const weights = rows.map(({ i, u, v, side }) => {
    const [, [upper, lower]] = pairs.reduce((a, b) =>
      Math.abs(a[0] - u) < Math.abs(b[0] - u) ? a : b,
    );
    const weight = Math.min(1, (18 - Math.abs(v - 775.8)) / 17);
    return { i, upper, lower, weight: weight * (side ? -0.5 : 0.5) };
  });
  return { weights, center };
}

// The Studio neutral mesh leaves ~0.4 mm of teeth visible. Use the rig's
// own closing motion so both sides of the skin / inner mouth seam move together.
export function refineFace(model) {
  const { doc } = model;
  const node = meshNode(model, "Face");
  const mesh = doc.meshes[node.mesh];
  const names = mesh.extras?.targetNames;
  const skin = mesh.primitives.find((p) =>
    /_Face_\d+_SKIN/.test(doc.materials[p.material].name),
  );
  const close = skin?.targets?.[names?.indexOf("Fcl_MTH_Close")];
  if (!close) return;
  const { POSITION, NORMAL, TEXCOORD_0 } = skin.attributes;
  const pos = stream(model, POSITION);
  const { weights, center } = lipRows(model, mesh, skin);
  const [upperY, lowerY] = center.map((i) => 3 * i + 1);
  const gap = pos[upperY] - pos[lowerY];
  const offset = stream(model, close.POSITION).slice();
  for (let i = 0; i < offset.length; i++) {
    offset[i] *= 0.85;
    pos[i] += offset[i];
  }
  syncBounds(doc.accessors[POSITION], pos);

  // Preserve the vertices of open expressions and vowels at full weight.
  // Blinks, brow adjustments and mouth size controls keep the new rest pose.
  for (const [j, name] of names.entries()) {
    if (
      !/^Fcl_(ALL|MTH)_(Close|Neutral|Fun|Angry|Joy|Sorrow|Surprised|A|I|U|E|O)$/.test(
        name,
      )
    )
      continue;
    const index = skin.targets[j].POSITION;
    const delta = stream(model, index);
    // Angry opens the mouth on Rimor and Tio, while Sorrow closes it.
    // Classify the original endpoint rather than relying on the label.
    if (name !== "Fcl_MTH_Close" && gap + delta[upperY] - delta[lowerY] <= 0) {
      const original = delta.slice();
      for (const { i, upper, lower, weight } of weights)
        for (let k = 1; k <= 2; k++)
          delta[i * 3 + k] +=
            weight * (original[3 * lower + k] - original[3 * upper + k]);
    } else {
      for (let i = 0; i < offset.length; i++) delta[i] -= offset[i];
    }
    syncBounds(doc.accessors[index], delta);
  }

  // Blend the steep fold into the cheek lighting, keeping the surrounding
  // face and the inside of the mouth independent of this adjustment.
  const uv = stream(model, TEXCOORD_0);
  const normal = stream(model, NORMAL);
  for (const i of new Set(stream(model, skin.indices))) {
    // Soften the light transition over the bridge without displacing the
    // silhouette. Keep MToon in charge of the profile line as the head turns.
    const dx = uv[2 * i] * 1024 - 512;
    const dy = uv[2 * i + 1] * 1024 - 680;
    const nose = Math.max(0, 1 - (dx / 54) ** 2 - (dy / 53) ** 2);
    if (nose > 0) {
      const k = i * 3;
      const z = normal[k + 2] + 0.48 * nose;
      const length = Math.hypot(normal[k], normal[k + 1], z);
      normal[k] /= length;
      normal[k + 1] /= length;
      normal[k + 2] = z / length;
    }
    const u = dx / 85;
    const v = (uv[i * 2 + 1] * 1024 - 775) / 24;
    const weight = Math.min(1, 2 * (1 - u ** 4 - v ** 4));
    if (weight <= 0) continue;
    const k = i * 3;
    const x = normal[k];
    const y = normal[k + 1] * (1 - weight) - 0.18 * weight;
    const z = normal[k + 2] * (1 - weight) + weight;
    const length = Math.hypot(x, y, z);
    normal[k] = x / length;
    normal[k + 1] = y / length;
    normal[k + 2] = z / length;
  }
}

// The shared face rigs trim the upper outer corners of each brow card to
// suit the native brow. Complete the strip before applying a library shape.
// Keep the same skinned vertices and expression targets on both sides.
export function fitBrows(model, style) {
  const { doc } = model;
  const mesh = doc.meshes[meshNode(model, "Face").mesh];
  const q = mesh.primitives.find((p) =>
    /_FaceBrow_/.test(doc.materials[p.material].name),
  );
  if (!q) return;
  const uv = stream(model, q.attributes.TEXCOORD_0);
  const pos = stream(model, q.attributes.POSITION);
  const indices = stream(model, q.indices);
  const uses = new Map();
  for (const i of indices) uses.set(i, (uses.get(i) || 0) + 1);

  // Several rigs end the upper row in a single disconnected wedge. Drop
  // that triangle so the extended middle row meets the next full column.
  const wedge = (i) => uses.get(i) === 1 && uv[2 * i + 1] < 0.4;
  let count = 0;
  for (let j = 0; j < indices.length; j += 3) {
    const tri = indices.subarray(j, j + 3);
    if (tri.some(wedge)) continue;
    indices.set(tri, count);
    count += 3;
  }
  setAccessorProp(doc.accessors[q.indices], "count", count);
  const columns = new Map();
  for (const i of new Set(indices.subarray(0, count))) {
    const u = Math.round(uv[i * 2] * 1024);
    if (!columns.has(u)) columns.set(u, []);
    columns.get(u).push(i);
  }
  // Allow a transparent gutter for mipmaps. The widest shapes reach
  // x=41 and y=232 in the 1024 by 256 atlas.
  const wide = [148, 153, 156].includes(style);
  const [outer, topY, bottomY] = wide ? [32, 48, 240] : [60, 66, 194];
  for (const column of columns.values()) {
    const v = (i) => uv[i * 2 + 1];
    column.sort((a, b) => v(a) - v(b));
    const bottom = column.at(-1);
    const middle = column.at(-2);
    if (middle == null || v(bottom) <= v(middle))
      throw Error("Unsupported brow vertex layout.");
    const step = v(bottom) - v(middle);
    const slope = [0, 1, 2].map(
      (k) => (pos[bottom * 3 + k] - pos[middle * 3 + k]) / step,
    );
    for (const i of column) {
      const u = uv[i * 2];
      const x = Math.min(u, 1 - u) * 1024;
      const mapped = (outer + ((x - 86) / (462 - 86)) * (470 - outer)) / 1024;
      uv[i * 2] = u < 0.5 ? mapped : 1 - mapped;
      const y = i === bottom ? bottomY : i === column[0] ? topY : 129;
      const delta = y / 256 - v(i);
      for (let k = 0; k < 3; k++) pos[i * 3 + k] += slope[k] * delta;
      uv[i * 2 + 1] = y / 256;
    }
  }
}

export const bell = (n, center, width) =>
  Math.exp(-(((n - center) / width) ** 2));
export function shape(model, values) {
  if (!Object.values(values).some(Boolean)) return;
  const { doc } = model;
  const skull = bounds(model, /_Face_\d+_SKIN/),
    iris = bounds(model, /_EyeIris_/);
  if (!skull || !iris)
    throw Error(
      "Shape editing requires separate VRoid face and iris materials.",
    );
  const v = (key) => (values[key] || 0) / 100;
  const eyeY = (iris.min[1] + iris.max[1]) / 2,
    eyeX = iris.max[0] * 0.66,
    chin = skull.min[1],
    unit = (skull.max[1] - chin) / 0.23;
  const visited = new Set();
  for (const node of doc.nodes.filter((n) => n.mesh !== undefined)) {
    const mesh = doc.meshes[node.mesh];
    for (const p of mesh.primitives) {
      if (
        doc.materials[p.material].extras?.ornament &&
        !doc.materials[p.material].extras.beard
      )
        continue;
      const index = p.attributes.POSITION;
      if (visited.has(index)) continue;
      visited.add(index);
      const positions = stream(model, index);
      const browIds = new Set();
      if (node.name === "Face")
        for (const q of mesh.primitives)
          if (/FaceBrow/.test(doc.materials[q.material].name))
            for (const i of stream(model, q.indices)) browIds.add(i);
      for (let i = 0; i < positions.length; i += 3) {
        let x = positions[i],
          y = positions[i + 1],
          z = positions[i + 2];
        const side = Math.sign(x),
          ax = Math.abs(x);
        if (node.name === "Face" || doc.materials[p.material].extras?.beard) {
          const u = (ax - eyeX) / unit,
            w = (y - eyeY) / unit;
          const eye =
            bell(u, 0, 0.042) *
            bell(w, 0, 0.04) *
            Math.min(1, ax / 0.015) *
            Math.max(0, Math.min(1, z / 0.03));
          const jaw = bell((y - chin) / unit, 0.032, 0.039);
          positions[i] +=
            side *
              unit *
              eye *
              (u * v("eyeSize") * 0.29 + v("spacing") * 0.007) +
            x * jaw * v("jaw") * 0.19;
          positions[i + 1] +=
            unit *
            (eye * (w * v("eyeSize") * 0.34 + u * v("tilt") * 0.29) -
              bell((y - chin) / unit, 0, 0.023) * v("chin") * 0.013);
          positions[i + 2] +=
            unit *
            bell(ax, 0, 0.013) *
            bell(w, -0.032, 0.018) *
            Math.max(0, Math.min(1, z / 0.055)) *
            v("nose") *
            0.012;
          positions[i] +=
            x * bell(ax, 0, 0.036) * bell(w, -0.054, 0.014) * v("mouth") * 0.47;
          if (browIds.has(i / 3))
            positions[i + 1] +=
              unit * (v("browHeight") * 0.011 + v("browAngle") * u * 0.36);
        } else if (node.name === "Body") {
          const t = y / chin,
            torso = bell(ax, 0, 0.205);
          const hips = bell(t, 0.66, 0.067),
            waist = bell(t, 0.771, 0.053),
            chest = bell(t, 0.888, 0.052);
          const legs = bell(t, 0.51, 0.111);
          positions[i] +=
            x *
            (torso *
              (hips * v("hips") * 0.22 +
                waist * v("waist") * 0.23 +
                legs * v("thighs") * 0.18) +
              bell(t, 0.94, 0.055) *
                bell(ax, 0.16, 0.12) *
                v("shoulders") *
                0.115);
          positions[i + 2] +=
            z *
            torso *
            (hips * v("hips") * 0.145 +
              waist * v("waist") * 0.16 +
              legs * v("thighs") * 0.17);
          positions[i + 2] +=
            chest *
            bell(ax, 0.07, 0.074) *
            Math.max(0, Math.min(1, z / 0.095)) *
            v("bust") *
            0.044;
        } else if (node.name === "Hair") {
          const w = Math.max(
            0,
            Math.min(1, (eyeY + 0.04 * unit - y) / (0.12 * unit)),
          );
          positions[i + 1] -= w * w * unit * v("hairLength") * 0.123;
          positions[i] *= 1 + v("hairVolume") * 0.14;
          positions[i + 2] += (z + 0.025) * v("hairVolume") * 0.095;
        }
      }
      syncBounds(doc.accessors[index], positions);
    }
  }
}
