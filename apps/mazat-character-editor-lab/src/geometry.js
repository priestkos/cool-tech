import { readAvatar, packAvatar } from "./avatar.js";

// Studio often shares a single position stream among skin, shoes and clothing.
// Give each edited primitive its own stream while retaining indices, weights and morph deltas.
export function offsetSurface(bytes, material, distance) {
  if (!Number.isFinite(distance))
    throw Error("Expected a finite offset in mesh units");
  const { doc, binary } = readAvatar(bytes);
  const chunks = [binary];
  let length = binary.length,
    count = 0;
  const data = new DataView(
    binary.buffer,
    binary.byteOffset,
    binary.byteLength,
  );
  function vectorStream(index) {
    const accessor = doc.accessors[index];
    if (
      accessor?.componentType !== 5126 ||
      accessor.type !== "VEC3" ||
      accessor.sparse
    )
      throw Error(
        "Geometry edit requires dense float position and normal attributes",
      );
    const view = doc.bufferViews[accessor.bufferView];
    if (view.buffer !== 0 || view.extensions)
      throw Error("Unsupported vertex buffer");
    const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
    const stride = view.byteStride || 12;
    return {
      count: accessor.count,
      read: (i, axis) => data.getFloat32(start + i * stride + axis * 4, true),
    };
  }
  for (const mesh of doc.meshes)
    for (const prim of mesh.primitives) {
      if (prim.material !== material) continue;
      if (prim.extensions)
        throw Error("Extended mesh encoding requires a geometry importer");
      const pos = vectorStream(prim.attributes.POSITION),
        norm = vectorStream(prim.attributes.NORMAL);
      if (norm.count !== pos.count) throw Error("Mismatched vertex streams");
      const packed = new Uint8Array(pos.count * 12),
        writer = new DataView(packed.buffer);
      const min = [Infinity, Infinity, Infinity],
        max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < pos.count; i++)
        for (let axis = 0; axis < 3; axis++) {
          const value = Math.fround(
            pos.read(i, axis) + norm.read(i, axis) * distance,
          );
          if (!Number.isFinite(value)) throw Error("Invalid vertex");
          writer.setFloat32(i * 12 + axis * 4, value, true);
          min[axis] = Math.min(min[axis], value);
          max[axis] = Math.max(max[axis], value);
        }
      const offset = Math.ceil(length / 4) * 4;
      chunks.push(new Uint8Array(offset - length), packed);
      length = offset + packed.length;
      const bufferView =
        doc.bufferViews.push({
          buffer: 0,
          byteOffset: offset,
          byteLength: packed.length,
          target: 34962,
        }) - 1;
      prim.attributes.POSITION =
        doc.accessors.push({
          bufferView,
          componentType: 5126,
          count: pos.count,
          type: "VEC3",
          min,
          max,
        }) - 1;
      count++;
    }
  if (!count) throw Error("No primitive uses this material index");
  return packAvatar(doc, chunks, length);
}
