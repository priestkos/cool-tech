/** Guards dynamic glTF graph writes (CodeQL prototype-pollution / dynamic-call hardening). */

const BLOCKED = new Set(["__proto__", "constructor", "prototype"]);

export function isSafeKey(key) {
  if (typeof key === "symbol") return false;
  const name = String(key);
  return name.length > 0 && !BLOCKED.has(name);
}

export function isNodeIndex(doc, index) {
  return Number.isInteger(index) && index >= 0 && index < doc.nodes.length;
}

export function isAccessorIndex(doc, index) {
  return Number.isInteger(index) && index >= 0 && index < doc.accessors.length;
}

export function setNodeTranslation(doc, index, value) {
  if (!isNodeIndex(doc, index)) throw new Error("Invalid node index");
  doc.nodes[index].translation = value;
}

const ACCESSOR_PROPS = new Set([
  "min",
  "max",
  "count",
  "bufferView",
  "byteOffset",
  "componentType",
  "sparse",
  "type",
]);

export function setAccessorProp(accessor, prop, value) {
  if (!ACCESSOR_PROPS.has(prop)) throw new Error(`Invalid accessor property: ${prop}`);
  accessor[prop] = value;
}

export function deleteAccessorBounds(accessor) {
  delete accessor.min;
  delete accessor.max;
}

export function deleteAccessorByteOffset(accessor) {
  delete accessor.byteOffset;
}

export function deleteAccessorBufferView(accessor) {
  delete accessor.bufferView;
}

export function deleteMaterialNormalTexture(material) {
  delete material.normalTexture;
}

export function remapAttributeFields(fields, remapFn) {
  for (const key of Object.keys(fields)) {
    if (!isSafeKey(key)) continue;
    fields[key] = remapFn(fields[key]);
  }
}

export function replaceMobileDoc(doc, block) {
  doc.materials = block.materials;
  doc.textures = block.textures;
  doc.images = block.images;
  doc.accessors = block.accessors;
  doc.bufferViews = block.bufferViews;
}

export function setMeshPrimitives(mesh, primitives) {
  if (!mesh || !Array.isArray(primitives)) throw new Error("Invalid mesh primitives");
  mesh.primitives = primitives;
}