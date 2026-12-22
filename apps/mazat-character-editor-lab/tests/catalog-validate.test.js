import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { project, skinFor, validate } from "../src/catalog.js";
import { validateTraits } from "../src/traits.js";
import { sculptSettings } from "../src/physiques.js";

const lib = JSON.parse(
  readFileSync(new URL("../public/library/index.json", import.meta.url), "utf8"),
);

function valid(overrides = {}) {
  return { ...project("Raya"), ...overrides };
}

describe("character project validation", () => {
  test("accepts a starter project from the lab cast", () => {
    expect(validate(valid(), lib).name).toBe("Raya");
  });

  test("rejects a missing, blank, or oversized name", () => {
    expect(() => validate(null, lib)).toThrow("Choose a valid .avatar.json character project.");
    expect(() => validate(valid({ version: 2 }), lib)).toThrow(
      "Choose a valid .avatar.json character project.",
    );
    expect(() => validate(valid({ name: "   " }), lib)).toThrow(
      "Choose a valid .avatar.json character project.",
    );
    expect(() => validate(valid({ name: "n".repeat(91) }), lib)).toThrow(
      "Choose a valid .avatar.json character project.",
    );
    expect(validate(valid({ name: "n".repeat(90) }), lib).name).toHaveLength(90);
  });

  test("rejects array maps and unknown starters", () => {
    expect(() => validate(valid({ values: [] }), lib)).toThrow("Invalid project field: values");
    expect(() => validate(valid({ tints: null }), lib)).toThrow("Invalid project field: tints");
    expect(() => validate(valid({ base: "Missing", outfit: "Missing", style: "Missing" }), lib)).toThrow(
      "Unknown starter or incompatible outfit.",
    );
    expect(() => validate(valid({ wear: ["Tops-007"] }), lib)).toThrow("Invalid parts");
    expect(() => validate(valid({ wear: { Tops: 7 } }), lib)).toThrow("Invalid parts");
  });

  test("requires an embedded source for imported models", () => {
    const imported = valid({
      base: "import",
      outfit: "import",
      style: "import",
      source: "Z2xURg==",
      hair: "",
      tone: 0,
      lip: "",
    });
    delete imported.build;
    delete imported.shading;
    expect(validate(imported, lib).base).toBe("import");
    expect(() => validate({ ...imported, source: "" }, lib)).toThrow(
      "The project needs its embedded source model.",
    );
    expect(() => validate({ ...imported, build: "Sculpt" }, lib)).toThrow(
      "Choose a supported starter build.",
    );
    expect(() => validate({ ...imported, sculpt: { preset: "Athletic" } }, lib)).toThrow(
      "Sculpt requires a fitted starter.",
    );
  });

  test("rejects unknown tones, hair, irises, and out-of-range shape values", () => {
    expect(() => validate(valid({ tone: 99 }), lib)).toThrow("Unknown skin tone.");
    expect(() => validate(valid({ tone: 1.5 }), lib)).toThrow("Unknown skin tone.");
    expect(() => validate(valid({ hair: "Neon" }), lib)).toThrow("Unknown hair color.");
    expect(() => validate(valid({ iris: "Nobody" }), lib)).toThrow("Unknown face texture.");
    expect(() => validate(valid({ brow: 12 }), lib)).toThrow("Unknown face texture.");
    expect(() => validate(valid({ values: { jaw: 101 } }), lib)).toThrow("Invalid shape control: jaw");
    expect(() => validate(valid({ values: { jaw: Number.NaN } }), lib)).toThrow(
      "Invalid shape control: jaw",
    );
    expect(() => validate(valid({ values: { sparkle: 1 } }), lib)).toThrow(
      "Invalid shape control: sparkle",
    );
    expect(() => validate(valid({ eyeColor: "red" }), lib)).toThrow("Invalid swatch.");
    expect(() => validate(valid({ tints: { cloth: "#gg0000" } }), lib)).toThrow("Invalid swatch.");
    expect(validate(valid({ browColor: "hair", eyeColor: "#AABBCC" }), lib).eyeColor).toBe("#AABBCC");
  });

  test("maps fantasy tones onto the reserved skin slot", () => {
    const fantasy = skinFor(lib, 101);
    expect(fantasy.fantasy).toBe(true);
    expect(fantasy.color).toBe("#f4ebff");
    expect(skinFor(lib, 1).label).toBe("Tone 01");
    expect(validate(valid({ tone: 101 }), lib).tone).toBe(101);
  });
});

describe("trait and sculpt validation", () => {
  test("accepts none and known traits, and rejects unknown ones", () => {
    expect(() => validateTraits({ ears: "none", facePaint: "freckles" })).not.toThrow();
    expect(() => validateTraits({ ears: "dragon" })).toThrow("Unknown ears");
    expect(() => validateTraits({ earrings: 1 })).toThrow("Unknown earrings");
    expect(() =>
      validateTraits({ earColors: { primary: "#9f5530", glow: "#ffffff" } }),
    ).toThrow("Invalid ear colors");
    expect(() => validateTraits({ earColors: { primary: "red" } })).toThrow("Invalid ear colors");
    expect(() => validateTraits({ earColors: ["#9f5530"] })).toThrow("Invalid ear colors");
    expect(() => validateTraits({ toenails: "#12" })).toThrow("Invalid nail color");
    expect(() => validateTraits({ toenails: "#aabbcc" })).not.toThrow();
  });

  test("keeps sculpt controls on the matching body and inside ±100", () => {
    const female = sculptSettings("Female", { preset: "Athletic", values: { bust: 12 } });
    expect(female.preset).toBe("Athletic");
    expect(female.values.bust).toBe(12);
    expect(() => sculptSettings("Female", { preset: "Muscular" })).toThrow(
      "Choose a physique for this body.",
    );
    expect(() => sculptSettings("Female", { preset: "Athletic", extra: true })).toThrow(
      "Choose a physique for this body.",
    );
    expect(() => sculptSettings("Female", { values: { chest: 10 } })).toThrow(
      "Invalid Sculpt control: chest",
    );
    expect(() => sculptSettings("Male", { values: { definition: 101 } })).toThrow(
      "Invalid Sculpt control: definition",
    );
    expect(() => sculptSettings("Female", [])).toThrow("Choose a physique for this body.");
  });
});
