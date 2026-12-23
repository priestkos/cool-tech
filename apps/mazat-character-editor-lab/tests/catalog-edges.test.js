import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { project, validate } from "../src/catalog.js";
import { syncBounds } from "../src/fit.js";

const lib = JSON.parse(
  readFileSync(new URL("../public/library/index.json", import.meta.url), "utf8"),
);

function valid(overrides = {}) {
  return { ...project("Raya"), ...overrides };
}

describe("remaining character project edges", () => {
  test("accepts outfit none, tone 0, and the Hoyo-like build", () => {
    expect(validate(valid({ outfit: "none" }), lib).outfit).toBe("none");
    expect(validate(valid({ tone: 0, hair: "" }), lib).tone).toBe(0);
    expect(validate(valid({ build: "Hoyo-like" }), lib).build).toBe("Hoyo-like");
  });

  test("rejects an unknown outfit, array textures, and a non-boolean body detail", () => {
    expect(() => validate(valid({ outfit: "Missing" }), lib)).toThrow(
      "Unknown starter or incompatible outfit.",
    );
    expect(() => validate(valid({ textures: [] }), lib)).toThrow("Invalid project field: textures");
    expect(() => validate(valid({ nipples: "yes" }), lib)).toThrow("Invalid body detail setting.");
    expect(validate(valid({ nipples: false }), lib).nipples).toBe(false);
  });
});

describe("accessor bounds", () => {
  test("writes min and max from interleaved XYZ samples", () => {
    const accessor = {};
    syncBounds(accessor, new Float32Array([1, -2, 3, -4, 5, 0]));
    expect(accessor.min).toEqual([-4, -2, 0]);
    expect(accessor.max).toEqual([1, 5, 3]);
  });
});
