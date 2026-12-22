import { MeshoptSimplifier as simplify } from "meshoptimizer/simplifier";
import { convertIndexedToRgb, decode, encode } from "fast-png";
import { readAvatar, packAvatar } from "./avatar.js";
import { stream, syncBounds } from "./fit.js";
import {
  deleteAccessorBounds,
  deleteAccessorBufferView,
  deleteAccessorByteOffset,
  deleteMaterialNormalTexture,
  isAccessorIndex,
  remapAttributeFields,
  replaceMobileDoc,
  setAccessorProp,
  setMaterialMazatIndex,
} from "./safe-keys.js";

// Preserve snug layers that can reveal skin after independent reduction.
function matIsFitted(material) {
  return /^(Tops-028|InnerTop-003|Bottoms-14[023])\./.test(
    material.extras?.mazatFabric?.key ?? "",
  );
}
// Every primitive sharing a vertex stream needs the same compact remap,
// including all facial shape keys on the reduced PS2 mesh.
async function reduce(model, retro) {
  await simplify.ready;
  const { doc } = model;
  for (const n of doc.nodes.filter(
    (n) => n.mesh !== undefined && (retro || n.name !== "Face"),
  )) {
    const groups = new Map();
    for (const p of doc.meshes[n.mesh].primitives) {
      const id = p.attributes.POSITION;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(p);
    }
    for (const [id, group] of groups) {
      const pos = stream(model, id);
      const uv = stream(model, group[0].attributes.TEXCOORD_0);
      const remap = new Int32Array(pos.length / 3).fill(-1);
      let count = 0;
      for (const p of group) {
        const idx = stream(model, p.indices),
          a = doc.accessors[p.indices];
        const hair = n.name === "Hair",
          cloth = doc.materials[p.material].name.includes("_CLOTH");
        let used = idx;
        const face = n.name === "Face";
        const fitted = matIsFitted(doc.materials[p.material]);
        if (
          idx.length > (retro ? 500 : 1200) &&
          simplify.supported &&
          !(retro && (fitted || p.extras?.mazatLock))
        ) {
          const ratio = retro
            ? face
              ? 0.31
              : hair
                ? 0.28
                : cloth
                  ? 0.4
                  : 0.22
            : hair
              ? 0.43
              : cloth
                ? 0.59
                : 0.52;
          [used] = simplify.simplifyWithAttributes(
            new Uint32Array(idx),
            pos,
            3,
            uv,
            2,
            retro ? [0.009, 0.009] : [0.08, 0.08],
            null,
            3 * Math.floor((idx.length * ratio) / 3),
            retro
              ? face
                ? 0.001
                : hair
                  ? 0.0024
                  : cloth
                    ? 0.0015
                    : 0.0016
              : hair
                // A 4 mm collapse can flip the inner cards through the cap,
                // exposing black outline wedges on tied-up Chibi styles.
                ? 0.001
                : cloth
                  ? 0.0018
                  : 0.0024,
            retro
              ? ["LockBorder", "ErrorAbsolute"]
              : ["LockBorder", "ErrorAbsolute", "PreserveFolds"],
          );
        }
        for (let i = 0; i < used.length; i++) {
          const from = used[i];
          if (remap[from] < 0) remap[from] = count++;
          idx[i] = remap[from];
        }
        setAccessorProp(a, "count", used.length);
        deleteAccessorBounds(a);
      }
      for (const i of new Set(
        group.flatMap((p) => [
          ...Object.values(p.attributes),
          ...(p.targets ?? []).flatMap((t) => Object.values(t)),
        ]),
      )) {
        const a = doc.accessors[i],
          src = stream(model, i),
          width = src.length / remap.length;
        const dst = new src.constructor(width * count);
        for (let j = 0; j < remap.length; j++)
          if (remap[j] >= 0)
            for (let k = 0; k < width; k++)
              dst[remap[j] * width + k] = src[j * width + k];
        src.set(dst);
        a.count = count;
        if (i === id || (retro && a.type === "VEC3" && a.min))
          syncBounds(a, dst);
        else {
          delete a.min;
          delete a.max;
        }
      }
    }
  }
}

// Transplanted locks can map several source joints to the same head bone.
// Merge those influences, then keep only the joint palette used per skin.
// Humanoid and spring nodes stay in the hierarchy for runtime animation.
function compactSkins(model) {
  const { doc, binary } = model;
  for (const [index, skin] of doc.skins.entries()) {
    const palette = new Map(),
      seen = new Set();
    for (const n of doc.nodes.filter((n) => n.skin === index)) {
      for (const { attributes: a } of doc.meshes[n.mesh].primitives) {
        if (seen.has(a.JOINTS_0)) continue;
        seen.add(a.JOINTS_0);
        const ids = stream(model, a.JOINTS_0),
          w = stream(model, a.WEIGHTS_0);
        for (let i = 0; i < ids.length; i += 4) {
          let count = 0,
            total = 0;
          for (let j = i; j < i + 4; j++) {
            if (w[j] <= 0) continue;
            const id = ids[j];
            if (!palette.has(id)) palette.set(id, palette.size);
            const slot = palette.get(id);
            let k = i;
            while (k < i + count && ids[k] !== slot) k++;
            const weight = w[j];
            total += weight;
            if (k === i + count) {
              ids[k] = slot;
              w[k] = weight;
              count++;
            } else w[k] += weight;
          }
          if (!count) throw Error("Vertex is missing a skin weight");
          for (let k = i; k < i + count; k++) w[k] /= total;
          for (let k = i + count; k < i + 4; k++) {
            ids[k] = 0;
            w[k] = 0;
          }
        }
      }
    }
    if (!palette.size) continue;
    const a = doc.accessors[skin.inverseBindMatrices],
      v = doc.bufferViews[a.bufferView];
    const data = new Float32Array(
      binary.buffer,
      binary.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0),
      a.count * 16,
    );
    const source = data.slice();
    for (const [from, to] of palette)
      data.set(source.subarray(from * 16, from * 16 + 16), to * 16);
    skin.joints = Array.from(palette.keys(), (i) => skin.joints[i]);
    setAccessorProp(a, "count", palette.size);
    if (palette.size <= 256)
      for (const i of seen) {
        const ids = stream(model, i);
        new Uint8Array(ids.buffer, ids.byteOffset, ids.length).set(ids);
        if (!isAccessorIndex(doc, i)) continue;
        setAccessorProp(doc.accessors[i], "componentType", 5121);
      }
  }
}

// Box-filter in premultiplied alpha so transparent fabric cutouts and
// hair cards keep their edge colors. Keep the facial linework at 1024.
export function downsample(bytes, limit) {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (Math.max(header.getUint32(16), header.getUint32(20)) <= limit)
    return bytes;
  const png = decode(bytes);
  if (png.depth !== 8) return bytes;
  const { width: w, height: h } = png,
    src = png.palette ? convertIndexedToRgb(png) : png.data;
  const c = src.length / (w * h),
    alpha = c === 4 || c === 2;
  const step = Math.ceil(Math.max(w, h) / limit);
  const width = Math.ceil(w / step),
    height = Math.ceil(h / step);
  const data = new Uint8Array(width * height * c);
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      let a = 0,
        r = 0,
        g = 0,
        b = 0;
      const endY = Math.min(y + step, h),
        endX = Math.min(x + step, w);
      for (let j = y; j < endY; j++)
        for (let i = x; i < endX; i++) {
          const k = (j * w + i) * c,
            t = alpha ? src[k + c - 1] : 255;
          a += t;
          r += src[k] * t;
          if (c >= 3) {
            g += src[k + 1] * t;
            b += src[k + 2] * t;
          }
        }
      const k = ((y / step) * width + x / step) * c;
      if (a) {
        data[k] = Math.round(r / a);
        if (c >= 3) {
          data[k + 1] = Math.round(g / a);
          data[k + 2] = Math.round(b / a);
        }
        if (alpha) data[k + c - 1] = Math.round(a / ((endY - y) * (endX - x)));
      }
    }
  return encode({ data, width, height, channels: c }, { zlib: { level: 2 } });
}

// Rebuild only the graph used by the fitted character. The assembly
// buffer still contains the donor outfit, source images and old hair.
export async function mobileAvatar(bytes) {
  const model = readAvatar(bytes),
    { doc, binary } = model;
  await reduce(model, doc.asset.extras?.mazatBuild === "PS2");
  compactSkins(model);
  const views = [],
    chunks = [];
  let length = 0;
  const add = (data) => {
    const byteOffset = Math.ceil(length / 4) * 4;
    chunks.push(
      new Uint8Array(byteOffset - length),
      new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    );
    length = byteOffset + data.byteLength;
    return (
      views.push({ buffer: 0, byteOffset, byteLength: data.byteLength }) - 1
    );
  };
  const accessors = [],
    materials = [],
    textures = [],
    images = [];
  const seen = new Map();
  function keep(array, old, index) {
    const obj = old[index];
    if (!seen.has(obj)) seen.set(obj, array.push(obj) - 1);
    return seen.get(obj);
  }
  const morphs = new Set();
  const zeroViews = new Map();
  function accessor(i) {
    return keep(accessors, doc.accessors, i);
  }
  function remap(fields) {
    remapAttributeFields(fields, accessor);
  }
  for (const mesh of doc.meshes)
    for (const p of mesh.primitives) {
      const old = p.material;
      p.material = keep(materials, doc.materials, old);
      const m = materials[p.material];
      if (old !== p.material) setMaterialMazatIndex(m, old);
      remap(p.attributes);
      p.indices = accessor(p.indices);
      for (const target of p.targets ?? []) {
        remap(target);
        for (const i of Object.values(target)) morphs.add(i);
      }
    }
  for (const s of doc.skins)
    s.inverseBindMatrices = accessor(s.inverseBindMatrices);
  const vrm = doc.extensions.VRMC_vrm;
  if (vrm.meta.thumbnailImage != null)
    vrm.meta.thumbnailImage = keep(images, doc.images, vrm.meta.thumbnailImage);
  for (const group of Object.values(vrm.expressions ?? {}))
    for (const expr of Object.values(group))
      for (const bind of [
        ...(expr.materialColorBinds ?? []),
        ...(expr.textureTransformBinds ?? []),
      ])
        bind.material = keep(materials, doc.materials, bind.material);
  const large = new Set();
  for (const m of materials) {
    // Keep the authored toon vertex normals. Skip tangent-space detail and
    // the extra texture sample on the small-screen build.
    deleteMaterialNormalTexture(m);
    for (const field of [
      m,
      m.pbrMetallicRoughness,
      m.extensions?.VRMC_materials_mtoon,
    ]) {
      for (const [k, t] of Object.entries(field ?? {}))
        if (k.endsWith("Texture") && t?.index != null) {
          if (/_Face_\d+_SKIN/.test(m.name) && k === "baseColorTexture")
            large.add(doc.textures[t.index].source);
          t.index = keep(textures, doc.textures, t.index);
        }
    }
  }
  const faceMaps = new Set();
  for (const t of textures) {
    if (large.has(t.source)) faceMaps.add(doc.images[t.source]);
    t.source = keep(images, doc.images, t.source);
  }
  for (const image of images) {
    const v = doc.bufferViews[image.bufferView],
      offset = v.byteOffset || 0;
    const data = binary.subarray(offset, offset + v.byteLength);
    setAccessorProp(
      image,
      "bufferView",
      add(
        image.mimeType === "image/png"
          ? downsample(data, faceMaps.has(image) ? 1024 : 512)
          : data,
      ),
    );
  }
  const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  for (const [i, a] of accessors.entries()) {
    const v = doc.bufferViews[a.bufferView],
      offset = (v.byteOffset || 0) + (a.byteOffset || 0);
    const size =
      a.count *
      widths[a.type] *
      (a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : 4);
    const data = binary.subarray(offset, offset + size);
    deleteAccessorByteOffset(a);
    if (morphs.has(i)) {
      // Standard glTF sparse targets retain all expressions and omit zeros.
      const d = new Float32Array(data.buffer, data.byteOffset, a.count * 3);
      const ids = new Uint16Array(a.count),
        values = new Float32Array(d.length);
      let count = 0;
      for (let j = 0; j < a.count; j++) {
        const k = 3 * j;
        if (!d[k] && !d[k + 1] && !d[k + 2]) continue;
        ids[count] = j;
        values.set(d.subarray(k, k + 3), count++ * 3);
      }
      if (count * 14 < size && a.count < 65536) {
        // Assimp (VRM4U) rejects an implicit all-zero target without storage.
        // Share one buffer per size across the empty expression deltas.
        if (!count) {
          if (!zeroViews.has(size))
            zeroViews.set(size, add(new Uint8Array(size)));
          setAccessorProp(a, "bufferView", zeroViews.get(size));
          continue;
        }
        deleteAccessorBufferView(a);
        setAccessorProp(a, "sparse", {
          count,
          indices: {
            bufferView: add(ids.subarray(0, count)),
            componentType: 5123,
          },
          values: { bufferView: add(values.subarray(0, count * 3)) },
        });
        continue;
      }
    }
    setAccessorProp(a, "bufferView", add(data));
  }
  replaceMobileDoc(doc, {
    materials,
    textures,
    images,
    accessors,
    bufferViews: views,
  });
  return packAvatar(doc, chunks, length);
}
