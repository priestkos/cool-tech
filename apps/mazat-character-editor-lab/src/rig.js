import { packAvatar, readAvatar } from "./avatar.js";

// A face or hairstyle only needs its own streams and the attachment frame.
// Do not fall back to a source VRM if a compiled library is incomplete.
export async function loadRig(lib, load, id, role) {
  if (!lib.rigs) return readAvatar(await load("models/" + id + ".vrm"));
  const file = lib.rigs[id];
  if (!file) throw Error("Missing prepared rig: " + id);
  return unpack(await descriptor(file, load), load, id, role);
}

async function descriptor(file, load) {
  return JSON.parse(new TextDecoder().decode(await load(file)));
}

async function unpack({ doc, scalp, parts }, load, id, role) {
  const selected = role ? parts.filter((part) => part.roles.includes(role)) : parts;
  if (!selected.length) throw Error("Missing rig component: " + id);
  const blocks = await Promise.all(selected.map((part) => load(part.file)));
  const binary = new Uint8Array(selected.reduce((n, part) => n + part.size, 0));
  let offset = 0;
  for (const [i, part] of selected.entries()) {
    if (blocks[i].byteLength !== part.size) throw Error("Invalid rig component: " + id);
    binary.set(blocks[i], offset);
    for (const view of part.views) doc.bufferViews[view].byteOffset += offset;
    offset += part.size;
  }
  doc.buffers = [{ byteLength: offset }];
  doc.extensions.VRMC_vrm.meta = { name: id };
  return { doc, binary, scalp };
}

export async function rigBytes(lib, load, id) {
  const { doc, binary } = await loadRig(lib, load, id);
  return packAvatar(doc, [binary], binary.length);
}

// A template or starter loads its own fitted geometry and face maps.
// Custom outfit or donor overrides can still use the modular rig library.
export async function preparedBase(lib, load, p, rig) {
  const entry = lib.bases?.[p.rigPreset];
  if (!entry || entry.rig !== rig || entry.base !== p.base || entry.style !== p.style)
    return null;
  const data = await descriptor(entry.file, load);
  const [{ doc, binary }, maps] = await Promise.all([
    unpack(data, load, p.rigPreset),
    data.faceMaps && load(data.faceMaps.file),
  ]);
  return {
    bytes: packAvatar(doc, [binary], binary.length),
    faceMaps: data.faceMaps?.ranges.map(([a, b]) => maps.subarray(a, b)),
  };
}
