import { describe, expect, test } from "bun:test";
import { loadRig, preparedBase } from "../src/rig.js";

function jsonBytes(value) {
  return new TextEncoder().encode(JSON.stringify(value));
}

function descriptor(parts) {
  return {
    doc: {
      asset: { version: "2.0" },
      buffers: [{ byteLength: 0 }],
      bufferViews: parts.flatMap((part) => part.views.map(() => ({ buffer: 0, byteOffset: 0, byteLength: part.size }))),
      extensions: { VRMC_vrm: { meta: { name: "old" } } },
    },
    scalp: 4,
    parts,
  };
}

describe("prepared rig unpack", () => {
  test("concatenates selected parts and shifts buffer views", async () => {
    const files = {
      "rigs/Astrid.json": jsonBytes(
        descriptor([
          { file: "rigs/body.bin", size: 2, views: [0], roles: ["Body"] },
          { file: "rigs/face.bin", size: 3, views: [1], roles: ["Face"] },
        ]),
      ),
      "rigs/body.bin": Uint8Array.from([1, 2]),
      "rigs/face.bin": Uint8Array.from([3, 4, 5]),
    };
    const loaded = await loadRig({ rigs: { Astrid: "rigs/Astrid.json" } }, async (path) => files[path], "Astrid");
    expect([...loaded.binary]).toEqual([1, 2, 3, 4, 5]);
    expect(loaded.doc.bufferViews[0].byteOffset).toBe(0);
    expect(loaded.doc.bufferViews[1].byteOffset).toBe(2);
    expect(loaded.doc.buffers[0].byteLength).toBe(5);
    expect(loaded.doc.extensions.VRMC_vrm.meta.name).toBe("Astrid");
    expect(loaded.scalp).toBe(4);
  });

  test("keeps only the requested role and rejects an empty selection", async () => {
    const files = {
      "rigs/Astrid.json": jsonBytes(
        descriptor([
          { file: "rigs/body.bin", size: 2, views: [0], roles: ["Body"] },
          { file: "rigs/face.bin", size: 1, views: [1], roles: ["Face"] },
        ]),
      ),
      "rigs/body.bin": Uint8Array.from([1, 2]),
      "rigs/face.bin": Uint8Array.from([9]),
    };
    const lib = { rigs: { Astrid: "rigs/Astrid.json" } };
    const face = await loadRig(lib, async (path) => files[path], "Astrid", "Face");
    expect([...face.binary]).toEqual([9]);
    await expect(loadRig(lib, async (path) => files[path], "Astrid", "Hair")).rejects.toThrow(
      "Missing rig component: Astrid",
    );
  });

  test("rejects a missing rig, a size mismatch, and a mismatched prepared base", async () => {
    await expect(loadRig({ rigs: {} }, async () => new Uint8Array(), "Missing")).rejects.toThrow(
      "Missing prepared rig: Missing",
    );

    const files = {
      "rigs/Astrid.json": jsonBytes(descriptor([{ file: "rigs/body.bin", size: 4, views: [0], roles: ["Body"] }])),
      "rigs/body.bin": Uint8Array.from([1, 2]),
    };
    await expect(
      loadRig({ rigs: { Astrid: "rigs/Astrid.json" } }, async (path) => files[path], "Astrid"),
    ).rejects.toThrow("Invalid rig component: Astrid");

    expect(
      await preparedBase(
        { bases: { starter: { rig: "Astrid", base: "Raya", style: "High bun", file: "x" } } },
        async () => jsonBytes({}),
        { rigPreset: "starter", base: "Yvette-Proto", style: "High bun" },
        "Astrid",
      ),
    ).toBeNull();
  });
});
