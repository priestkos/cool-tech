import { describe, expect, test } from "bun:test";
import { editableParts, fromBase64 } from "../src/compose.js";

describe("compose import helpers", () => {
  test("decodes base64 project sources and rejects truncated input", () => {
    expect([...fromBase64("AQID")]).toEqual([1, 2, 3]);
    expect(() => fromBase64("!!!!")).toThrow();
  });

  test("lists only mapped materials that a mesh actually uses", () => {
    const parts = editableParts({
      asset: { extras: { mazatBuild: "PS2" } },
      materials: [
        { name: "Shirt_CLOTH", pbrMetallicRoughness: { baseColorTexture: { index: 0 } } },
        { name: "Unused_CLOTH", pbrMetallicRoughness: { baseColorTexture: { index: 1 } } },
        { name: "Avatar_Face_01_SKIN", pbrMetallicRoughness: { baseColorTexture: { index: 2 } } },
        { name: "Avatar_Body_01_SKIN", pbrMetallicRoughness: { baseColorTexture: { index: 3 } } },
        { name: "Avatar_Hair_01_HAIR", pbrMetallicRoughness: { baseColorTexture: { index: 4 } } },
        { name: "Face_EyeIris_01", pbrMetallicRoughness: { baseColorTexture: { index: 5 } } },
        { name: "Face_FaceBrow_01", pbrMetallicRoughness: { baseColorTexture: { index: 6 } } },
      ],
      meshes: [
        {
          primitives: [
            { material: 0 },
            { material: 2 },
            { material: 3 },
            { material: 4 },
            { material: 5 },
            { material: 6 },
          ],
        },
      ],
      nodes: [{ name: "Face" }, { name: "Body" }],
    });
    expect(parts.ps2).toBe(true);
    expect(parts.garments.map((item) => item.i)).toEqual([0]);
    expect(parts.face).toBe(true);
    expect(parts.brows).toBe(true);
    expect(parts.skin).toBe(true);
    expect(parts.hair).toBe(true);
    expect(parts.body).toBe(true);
    expect(parts.all.map((item) => item.i)).toEqual([0, 2, 3, 4, 5, 6]);
  });
});
