import { describe, expect, test } from "bun:test";
import { stream } from "../src/fit.js";

function model({ componentType = 5126, type = "VEC3", sparse, byteStride, count = 1 } = {}) {
  const binary = new Float32Array([1, 2, 3, 4, 5, 6]);
  return {
    binary: new Uint8Array(binary.buffer),
    doc: {
      accessors: [{ componentType, type, count, bufferView: 0, sparse, byteOffset: 0 }],
      bufferViews: [{ byteOffset: 0, byteStride }],
    },
  };
}

describe("dense vertex streams", () => {
  test("reads a dense float VEC3 accessor", () => {
    const data = stream(model({ count: 2 }), 0);
    expect([...data]).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test("rejects sparse accessors, interleaved buffers, and unknown layouts", () => {
    expect(() => stream(model({ sparse: { count: 1 } }), 0)).toThrow(
      "This model needs dense Studio vertex buffers for shape editing.",
    );
    expect(() => stream(model({ byteStride: 16 }), 0)).toThrow(
      "This model needs dense Studio vertex buffers for shape editing.",
    );
    expect(() => stream(model({ componentType: 5120 }), 0)).toThrow(
      "This model needs dense Studio vertex buffers for shape editing.",
    );
    expect(() => stream(model({ type: "MAT4" }), 0)).toThrow(
      "This model needs dense Studio vertex buffers for shape editing.",
    );
  });
});
