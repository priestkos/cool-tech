import { bald, defaultScalp } from "./hair.js";
import { accessories } from "./ornaments.js";
import { enabled } from "./traits.js";
import { polish } from "./footwear.js";
import {
  wardrobeCatalog,
  defaultTints,
  cutName,
  materialKeys,
  surfaces,
} from "./wardrobe.js";
import { starterWear } from "./catalog.js";
import { buildLocks } from "./strands.js";
import { packAvatar } from "./avatar.js";
import { bounds, syncBounds, stream } from "./fit.js";
import { setMeshPrimitives } from "./safe-keys.js";
import { decode, convertIndexedToRgb, encode } from "fast-png";

export const clothes = {
  Tops: "Tops",
  Bottoms: "Bottoms",
  Shoes: "Shoes",
  Outerwear: "Outerwear",
  Socks: "Socks",
  AccessoryNeck: "Neck",
  AccessoryArm: "Arms",
  AccessoryWaist: "Belts",
  AccessoryLeg: "Legs",
  InnerTop: "Undershirts",
  InnerBottom: "Base shorts",
  Onepiece: "Outfits",
};
export const styles = {
  AllHair: "Styles",
  Front: "Front",
  Back: "Back",
  Tied: "Ties",
  Sideburns: "Sides",
  Ahoge: "Cowlicks",
  Hanege: "Flyaways",
  Base: "Scalp",
};
export function selectPiece(p, slot, id, catalog = []) {
  const hair = Object.hasOwn(styles, slot),
    group = hair ? "locks" : "wear";
  const set = (p[group] ??= {});
  const previous = { ...set };
  if (slot === "AllHair") {
    p.locks = { AllHair: id };
    if (id !== bald && set.Base) p.locks.Base = set.Base;
    return;
  }
  if (hair && id && set.AllHair === bald) delete set.AllHair;
  if (hair && ["Front", "Back"].includes(slot)) {
    delete set.AllHair;
    if (slot === "Front") set.Back ??= "Back-101";
    else set.Front ??= "Front-001";
  }
  if (!hair && id) {
    const bundled = !Object.keys(previous).length && p.outfit !== "none";
    const splitting =
      !!previous.Onepiece && (slot === "Tops" || slot === "Bottoms");
    if (slot === "Onepiece") {
      delete set.Tops;
      delete set.Bottoms;
      delete set.AccessoryWaist;
    } else if (slot === "Tops" || slot === "Bottoms") delete set.Onepiece;
    if ((bundled || splitting) && slot !== "Onepiece") {
      set.Tops ??= starterWear.Tops;
      set.Bottoms ??= starterWear.Bottoms;
    }
    if (bundled && slot !== "Shoes") set.Shoes = starterWear.Shoes;
  }
  if (id) set[slot] = id;
  else delete set[slot];
  if (!hair) {
    if (!Object.keys(set).length) p.outfit = "none";
    const retained = new Set(
      catalog
        .filter(
          (r) =>
            set[r.slot] === r.id ||
            (r.legacySlot && set[r.legacySlot] === r.id),
        )
        .flatMap(materialKeys),
    );
    // Keep edits on a retained part even if preceding slots change their material count.
    const ids = (slots) =>
      Object.values(slots).flatMap(
        (key) =>
          catalog
            .find((x) => x.id === key)
            ?.parts.map((_, i) => key + "-" + i) || [],
      );
    const old = ids(previous),
      updated = ids(set);
    const first = ["Tio", "Rimor"].includes(p.base) ? 16 : 23;
    for (const field of ["tints", "textures"]) {
      const next = Object.fromEntries(
        Object.entries(p[field]).filter(([key]) => retained.has(key)),
      );
      old.forEach((key, k) => {
        const index = updated.indexOf(key);
        if (index >= 0 && p[field][first + k])
          next[first + index] = p[field][first + k];
      });
      p[field] = next;
    }
    if (id && id !== previous[slot])
      Object.assign(p.tints, defaultTints(catalog.find((r) => r.id === id)));
  }
}
export async function pieces(model, p, rig, load, fabricMap, color) {
  const shaved = p.locks?.AllHair === bald;
  if (shaved && Object.keys(p.locks).length !== 1)
    throw Error("Bald cannot be combined with other hair pieces.");
  const names = [
    ...Object.entries(p.wear || {}),
    ...(shaved ? [] : Object.entries(p.locks || {})),
  ];
  const separates = p.outfit === "none" || Object.keys(p.wear || {}).length > 0;
  const adorn = [p.ears, p.facialHair, p.earrings].some(enabled);
  if (!names.length && !separates && !adorn && !shaved && (p.base === "import" || !color)) return {};
  if (p.base === "import")
    throw Error("Studio parts require a fitted starter.");
  const get = (name) => load("pieces/" + name);
  const catalog = wardrobeCatalog(
    JSON.parse(new TextDecoder().decode(await get("index.json"))),
  );
  const rows = names.map(([slot, id]) => {
    const x = catalog.find(
      (x) => (x.slot === slot || x.legacySlot === slot) && x.id === id,
    );
    if (
      !x ||
      !Object.hasOwn(x.parts ? clothes : styles, slot) ||
      !Object.hasOwn(x.parts ? p.wear : p.locks, slot)
    )
      throw Error("Unknown part: " + slot);
    return x.slot === slot ? x : { ...x, slot };
  });
  if (p.locks?.AllHair && (p.locks.Front || p.locks.Back))
    throw Error("Choose a complete style or separate front and back hair.");
  if (p.wear?.Onepiece && (p.wear.Tops || p.wear.Bottoms))
    throw Error("Choose an outfit or separates.");
  const { doc, binary } = model;
  let size = binary.length;
  const chunks = [binary],
    maps = new Map();
  function accessor(buf, type, componentType = 5126) {
    const offset = Math.ceil(size / 4) * 4;
    chunks.push(
      new Uint8Array(offset - size),
      new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
    );
    size = offset + buf.byteLength;
    const index =
      doc.bufferViews.push({
        buffer: 0,
        byteOffset: offset,
        byteLength: buf.byteLength,
      }) - 1;
    const a = {
      bufferView: index,
      componentType,
      type,
      count: buf.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type],
    };
    if (type === "VEC3") syncBounds(a, buf);
    return doc.accessors.push(a) - 1;
  }
  const node = (kind) =>
    doc.nodes.find((n) => n.name === kind && n.mesh != null);
  const scalp = bounds(model, /_HairBack_/);
  const scale = scalp.max[0] / 0.0961;
  const shift = [0, scalp.max[1] - 1.658 * scale, scalp.min[2] + 0.139 * scale];
  async function append(mesh, material, { file, n, count }, hair = false, row) {
    const data = await get(file);
    const f = (offset, size) =>
      new Float32Array(data.buffer, data.byteOffset + offset, size);
    const u = (offset, size) =>
      new Uint16Array(data.buffer, data.byteOffset + offset, size);
    let pos = f(0, n * 3),
      normal = f(n * 12, n * 3),
      uv = f(n * 24, n * 2),
      index;
    let j, w;
    if (hair) {
      ({ pos, normal, uv, index } = buildLocks(
        pos,
        uv,
        p.build === "Chibi",
        p.build === "PS2",
      ));
      n = pos.length / 3;
      const head = doc.skins[node("Hair").skin].joints.findIndex(
        (i) => doc.nodes[i].name === "J_Bip_C_Head",
      );
      if (head < 0) throw Error("Missing scalp joint");
      j = new Uint16Array(n * 4);
      w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        j[4 * i] = head;
        w[4 * i] = 1;
        for (let k = 0; k < 3; k++)
          pos[3 * i + k] = pos[3 * i + k] * scale + shift[k];
      }
    } else {
      index = u(n * 56, count);
      const unit = rig === "Rimor" ? 1.17 : 1;
      if (row.id.endsWith("-Pleated") && row.slot !== "Bottoms") {
        const visible = [];
        for (let k = 0; k < count; k += 3) {
          const i = 3 * index[k];
          const wrist = Math.abs(pos[i]) > 0.36 * unit;
          if (
            row.slot === "AccessoryLeg"
              ? pos[i + 1] < 0.9 * unit
              : row.slot === "AccessoryArm"
                ? wrist
                : !wrist
          )
            visible.push(index[k], index[k + 1], index[k + 2]);
        }
        index = new Uint16Array(visible);
      }
      pos = fitCut(
        pos,
        row,
        unit,
        p.wear.Outerwear === "Outerwear-Initial_010",
      );
      j = u(n * 32, 4 * n);
      w = f(40 * n, 4 * n);
      if (row.id === "Outerwear-Initial_010") {
        j = j.slice();
        w = w.slice();
        const names = doc.skins[node("Body").skin].joints.map(
          (k) => doc.nodes[k].name,
        );
        // This sheet is authored inside-out. Match winding and normals
        // before applying the new outward normals for the MToon outline.
        index = index.slice();
        for (let k = 0; k < index.length; k += 3)
          [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
        normal = normal.map((v) => -v);
        drapePoncho(pos, normal, uv, w, j, names, unit);
      }
      if (
        (row.slot === "Tops" && (n === 739 || n === 5035)) ||
        row.id === "Onepiece-a5920488d270de9b" ||
        row.id === "InnerTop-Initial_010"
      ) {
        // The stock sleeve seam folds through the chest as the arm drops.
        // Relax the sleeve seam and transfer some of the arm rotation
        // back into the torso. Work on copies, including at UV seams.
        const names = doc.skins[node("Body").skin].joints.map(
          (k) => doc.nodes[k].name,
        );
        pos = pos.slice();
        w = w.slice();
        easeSleeve(pos, w, j, names, unit, n === 5035);
      }
    }
    mesh.primitives.push({
      ...(hair && p.build === "PS2" ? { extras: { mazatLock: true } } : {}),
      material,
      indices: accessor(
        index,
        "SCALAR",
        index.BYTES_PER_ELEMENT === 4 ? 5125 : 5123,
      ),
      attributes: {
        POSITION: accessor(pos, "VEC3"),
        NORMAL: accessor(normal, "VEC3"),
        TEXCOORD_0: accessor(uv, "VEC2"),
        JOINTS_0: accessor(j, "VEC4", 5123),
        WEIGHTS_0: accessor(w, "VEC4"),
      },
    });
  }
  const wig = doc.meshes[node("Hair").mesh],
    mat = wig.primitives[0].material;
  if (p.locks?.AllHair || p.locks?.Front || p.locks?.Back)
    setMeshPrimitives(wig, []);
  for (const row of rows)
    if (row.shape) await append(wig, mat, row.shape, true);
  const garments = rows.filter((row) => row.parts);
  const tank = rig === "Rimor" && garments.find((r) => r.id === "InnerTop-003");
  if (tank) {
    tank.ribbed = await get("ribbed-tank.png").catch(() => null);
    // Keep the flat layer under jackets, but cut a loose shell for a standalone top.
    if (tank.ribbed && !p.wear.Tops && !p.wear.Onepiece && !p.wear.Outerwear)
      tank.shell = true;
  }
  const waist = [];
  let suitMaterial, collar;
  if (separates) {
    const body = doc.meshes[node("Body").mesh];
    setMeshPrimitives(
      body,
      body.primitives.filter(
        (q) => !/_CLOTH/.test(doc.materials[q.material].name),
      ),
    );
    const fabric = doc.materials.find((m) => m.name.includes("_CLOTH"));
    for (const row of garments)
      for (const [index, part] of row.parts.entries()) {
        const m = structuredClone(fabric);
        const fabricInfo = surfaces(row)[index];
        // A few pieces sold as skirts have independently meshed legs.
        // Treat the utility skirt's calf boots and thigh straps separately.
        if (skirtPanel(row) && (row.id !== "Bottoms-141" || index === 0)) {
          fabricInfo.skirt = true;
          if (part[rig].n === 1003) fabricInfo.bell = true;
          if (row.id === "Bottoms-008") fabricInfo.longPleats = true;
          if (/pleated/i.test(cutName(row)) || part[rig].n === 723)
            fabricInfo.flared = true;
        }
        if (
          (row.family ?? row.id) === "Bottoms-Preset_F" ||
          row.id === "Bottoms-131"
        )
          fabricInfo.cuffs = true;
        m.name = clothes[row.slot] + " · " + fabricInfo.label + " _CLOTH";
        m.extras = { ...m.extras, mazatFabric: fabricInfo };
        m.doubleSided = true;
        m.alphaMode = "MASK";
        m.alphaCutoff = 0.45;
        m.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, 1];
        m.extensions.VRMC_materials_mtoon.shadeMultiplyTexture.index =
          m.pbrMetallicRoughness.baseColorTexture.index;
        const i = doc.materials.push(m) - 1;
        maps.set(i, await fabricMap(part.map));
        if (
          fabricInfo.key === "InnerTop-Initial_010.0" &&
          !p.textures[fabricInfo.key] &&
          !p.textures[i]
        ) {
          // The opaque seamless suit uses the body atlas. Partition the
          // existing surface at the neck so it has no shell thickness or
          // independent sleeve weights, but retains its own fabric material.
          // A custom print can have cutouts, so keep its skin and shell.
          const skin = body.primitives.find((q) =>
            /_Body_\d+_SKIN/.test(doc.materials[q.material].name),
          );
          const tri = stream(model, skin.indices);
          const pos = stream(model, skin.attributes.POSITION);
          const neck = (rig === "Rimor" ? 1.17 : 1) * 1.3;
          const bare = [],
            covered = [];
          for (let k = 0; k < tri.length; k += 3) {
            const face = tri.subarray(k, k + 3);
            const group = face.every((j) => pos[3 * j + 1] > neck)
              ? bare
              : covered;
            group.push(...face);
          }
          const type = doc.accessors[skin.indices].componentType;
          const indices = (ids) =>
            accessor(new tri.constructor(ids), "SCALAR", type);
          // Level the shared ring on the packed copy. Leave the cached rig
          // intact for the next change of clothes.
          const rim = new Set(bare);
          collar = {
            position: skin.attributes.POSITION,
            vertices: [...new Set(covered.filter((j) => rim.has(j)))],
            height: neck + 0.006,
          };
          skin.indices = indices(bare);
          body.primitives.push({
            ...skin,
            indices: indices(covered),
            material: i,
          });
          suitMaterial = i;
          continue;
        }
        await append(body, i, part[rig], false, row);
        if (["Tops", "Bottoms", "AccessoryWaist"].includes(row.slot))
          waist.push({
            primitive: body.primitives.at(-1),
            outer: row.slot === "Tops",
            belt: row.slot === "AccessoryWaist",
            file:
              part[rig].file +
              (p.wear.Outerwear === "Outerwear-Initial_010" ? "/cape" : ""),
          });
      }
    if (tank?.shell) {
      const skin = body.primitives.find((q) =>
        /_Body_\d+_SKIN/.test(doc.materials[q.material].name),
      );
      const m = structuredClone(fabric);
      m.name = "Ribbed tank _CLOTH";
      m.extras = {
        mazatFabric: {
          key: "InnerTop-003.layer",
          slot: "InnerTop",
          label: "Ribbed tank",
        },
      };
      m.alphaMode = "MASK";
      m.alphaCutoff = 0.45;
      m.doubleSided = true;
      m.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, 1];
      m.extensions.VRMC_materials_mtoon.shadeMultiplyTexture.index =
        m.pbrMetallicRoughness.baseColorTexture.index;
      const material = doc.materials.push(m) - 1;
      maps.set(material, tank.ribbed);
      const source = stream(model, skin.attributes.POSITION),
        tri = stream(model, skin.indices),
        ids = [],
        vertices = new Map();
      for (let i = 0; i < tri.length; i += 3) {
        const t = tri.subarray(i, i + 3);
        if (
          !t.some(
            (j) =>
              Math.abs(source[3 * j]) < 0.21 &&
              source[3 * j + 1] > 0.94 &&
              source[3 * j + 1] < 1.56,
          )
        )
          continue;
        for (const j of t) {
          if (!vertices.has(j)) vertices.set(j, vertices.size);
          ids.push(vertices.get(j));
        }
      }
      const attributes = {};
      for (const [name, id] of Object.entries(skin.attributes)) {
        const src = stream(model, id),
          a = doc.accessors[id],
          step = src.length / a.count;
        const out = new src.constructor(vertices.size * step);
        for (const [i, j] of vertices)
          out.set(src.subarray(step * i, step * i + step), step * j);
        if (name === "POSITION") {
          // Offset duplicate UV seam vertices identically, including the underarm.
          for (const [i, j] of vertices) {
            const ease =
              0.003 +
              0.012 *
                Math.max(0, Math.min(1, (1.3 - source[3 * i + 1]) / 0.26));
            const x = out[3 * j],
              y = out[3 * j + 1],
              z = out[3 * j + 2];
            const d = Math.max(0.07, Math.hypot(x, z));
            out[3 * j + 1] +=
              0.004 * Math.max(0, Math.min(1, (y - 1.4) / 0.06));
            out[3 * j] += (x * ease) / d;
            out[3 * j + 2] += (z * ease) / d;
            if (z > 0.04 && y > 1.05 && y < 1.39)
              out[3 * j + 2] += 0.012 * Math.exp(-(((y - 1.245) / 0.091) ** 2));
          }
        }
        if (name === "NORMAL") {
          const pos = stream(model, skin.attributes.POSITION);
          for (const [i, j] of vertices) {
            let y = pos[3 * i + 1];
            if (y > 1.06 && y < 1.39 && out[3 * j + 2] > 0.2) {
              out[3 * j + 1] *= 0.18;
              out[3 * j + 2] = Math.sqrt(
                Math.max(0, 1 - out[3 * j] ** 2 - out[3 * j + 1] ** 2),
              );
            }
          }
        }
        attributes[name] = accessor(out, a.type, a.componentType);
      }
      body.primitives.push({
        material,
        attributes,
        indices: accessor(new Uint16Array(ids), "SCALAR", 5123),
      });
      waist.push({
        primitive: body.primitives.at(-1),
        outer: true,
        file: "male-ribbed-tank",
      });
    }
  }
  if (adorn)
    accessories({
      doc,
      wig: wig.primitives,
      accessor,
      textures: maps,
      p,
      rig,
      color,
    });
  // Ears and facial hair are also attached to Hair. Never serialize an
  // empty glTF mesh, or remove the node if it still carries an accessory.
  if (shaved && !wig.primitives.length) {
    const hair = node("Hair");
    const removed = hair.mesh;
    delete hair.mesh;
    delete hair.skin;
    doc.meshes.splice(removed, 1);
    for (const n of doc.nodes) if (n.mesh > removed) n.mesh--;
  }
  const cap = !shaved && color && catalog.find(
    (r) => r.id === (p.locks?.Base || defaultScalp) && r.cap,
  );
  return {
    packed: packAvatar(doc, chunks, size),
    maps,
    cap: cap && (await get(cap.cap)),
    garments,
    suitMaterial,
    collar,
    separates,
    waist,
  };
}
function pixels(png) {
  const im = decode(png);
  const data = im.palette ? convertIndexedToRgb(im) : im.data;
  return { ...im, data, channels: data.length / (im.width * im.height) };
}
export async function dress(
  png,
  rows,
  load,
  fabricMap,
  layerMap = (_, png) => png,
  customHarness = false,
  detail = false,
  toenails,
  suit = false,
) {
  const src = pixels(png),
    { width, height } = src,
    data = new Uint8Array(width * height * 4);
  const apply = (a, mask = false) => {
    const c = a.channels;
    for (let y = 0, i = 0; y < height; y++) {
      const row = Math.floor((y * a.height) / height) * a.width;
      for (let x = 0; x < width; x++, i += 4) {
        const j = (row + Math.floor((x * a.width) / width)) * c;
        if (mask) {
          if (a.data[j] < 128) data[i + 3] = 0;
          continue;
        }
        const alpha = c === 4 ? a.data[j + 3] / 255 : 1;
        for (let k = 0; k < 3; k++)
          data[i + k] =
            data[i + k] * (1 - alpha) + a.data[j + (c < 3 ? 0 : k)] * alpha;
        data[i + 3] = 255;
      }
    }
  };
  apply(src);
  if (suit) return masked();
  polish(data, width, height, toenails);
  // Both fitted rigs share the same chest UV islands. Shade the skin before
  // underwear and coverage masks so fabric always covers this optional layer.
  if (detail)
    for (const u of [0.45, 0.55]) {
      for (let y = Math.floor(0.252 * height); y < 0.272 * height; y++)
        for (
          let x = Math.floor((u - 0.01) * width);
          x < (u + 0.01) * width;
          x++
        ) {
          const r = Math.hypot(
            (x + 0.5) / width - u,
            (y + 0.5) / height - 0.262,
          );
          const coverage = Math.min(1, Math.max(0, (0.0075 - r) * width + 0.5));
          const amount = coverage * (r < 0.0025 ? 1 : 0.63);
          const i = (y * width + x) * 4;
          for (let k = 0; k < 3; k++)
            data[i + k] = Math.round(
              data[i + k] * (1 - amount * [0.16, 0.38, 0.31][k]),
            );
        }
    }
  for (const row of rows)
    for (const file of row.shell ? [] : row.layers)
      apply(
        pixels(
          layerMap(row.id + ".layer", row.ribbed ?? (await fabricMap(file))),
        ),
      );
  if (rows.some((row) => row.lined)) {
    // The corset and belt panels are open at the front and back. Use the
    // library bustier and fitted shorts as an integral lining on both rigs.
    apply(pixels(await fabricMap("5217c25a1672cfe3.png")));
    for (let y = Math.floor(0.44 * height); y < 0.632 * height; y++) {
      for (let x = 0; x < width; x++) {
        const u = Math.abs(x / width - 0.5),
          v = y / height;
        const inside =
          u > 0.26 ? v >= 0.51 && v < 0.575 : v < 0.57 || u < 0.011;
        if (!inside) continue;
        const i = (y * width + x) * 4;
        data[i] = 40;
        data[i + 1] = 33;
        data[i + 2] = 36;
      }
    }
  }
  return masked();

  // The suit shares skin UVs and coverage, but has its own opaque base.
  async function masked() {
    for (const file of new Set(rows.flatMap((row) => row.mask)))
      apply(pixels(await load("pieces/" + file)), true);
    // The three harness variants ship with a completely white body mask.
    // Their leggings share the body UVs. Hide only the covered pelvis and leg
    // islands, leaving an inset at the waistband and ankle hems for movement.
    const denim = rows.some((row) => row.id === "Onepiece-a5920488d270de9b");
    if (
      (denim || rows.some((row) => /^Bottoms-14[023]$/.test(row.id))) &&
      !customHarness
    ) {
      for (
        let y = Math.ceil(0.424 * height);
        y < (denim ? 0.87 : 0.973) * height;
        y++
      ) {
        for (let x = 0; x < width; x++) {
          const leg = x < 0.24 * width || x >= 0.76 * width;
          // The narrow gusset sits between two foot islands.
          const pelvis =
            y < 0.569 * height ||
            (Math.abs(x / width - 0.5) < 0.011 && y < 0.632 * height);
          if (leg ? y >= 0.511 * height : pelvis)
            data[(y * width + x) * 4 + 3] = 0;
        }
      }
    }
    return encode({ width, height, data, channels: 4 }, { zlib: { level: 1 } });
  }
}

// The stock poncho has a discontinuity from thumb to thigh across a
// single face. Bind its continuous UV rings to chest, hips and upper arms.
function drapePoncho(pos, normal, uv, weights, joints, names, unit) {
  const hips = names.indexOf("J_Bip_C_Hips"),
    chest = names.indexOf("J_Bip_C_UpperChest"),
    left = names.indexOf("J_Bip_L_UpperArm"),
    right = names.indexOf("J_Bip_R_UpperArm");
  if (Math.min(hips, chest, left, right) < 0) return;
  const ramp = (t) => {
    const f = Math.min(1, Math.max(0, t));
    return f * f * (3 - 2 * f);
  };
  for (let i = 0; i < pos.length / 3; i++) {
    const u = uv[2 * i],
      v = uv[2 * i + 1];
    if (v < 0.39) continue;
    const side = u > 0.5 ? 1 : -1;
    const a = Math.min(1, Math.abs(u - 0.5) / 0.482) * Math.PI;
    const amount = ramp((v - 0.39) / 0.24);
    const drop = (v - 0.47) / 0.5;
    const arm = ramp((Math.sin(a) - 0.39) / 0.61);
    const hip = (1 - arm) * ramp((v - 0.61) / 0.36);
    joints.set([chest, hips, side > 0 ? left : right, 0], 4 * i);
    weights.set([1 - arm - hip, hip, arm, 0], 4 * i);
    // Invert the blended shoulder rotation so each ring falls on a
    // smooth ellipse in the relaxed pose, with clearance over the cuffs.
    const angle = unit > 1 ? 1.16 : 1.32;
    const c = 1 - arm * (1 - Math.cos(angle)),
      s = arm * Math.sin(angle);
    const x = (0.213 + 0.115 * drop) * Math.sin(a) - 0.11;
    const y = 1.224 - 0.395 * drop - 1.232;
    const r = c * c + s * s;
    const point = [
      side * (0.11 + (c * x - s * y) / r),
      1.232 + (s * x + c * y) / r,
      (0.161 + 0.054 * drop) * Math.cos(a) + 0.006,
    ];
    // Use the inverse-transpose normal of the same drape. The original
    // sleeve normals point across the new folds and leave dark triangles.
    const nx = Math.sin(a) * 0.69,
      ny = 0.16;
    const n = [side * (c * nx - s * ny), s * nx + c * ny, Math.cos(a)];
    for (let k = 0; k < 3; k++) {
      const j = 3 * i + k;
      pos[j] += amount * (point[k] * unit - pos[j]);
      normal[j] += amount * (n[k] - normal[j]);
    }
    const j = 3 * i;
    const length = Math.hypot(normal[j], normal[j + 1], normal[j + 2]);
    if (length) for (let k = j; k < j + 3; k++) normal[k] /= length;
  }
}

function easeSleeve(pos, weights, joints, names, unit, fitted) {
  for (let i = 0; i < pos.length / 3; i++) {
    const x = Math.abs(pos[3 * i]) / unit,
      y = pos[3 * i + 1] / unit,
      z = pos[3 * i + 2] / unit;
    if (x < 0.065 || x > 0.275 || y < 1.01 || y > 1.31 || z < 0) continue;
    const ease = Math.exp(
      -(((x - (fitted ? 0.131 : 0.166)) / 0.052) ** 2) -
        ((y - (fitted ? 1.165 : 1.158)) / 0.061) ** 2 -
        ((z - 0.05) / 0.065) ** 2,
    );
    const start = i * 4;
    let chest = -1,
      arm = -1;
    for (let k = start; k < start + 4; k++) {
      const name = names[joints[k]];
      if (name.endsWith("_UpperChest")) chest = k;
      if (name.endsWith("_UpperArm")) arm = k;
    }
    if (chest < 0 || arm < 0) continue;
    const transfer = weights[arm] * ease * (fitted ? 0.87 : 0.8);
    weights[arm] -= transfer;
    weights[chest] += transfer;
    if (!fitted) pos[3 * i] -= Math.sign(pos[3 * i]) * 0.014 * unit * ease;
  }
}

function skirtPanel(row) {
  return (
    row.slot === "Bottoms" &&
    /skirt/i.test(cutName(row)) &&
    row.id !== "Bottoms-131"
  );
}
// Fit in the common T-pose, before measuring the shirt's clearance. Source
// arrays point into the reusable library cache. Only change private copies.
function fitCut(source, row, unit, underCape) {
  const sleeve = underCape && (row.slot === "Tops" || row.slot === "Onepiece");
  const skirt = skirtPanel(row);
  const shorts =
    row.slot === "Bottoms" &&
    (/short|cutoff/i.test(cutName(row)) || row.id === "Bottoms-131");
  const belt = row.slot === "AccessoryWaist",
    poncho = row.id === "Outerwear-Initial_010";
  if (!skirt && !shorts && !poncho && !belt && !sleeve) return source;
  const pos = source.slice();
  const fall = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
  for (let i = 0; i < pos.length; i += 3) {
    let [x, y, z] = [pos[i] / unit, pos[i + 1] / unit, pos[i + 2] / unit];
    if (sleeve) {
      const arm =
        Math.min(1, Math.max(0, (Math.abs(x) - 0.114) / 0.075)) *
        Math.min(1, Math.max(0, (0.508 - Math.abs(x)) / 0.09)) *
        fall(y, 1.226, 0.177);
      z -= (z + 0.022) * arm * 0.46;
      y -= (y - 1.22) * arm * 0.46;
      x *= 1 - 0.047 * arm;
    } else if (poncho) {
      const torso = fall(y, 1.1, 0.226);
      z *= 1 + 0.135 * torso;
      y +=
        0.012 * fall(y, 1.256, 0.08) +
        0.012 * fall(y, 1.266, 0.055) * fall(Math.abs(x), 0.237, 0.121);
      x *= 1 + 0.034 * torso;
    } else if (belt) {
      x *= 1.075;
      z *= 1.18;
      y += 0.037;
    } else {
      const volume = fall(y, 0.804, 0.103);
      const front = Math.tanh(z / 0.045);
      if (row.id === "Bottoms-141" && y < 0.53) continue;
      if (skirt) {
        z +=
          front *
          (volume * (0.013 + 0.018 * fall(x, 0, 0.077)) +
            0.014 * fall(y, 0.63, 0.12));
        x *= 1 + 0.044 * volume;
      } else {
        const center = Math.sign(x) * 0.08;
        x +=
          (x - center) *
          (0.077 * volume +
            (row.id === "Bottoms-131" ? 0.13 * fall(y, 0.62, 0.1) : 0)) *
          Math.min(1, Math.abs(x) / 0.028);
        z +=
          front *
          (volume * 0.012 +
            (row.id === "Bottoms-131" ? 0.014 * fall(y, 0.62, 0.13) : 0));
      }
    }
    pos[i] = x * unit;
    pos[i + 1] = y * unit;
    pos[i + 2] = z * unit;
  }
  return pos;
}
