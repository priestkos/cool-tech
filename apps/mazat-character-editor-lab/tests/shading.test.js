import { describe, expect, test } from "bun:test";
import { shadingFor } from "../src/shading.js";

describe("project shading validation", () => {
  test("defaults a starter to Anime and leaves an imported model unshaded", () => {
    expect(shadingFor({ base: "Raya" }).preset).toBe("Anime");
    expect(shadingFor({ base: "import" })).toBe(null);
  });

  test("maps the Illustrated alias onto Hoyo and keeps a custom swatch", () => {
    const shaded = shadingFor({
      base: "Raya",
      shading: { preset: "Illustrated", color: "#AABBCC", warmth: -20 },
    });
    expect(shaded.preset).toBe("Hoyo");
    expect(shaded.color).toBe("#AABBCC");
    expect(shaded.warmth).toBe(-20);
  });

  test("rejects arrays, unknown presets, bad swatches, and out-of-range controls", () => {
    expect(() => shadingFor({ shading: [] })).toThrow("Invalid shading settings.");
    expect(() => shadingFor({ shading: { preset: "Noir" } })).toThrow("Unknown shading preset.");
    expect(() => shadingFor({ shading: { color: "red" } })).toThrow("Invalid shading control: color");
    expect(() => shadingFor({ shading: { outline: 201 } })).toThrow(
      "Invalid shading control: outline",
    );
    expect(() => shadingFor({ shading: { elevation: Number.NaN } })).toThrow(
      "Invalid shading control: elevation",
    );
    expect(() => shadingFor({ shading: { sparkle: 1 } })).toThrow(
      "Invalid shading control: sparkle",
    );
  });
});
