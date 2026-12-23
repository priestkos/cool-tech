import { describe, expect, test } from "bun:test";
import {
  materialRole,
  packAvatar,
  readAvatar,
  replaceTextures,
  wardrobeBindings,
} from "../src/avatar.js";

const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...new Uint8Array(16)]);

function packed(overrides = {}, binary = new Uint8Array([1, 2, 3, 4])) {
  const doc = {
    asset: { version: "2.0", generator: "mazat-test" },
    buffers: [{ byteLength: binary.length }],
    bufferViews: [],
    materials: [],
    textures: [],
    images: [],
    extensions: { VRMC_vrm: { meta: { name: "Test" } } },
    ...overrides,
  };
  return packAvatar(doc, [binary], binary.length);
}

function rawGlb(doc, binary = new Uint8Array([1, 2, 3, 4])) {
  const json = new TextEncoder().encode(JSON.stringify(doc));
  const jsonPad = Math.ceil(json.length / 4) * 4;
  const binPad = Math.ceil(binary.length / 4) * 4;
  const bytes = new Uint8Array(20 + jsonPad + 8 + binPad);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, bytes.length, true);
  view.setUint32(12, jsonPad, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.fill(32, 20, 20 + jsonPad);
  bytes.set(json, 20);
  const end = 20 + jsonPad;
  view.setUint32(end, binPad, true);
  view.setUint32(end + 4, 0x004e4942, true);
  bytes.set(binary, end + 8);
  return bytes;
}

describe("VRM avatar reader", () => {
  test("round-trips a packed VRM 1.0 file", () => {
    const bytes = packed();
    const { doc, binary } = readAvatar(bytes);
    expect(doc.extensions.VRMC_vrm.meta.name).toBe("Test");
    expect([...binary.subarray(0, 4)]).toEqual([1, 2, 3, 4]);
  });

  test("rejects truncated, non-GLB, and mismatched containers", () => {
    expect(() => readAvatar(new Uint8Array(12))).toThrow("Expected a binary VRM file");
    const bytes = packed();
    const badMagic = bytes.slice();
    badMagic[0] = 0;
    expect(() => readAvatar(badMagic)).toThrow("Expected a binary VRM file");
    const badVersion = bytes.slice();
    new DataView(badVersion.buffer).setUint32(4, 1, true);
    expect(() => readAvatar(badVersion)).toThrow("Expected a binary VRM file");
    const badLength = bytes.slice();
    new DataView(badLength.buffer).setUint32(8, bytes.length + 4, true);
    expect(() => readAvatar(badLength)).toThrow("Expected a binary VRM file");
  });

  test("rejects a missing BIN chunk and a length that does not consume the file", () => {
    const bytes = packed();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const jsonLength = view.getUint32(12, true);
    const end = 20 + jsonLength;
    const missingBin = bytes.slice();
    new DataView(missingBin.buffer).setUint32(end + 4, 0x4e4f534a, true);
    expect(() => readAvatar(missingBin)).toThrow("Invalid VRM binary chunk");
    const shortBin = bytes.slice();
    new DataView(shortBin.buffer).setUint32(end, 0, true);
    expect(() => readAvatar(shortBin)).toThrow("Invalid VRM binary chunk");
  });

  test("requires VRM 1.0 metadata and one embedded buffer", () => {
    const noVrm = rawGlb({
      asset: { version: "2.0" },
      buffers: [{ byteLength: 4 }],
      extensions: {},
    });
    expect(() => readAvatar(noVrm)).toThrow("Export a VRM 1.0 base from Studio");
    const uri = packed({ buffers: [{ byteLength: 4, uri: "body.bin" }] });
    expect(() => readAvatar(uri)).toThrow("Expected one embedded buffer");
    const two = rawGlb({
      asset: { version: "2.0" },
      buffers: [{ byteLength: 4 }, { byteLength: 4 }],
      extensions: { VRMC_vrm: { meta: { name: "Test" } } },
    });
    expect(() => readAvatar(two)).toThrow("Expected one embedded buffer");
  });
});

describe("avatar material roles and texture replacement", () => {
  test("classifies face, body, and hair materials", () => {
    expect(materialRole("Avatar_Face_00_SKIN")).toBe("face");
    expect(materialRole("Avatar_Body_01_SKIN")).toBe("body");
    expect(materialRole("Avatar_Hair_02_HAIR")).toBe("hair");
    expect(materialRole("Tops-007")).toBe(null);
  });

  test("requires a separate material for every requested wardrobe role", () => {
    const doc = {
      materials: [{ name: "Avatar_Face_00_SKIN" }, { name: "Avatar_Body_00_SKIN" }],
    };
    const bindings = wardrobeBindings(doc, { face: "face.png", body: "body.png" });
    expect(bindings.get(0)).toBe("face.png");
    expect(() => wardrobeBindings(doc, { hair: "hair.png" })).toThrow(
      "No separate hair material. Export with material reduction off.",
    );
  });

  test("rejects a non-PNG replacement and a material without a base-color binding", () => {
    const bytes = packed({
      materials: [{ name: "Avatar_Face_00_SKIN" }],
    });
    expect(() => replaceTextures(bytes, [[0, new Uint8Array([1, 2, 3])]])).toThrow(
      "Replacement must be a PNG",
    );
    expect(() => replaceTextures(bytes, [[0, PNG]])).toThrow(
      "Material lacks a base-color UV binding: 0",
    );
  });
});
