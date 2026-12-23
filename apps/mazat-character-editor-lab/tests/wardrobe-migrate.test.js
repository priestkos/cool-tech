import { describe, expect, test } from "bun:test";
import { fits, normalizeOutfit, wardrobeCatalog } from "../src/wardrobe.js";
import { normalizeHair } from "../src/hair.js";
import { fromTemplate, matchingTemplate } from "../src/templates.js";
import { selectPiece } from "../src/pieces.js";

describe("wardrobe body fit and legacy outfits", () => {
  test("keeps male and female base layers on the matching body", () => {
    expect(fits({ id: "InnerBottom-001", slot: "InnerBottom" }, "Female")).toBe(true);
    expect(fits({ id: "InnerBottom-001", slot: "InnerBottom" }, "Male")).toBe(false);
    expect(fits({ id: "InnerBottom-Default", slot: "InnerBottom" }, "Male")).toBe(true);
    expect(fits({ id: "InnerTop-005", slot: "InnerTop" }, "Male")).toBe(false);
    expect(fits({ id: "Tops-007", slot: "Tops" }, "Male")).toBe(true);
    expect(fits({ id: "InnerBottom-001", slot: "InnerBottom" }, "")).toBe(true);
  });

  test("rewrites retired leather, skirt, and robe recipes", () => {
    const leather = normalizeOutfit({
      wear: {
        Tops: "Tops-26c1db2e2c035ca5",
        Bottoms: "Bottoms-129",
        AccessoryWaist: "AccessoryWaist-1",
      },
      tints: { "Bottoms-129.0": "#111111", "Tops-26c1db2e2c035ca5.0": "#222222" },
      textures: { "AccessoryWaist-1.0": "print" },
    });
    expect(leather.wear.Onepiece).toBe("Tops-26c1db2e2c035ca5");
    expect(leather.wear.Tops).toBeUndefined();
    expect(leather.wear.Bottoms).toBeUndefined();
    expect(leather.tints["Tops-26c1db2e2c035ca5.0"]).toBe("#222222");
    expect(leather.tints["Bottoms-129.0"]).toBeUndefined();
    expect(leather.textures["AccessoryWaist-1.0"]).toBeUndefined();

    const retired = normalizeOutfit({
      wear: { Tops: "Tops-007", Bottoms: "Bottoms-129" },
      tints: { "Bottoms-129.0": "#abcdef" },
      textures: {},
    });
    expect(retired.wear.Bottoms).toBe("Bottoms-104");
    expect(retired.tints["Bottoms-129.0"]).toBeUndefined();

    const robe = normalizeOutfit({
      wear: { Tops: "Tops-6742d2ec49e19676" },
      tints: { "Tops-6742d2ec49e19676.0": "#ffffff" },
      textures: {},
    });
    expect(robe.wear.Tops).toBe("Tops-001");
    expect(robe.wear.Bottoms).toBe("Bottoms-118");
    expect(robe.tints["Tops-6742d2ec49e19676.0"]).toBeUndefined();
  });

  test("leaves a current outfit unchanged", () => {
    const project = { wear: { Tops: "Tops-007", Bottoms: "Bottoms-003" }, tints: {}, textures: {} };
    expect(normalizeOutfit(project)).toBe(project);
  });

  test("moves bundled leather cuts onto Onepiece and hides retired rows", () => {
    const rows = wardrobeCatalog([
      {
        id: "Tops-26c1db2e2c035ca5",
        slot: "Tops",
        parts: [{ map: "a" }],
        dyes: [],
      },
      {
        id: "Bottoms-d273f9f381ebe19d",
        slot: "Bottoms",
        parts: [{ map: "b" }],
        dyes: [],
      },
      { id: "Tops-007", slot: "Tops" },
    ]);
    expect(rows.find((row) => row.id === "Tops-26c1db2e2c035ca5").slot).toBe("Onepiece");
    expect(rows.find((row) => row.id === "Tops-26c1db2e2c035ca5").legacySlot).toBe("Tops");
    expect(rows.find((row) => row.id === "Bottoms-d273f9f381ebe19d").slot).toBe("AccessoryWaist");
    expect(rows.find((row) => row.id === "Tops-007").slot).toBe("Tops");
  });
});

describe("hair aliases and lab templates", () => {
  test("rewrites the retired coiled-bun lock and leaves other hair alone", () => {
    expect(normalizeHair({ locks: { AllHair: "AllHair-3ca2030c14e052a4" } }).locks.AllHair).toBe(
      "AllHair-229",
    );
    const current = { locks: { AllHair: "AllHair-246" } };
    expect(normalizeHair(current)).toBe(current);
  });

  test("builds the Lumi template and rejects an unknown id", () => {
    const lumi = fromTemplate("lumi");
    expect(lumi.name).toBe("Lumi");
    expect(lumi.base).toBe("Raya");
    expect(lumi.rigPreset).toBe("lumi");
    expect(lumi.sculpt.preset).toBe("Slim");
    expect(() => fromTemplate("mika")).toThrow("Unknown template: mika");
    expect(matchingTemplate(lumi)).toBe("lumi");
    expect(matchingTemplate({ ...lumi, textures: { print: "x" } })).toBeUndefined();
  });

  test("selecting AllHair keeps the scalp unless the character is bald", () => {
    const kept = { locks: { AllHair: "AllHair-246", Base: "Base-Default" }, wear: {}, tints: {}, textures: {} };
    selectPiece(kept, "AllHair", "AllHair-229");
    expect(kept.locks).toEqual({ AllHair: "AllHair-229", Base: "Base-Default" });

    const bald = { locks: { AllHair: "AllHair-246", Base: "Base-Default" }, wear: {}, tints: {}, textures: {} };
    selectPiece(bald, "AllHair", "Bald");
    expect(bald.locks).toEqual({ AllHair: "Bald" });
  });
});
