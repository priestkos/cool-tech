/** Guards dynamic glTF graph writes (CodeQL prototype-pollution / dynamic-call hardening). */

const BLOCKED = new Set(["__proto__", "constructor", "prototype"]);

const DATA_DESCRIPTOR = {
  writable: true,
  enumerable: true,
  configurable: true,
};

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
  const node = doc.nodes[index];
  Object.defineProperty(node, "translation", { value, ...DATA_DESCRIPTOR });
}

function assertAccessorTarget(accessor) {
  if (!accessor || typeof accessor !== "object" || accessor === Object.prototype)
    throw new Error("Invalid accessor");
}

export function setAccessorProp(accessor, prop, value) {
  assertAccessorTarget(accessor);
  switch (prop) {
    case "min":
      Object.defineProperty(accessor, "min", { value, ...DATA_DESCRIPTOR });
      return;
    case "max":
      Object.defineProperty(accessor, "max", { value, ...DATA_DESCRIPTOR });
      return;
    case "count":
      Object.defineProperty(accessor, "count", { value, ...DATA_DESCRIPTOR });
      return;
    case "bufferView":
      Object.defineProperty(accessor, "bufferView", {
        value,
        ...DATA_DESCRIPTOR,
      });
      return;
    case "byteOffset":
      Object.defineProperty(accessor, "byteOffset", {
        value,
        ...DATA_DESCRIPTOR,
      });
      return;
    case "componentType":
      Object.defineProperty(accessor, "componentType", {
        value,
        ...DATA_DESCRIPTOR,
      });
      return;
    case "sparse":
      Object.defineProperty(accessor, "sparse", { value, ...DATA_DESCRIPTOR });
      return;
    case "type":
      Object.defineProperty(accessor, "type", { value, ...DATA_DESCRIPTOR });
      return;
    default:
      throw new Error(`Invalid accessor property: ${prop}`);
  }
}

export function deleteAccessorBounds(accessor) {
  Reflect.deleteProperty(accessor, "min");
  Reflect.deleteProperty(accessor, "max");
}

export function deleteAccessorByteOffset(accessor) {
  Reflect.deleteProperty(accessor, "byteOffset");
}

export function deleteAccessorBufferView(accessor) {
  Reflect.deleteProperty(accessor, "bufferView");
}

export function deleteMaterialNormalTexture(material) {
  Reflect.deleteProperty(material, "normalTexture");
}

export function remapAttributeFields(fields, remapFn) {
  for (const key of Object.keys(fields)) {
    if (!isSafeKey(key)) continue;
    const next = remapFn(fields[key]);
    Object.defineProperty(fields, key, { value: next, ...DATA_DESCRIPTOR });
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
  Object.defineProperty(mesh, "primitives", { value: primitives, ...DATA_DESCRIPTOR });
}

/** glTF material.extras copy with a stable mazatIndex (avoids dynamic spread assignment). */
export function setMaterialMazatIndex(material, mazatIndex) {
  const extras = Object.assign(Object.create(null), material.extras ?? {});
  extras.mazatIndex = mazatIndex;
  Object.defineProperty(material, "extras", { value: extras, ...DATA_DESCRIPTOR });
}