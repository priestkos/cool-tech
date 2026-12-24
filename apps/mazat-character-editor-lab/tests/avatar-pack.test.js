import { describe, expect, test } from "bun:test";
import {
  minimalMeta,
  packAvatar,
  projectSource,
  readAvatar,
  replaceTextures,
} from "../src/avatar.js";

const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...new Uint8Array(16)]);
const OTHER_PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...new Uint8Array(16).fill(7)]);

function packed(overrides = {}, binary = new Uint8Array([1, 2, 3, 4])) {
  const doc = {
    asset: { version: "2.0", generator: "mazat-test" },
    buffers: [{ byteLength: binary.length }],
    bufferViews: [],
    materials: [],
    textures: [],
    images: [],
    extensions: { VRMC_vrm: { meta: { name: "Test", authors: ["Ada"] } } },
    ...overrides,
  };
  return packAvatar(doc, [binary], binary.length);
}

describe("VRM pack and project source", () => {
  test("rewrites authors to a blank VRM 1.0 meta and keeps a thumbnail index", () => {
    expect(minimalMeta({ name: "Raya", authors: ["Studio"], thumbnailImage: 2 })).toEqual({
      name: "Raya",
      authors: [" "],
      licenseUrl: "https://vrm.dev/licenses/1.0/",
      thumbnailImage: 2,
    });
  });

  test("strips credit keys from asset extras while packing", () => {
    const bytes = packed({
      asset: {
        version: "2.0",
        generator: "mazat-test",
        copyright: "secret",
        extras: { author: "Ada", mazatBuild: "lab" },
      },
      extras: { artist: "Ada", keep: true },
    });
    const { doc } = readAvatar(bytes);
    expect(doc.asset.copyright).toBeUndefined();
    expect(doc.asset.extras.author).toBeUndefined();
    expect(doc.asset.extras.mazatBuild).toBe("lab");
    expect(doc.extras.artist).toBeUndefined();
    expect(doc.extras.keep).toBe(true);
    expect(doc.extensions.VRMC_vrm.meta.authors).toEqual([" "]);
  });

  test("returns the same bytes when the source is already stripped", () => {
    const bytes = packed();
    expect(projectSource(bytes)).toBe(bytes);
  });

  test("rewrites a credited source without changing the binary payload", () => {
    const credited = packed({
      asset: { version: "2.0", generator: "mazat-test", copyright: "secret" },
    });
    // packAvatar already strips credits, so build a raw credited GLB.
    const { doc, binary } = readAvatar(credited);
    doc.asset.copyright = "secret";
    const json = new TextEncoder().encode(JSON.stringify(doc));
    const jsonPad = Math.ceil(json.length / 4) * 4;
    const binPad = Math.ceil(binary.length / 4) * 4;
    const raw = new Uint8Array(20 + jsonPad + 8 + binPad);
    const view = new DataView(raw.buffer);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, raw.length, true);
    view.setUint32(12, jsonPad, true);
    view.setUint32(16, 0x4e4f534a, true);
    raw.fill(32, 20, 20 + jsonPad);
    raw.set(json, 20);
    const end = 20 + jsonPad;
    view.setUint32(end, binPad, true);
    view.setUint32(end + 4, 0x004e4942, true);
    raw.set(binary, end + 8);

    const cleaned = projectSource(raw);
    expect(cleaned).not.toBe(raw);
    const again = readAvatar(cleaned);
    expect(again.doc.asset.copyright).toBeUndefined();
    expect([...again.binary.subarray(0, 4)]).toEqual([1, 2, 3, 4]);
  });

  test("reuses one image when two materials receive the same PNG", () => {
    const bytes = packed({
      materials: [
        {
          pbrMetallicRoughness: { baseColorTexture: { index: 0 } },
          extensions: { VRMC_materials_mtoon: { shadeMultiplyTexture: { index: 0 } } },
        },
        { pbrMetallicRoughness: { baseColorTexture: { index: 1 } } },
      ],
      textures: [{ source: 0 }, { source: 0 }],
      images: [{ mimeType: "image/png", bufferView: 0 }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 4 }],
    });
    const next = replaceTextures(bytes, [
      [0, PNG],
      [1, PNG],
    ]);
    const { doc } = readAvatar(next);
    expect(doc.images).toHaveLength(2);
    expect(doc.materials[0].pbrMetallicRoughness.baseColorTexture.index).not.toBe(0);
    expect(doc.materials[0].extensions.VRMC_materials_mtoon.shadeMultiplyTexture.index).toBe(
      doc.materials[0].pbrMetallicRoughness.baseColorTexture.index,
    );
    expect(doc.textures[doc.materials[0].pbrMetallicRoughness.baseColorTexture.index].source).toBe(
      doc.textures[doc.materials[1].pbrMetallicRoughness.baseColorTexture.index].source,
    );
  });

  test("stores distinct replacement PNGs as separate images", () => {
    const bytes = packed({
      materials: [
        { pbrMetallicRoughness: { baseColorTexture: { index: 0 } } },
        { pbrMetallicRoughness: { baseColorTexture: { index: 1 } } },
      ],
      textures: [{ source: 0 }, { source: 0 }],
      images: [{ mimeType: "image/png", bufferView: 0 }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 4 }],
    });
    const { doc } = readAvatar(
      replaceTextures(bytes, [
        [0, PNG],
        [1, OTHER_PNG],
      ]),
    );
    expect(doc.images).toHaveLength(3);
  });
});
