const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
const aligned = (length) => Math.ceil(length / 4) * 4;

export function readAvatar(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (
    bytes.length < 28 ||
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== bytes.length ||
    view.getUint32(16, true) !== JSON_CHUNK
  )
    throw Error("Expected a binary VRM file");
  const end = 20 + view.getUint32(12, true);
  if (
    end + 8 > bytes.length ||
    view.getUint32(end + 4, true) !== BIN_CHUNK ||
    end + 8 + view.getUint32(end, true) !== bytes.length
  )
    throw Error("Invalid VRM binary chunk");
  const doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20, end)));
  if (!doc.extensions?.VRMC_vrm)
    throw Error("Export a VRM 1.0 base from Studio");
  if (doc.buffers.length !== 1 || doc.buffers[0].uri)
    throw Error("Expected one embedded buffer");
  return {
    doc,
    binary: bytes.subarray(end + 8, end + 8 + doc.buffers[0].byteLength),
  };
}

export function materialRole(name = "") {
  if (/_Face_\d+_SKIN/i.test(name)) return "face";
  if (/_Body_\d+_SKIN/i.test(name)) return "body";
  if (/_Hair_\d+_HAIR/i.test(name)) return "hair";
  return null;
}

// Copy texture bindings per material so shared atlases and separate shade maps survive edits.
export function replaceTextures(bytes, replacements) {
  const { doc, binary } = readAvatar(bytes);
  const chunks = [binary];
  let length = binary.length;
  const images = new Map();
  for (const [index, png] of replacements) {
    if (
      png.length < 24 ||
      ![137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => png[i] === v)
    )
      throw Error("Replacement must be a PNG");
    const material = doc.materials[index];
    const binding = material?.pbrMetallicRoughness?.baseColorTexture;
    if (!binding)
      throw Error("Material lacks a base-color UV binding: " + index);
    const old = binding.index;
    let source = images.get(png);
    if (source === undefined) {
      const offset = aligned(length);
      chunks.push(new Uint8Array(offset - length), png);
      length = offset + png.length;
      const bufferView =
        doc.bufferViews.push({
          buffer: 0,
          byteOffset: offset,
          byteLength: png.length,
        }) - 1;
      source = doc.images.push({ mimeType: "image/png", bufferView }) - 1;
      images.set(png, source);
    }
    const texture = doc.textures[old];
    if (texture.extensions && Object.keys(texture.extensions).length)
      throw Error("Unsupported extended texture source");
    binding.index = doc.textures.push({ ...texture, source }) - 1;
    const shade =
      material.extensions?.VRMC_materials_mtoon?.shadeMultiplyTexture;
    if (shade?.index === old) shade.index = binding.index;
  }
  return packAvatar(doc, chunks, length);
}

// VRM 1.0 requires a name, a nonempty author entry and this license URL.
// A single space leaves the display blank. Omitted permissions use VRM defaults.
export function minimalMeta(meta) {
  const result = {
    name: meta.name,
    authors: [" "],
    licenseUrl: "https://vrm.dev/licenses/1.0/",
  };
  if (meta.thumbnailImage != null) result.thumbnailImage = meta.thumbnailImage;
  return result;
}

// glTF credits can exist independently of VRMC_vrm.meta. Keep technical
// metadata such as the generator and Mazat build flags on the copy.
function withoutCredits(record) {
  if (!record || typeof record !== "object" || Array.isArray(record))
    return record;
  const keys = Object.keys(record).filter((key) =>
    /^(authors?|copyright(Information)?|creator|artist|credits?)$/i.test(key),
  );
  if (!keys.length) return record;
  const copy = { ...record };
  for (const key of keys) delete copy[key];
  return copy;
}

function cleanAsset(asset) {
  const clean = withoutCredits(asset);
  const extras = withoutCredits(asset?.extras);
  return extras === asset?.extras ? clean : { ...clean, extras };
}

// Projects with an imported rig store an entire VRM separately from the export.
// Keep that source unmodified apart from its metadata, even after multiple edits.
export function projectSource(bytes) {
  const { doc, binary } = readAvatar(bytes);
  const meta = doc.extensions.VRMC_vrm.meta;
  if (
    cleanAsset(doc.asset) === doc.asset &&
    withoutCredits(doc.extras) === doc.extras &&
    JSON.stringify(meta) === JSON.stringify(minimalMeta(meta))
  )
    return bytes;
  return packAvatar(doc, [binary], binary.length);
}

export function packAvatar(doc, chunks, length, portrait) {
  const vrm = doc.extensions.VRMC_vrm;
  const meta = minimalMeta(vrm.meta);
  if (portrait) {
    const offset = aligned(length);
    const bufferViews = [...(doc.bufferViews ?? [])];
    const images = [...(doc.images ?? [])];
    const bufferView =
      bufferViews.push({
        buffer: 0,
        byteOffset: offset,
        byteLength: portrait.length,
      }) - 1;
    const image = { name: "Thumbnail", mimeType: "image/png", bufferView };
    // Imported images may also be used by a material.
    if (
      images[meta.thumbnailImage] &&
      !doc.textures?.some((t) => t.source === meta.thumbnailImage)
    )
      images[meta.thumbnailImage] = image;
    else meta.thumbnailImage = images.push(image) - 1;
    doc = { ...doc, bufferViews, images };
    chunks = [...chunks, new Uint8Array(offset - length), portrait];
    length = offset + portrait.length;
  }
  const output = {
    ...doc,
    asset: cleanAsset(doc.asset),
    extras: withoutCredits(doc.extras),
    buffers: [{ ...doc.buffers[0], byteLength: length }],
    extensions: {
      ...doc.extensions,
      VRMC_vrm: { ...vrm, meta },
    },
  };
  const json = new TextEncoder().encode(JSON.stringify(output));
  const end = 20 + aligned(json.length);
  const result = new Uint8Array(end + 8 + aligned(length));
  const out = new DataView(result.buffer);
  for (const [offset, value] of [
    [0, 0x46546c67],
    [4, 2],
    [8, result.length],
    [12, end - 20],
    [16, JSON_CHUNK],
    [end, aligned(length)],
    [end + 4, BIN_CHUNK],
  ])
    out.setUint32(offset, value, true);
  result.fill(32, 20, end);
  result.set(json, 20);
  let cursor = end + 8;
  for (const chunk of chunks) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }
  return result;
}

export function wardrobeBindings(doc, maps) {
  const bindings = new Map();
  const found = new Set();
  doc.materials.forEach(({ name }, i) => {
    const role = materialRole(name);
    if (maps[role]) {
      bindings.set(i, maps[role]);
      found.add(role);
    }
  });
  for (const role of Object.keys(maps)) {
    if (!found.has(role))
      throw Error(
        "No separate " +
          role +
          " material. Export with material reduction off.",
      );
  }
  return bindings;
}
