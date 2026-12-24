import { describe, expect, test } from "bun:test";
import { starterWear } from "../src/catalog.js";
import { selectPiece } from "../src/pieces.js";

const catalog = [
  { id: starterWear.Tops, slot: "Tops", parts: [{}], layers: [] },
  { id: starterWear.Bottoms, slot: "Bottoms", parts: [{}], layers: [] },
  { id: starterWear.Shoes, slot: "Shoes", parts: [{}], layers: [] },
  { id: "Onepiece-001", slot: "Onepiece", parts: [{}], layers: [] },
];

describe("wardrobe piece selection", () => {
  test("pairing Front hair fills a default Back and drops AllHair", () => {
    const project = { locks: { AllHair: "AllHair-229" }, wear: {}, tints: {}, textures: {} };
    selectPiece(project, "Front", "Front-002", catalog);
    expect(project.locks.AllHair).toBeUndefined();
    expect(project.locks.Front).toBe("Front-002");
    expect(project.locks.Back).toBe("Back-101");
  });

  test("choosing a onepiece clears separates and a belt", () => {
    const project = {
      outfit: "Solar racing",
      wear: { Tops: starterWear.Tops, Bottoms: starterWear.Bottoms, AccessoryWaist: "Belt-1" },
      tints: {},
      textures: {},
    };
    selectPiece(project, "Onepiece", "Onepiece-001", catalog);
    expect(project.wear).toEqual({ Onepiece: "Onepiece-001" });
  });

  test("clearing the last garment marks the outfit as none", () => {
    const project = {
      outfit: "Solar racing",
      wear: { Shoes: starterWear.Shoes },
      tints: { [`${starterWear.Shoes}.0`]: "#ffffff" },
      textures: {},
    };
    selectPiece(project, "Shoes", "", catalog);
    expect(project.wear).toEqual({});
    expect(project.outfit).toBe("none");
    expect(project.tints).toEqual({});
  });
});
