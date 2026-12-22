import { describe, expect, test } from "bun:test";
import {
  deleteAccessorBounds,
  isAccessorIndex,
  isNodeIndex,
  isSafeKey,
  remapAttributeFields,
  setAccessorProp,
  setMaterialMazatIndex,
  setMeshPrimitives,
  setNodeTranslation,
} from "../src/safe-keys.js";

describe("glTF write guards", () => {
  test("rejects prototype keys, symbols, and empty names", () => {
    expect(isSafeKey("translation")).toBe(true);
    expect(isSafeKey("__proto__")).toBe(false);
    expect(isSafeKey("constructor")).toBe(false);
    expect(isSafeKey("prototype")).toBe(false);
    expect(isSafeKey("")).toBe(false);
    expect(isSafeKey(Symbol("translation"))).toBe(false);
  });

  test("accepts only integer indexes inside the document", () => {
    const doc = { nodes: [{}, {}], accessors: [{}] };
    expect(isNodeIndex(doc, 0)).toBe(true);
    expect(isNodeIndex(doc, 1)).toBe(true);
    expect(isNodeIndex(doc, 2)).toBe(false);
    expect(isNodeIndex(doc, -1)).toBe(false);
    expect(isNodeIndex(doc, 0.5)).toBe(false);
    expect(isAccessorIndex(doc, 0)).toBe(true);
    expect(isAccessorIndex(doc, 1)).toBe(false);
  });

  test("writes node translation only for a live index", () => {
    const doc = { nodes: [{ translation: [0, 0, 0] }] };
    setNodeTranslation(doc, 0, [1, 2, 3]);
    expect(doc.nodes[0].translation).toEqual([1, 2, 3]);
    expect(() => setNodeTranslation(doc, 4, [0, 0, 0])).toThrow("Invalid node index");
  });

  test("allows only known accessor fields and rejects Object.prototype", () => {
    const accessor = { count: 3 };
    setAccessorProp(accessor, "count", 8);
    expect(accessor.count).toBe(8);
    expect(() => setAccessorProp(accessor, "normalized", true)).toThrow(
      "Invalid accessor property: normalized",
    );
    expect(() => setAccessorProp(Object.prototype, "count", 1)).toThrow("Invalid accessor");
    expect(() => setAccessorProp(null, "count", 1)).toThrow("Invalid accessor");
  });

  test("skips unsafe attribute keys while remapping the rest", () => {
    const fields = { POSITION: 1, NORMAL: 2 };
    Object.defineProperty(fields, "__proto__", {
      value: 9,
      enumerable: true,
      configurable: true,
      writable: true,
    });
    remapAttributeFields(fields, (value) => value + 10);
    expect(fields.POSITION).toBe(11);
    expect(fields.NORMAL).toBe(12);
    expect(Object.getOwnPropertyDescriptor(fields, "__proto__")?.value).toBe(9);
  });

  test("copies material extras onto a null prototype and keeps mazatIndex", () => {
    const material = { extras: { name: "skin" } };
    setMaterialMazatIndex(material, 4);
    expect(Object.getPrototypeOf(material.extras)).toBe(null);
    expect(material.extras).toEqual({ name: "skin", mazatIndex: 4 });
  });

  test("rejects a non-array primitive list and can drop accessor bounds", () => {
    expect(() => setMeshPrimitives({}, null)).toThrow("Invalid mesh primitives");
    const mesh = {};
    setMeshPrimitives(mesh, [{ attributes: {} }]);
    expect(mesh.primitives).toHaveLength(1);
    const accessor = { min: [0], max: [1], count: 1 };
    deleteAccessorBounds(accessor);
    expect(accessor).toEqual({ count: 1 });
  });
});
