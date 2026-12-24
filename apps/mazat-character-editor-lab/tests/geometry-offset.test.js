import { describe, expect, test } from "bun:test";
import { packAvatar, readAvatar } from "../src/avatar.js";
import { offsetSurface } from "../src/geometry.js";

function geometryAvatar({ sparse = false, material = 0 } = {}) {
  const positions = Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const normals = Float32Array.from([0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const binary = new Uint8Array(positions.byteLength + normals.byteLength);
  binary.set(new Uint8Array(positions.buffer), 0);
  binary.set(new Uint8Array(normals.buffer), positions.byteLength);
  const doc = {
    asset: { version: "2.0" },
    buffers: [{ byteLength: binary.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: normals.byteLength },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", sparse: sparse ? {} : undefined },
      { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material }] }],
    materials: [{ name: "Body" }],
    extensions: { VRMC_vrm: { meta: { name: "Geo" } } },
  };
  return packAvatar(doc, [binary], binary.length);
}

describe("geometry offsetSurface", () => {
  test("moves vertices along normals into a new position stream", () => {
    const next = offsetSurface(geometryAvatar(), 0, 2);
    const { doc, binary } = readAvatar(next);
    const accessor = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
    const view = doc.bufferViews[accessor.bufferView];
    const data = new DataView(binary.buffer, binary.byteOffset, binary.byteLength);
    expect(data.getFloat32(view.byteOffset + 8, true)).toBeCloseTo(2);
    expect(accessor.min[2]).toBeCloseTo(2);
    expect(accessor.max[2]).toBeCloseTo(2);
  });

  test("rejects a non-finite offset, a missing material, and a sparse stream", () => {
    expect(() => offsetSurface(geometryAvatar(), 0, Number.NaN)).toThrow("Expected a finite offset in mesh units");
    expect(() => offsetSurface(geometryAvatar(), 3, 1)).toThrow("No primitive uses this material index");
    expect(() => offsetSurface(geometryAvatar({ sparse: true }), 0, 1)).toThrow(
      "Geometry edit requires dense float position and normal attributes",
    );
  });
});
