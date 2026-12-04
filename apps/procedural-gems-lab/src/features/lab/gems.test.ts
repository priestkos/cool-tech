import { describe, expect, test } from "bun:test"
import {
  Gem,
  SHAPES,
  SPECIES_KEYS,
  buildSolids,
  generateGem,
} from "procedural-gems"
import { isSupported, mountGem } from "procedural-gems/dom"
import { toCode, toJSON, toOBJ, toSTL } from "procedural-gems/export"

const EXPECTED_SPECIES = [
  "quartz",
  "smoky",
  "amethyst",
  "citrine",
  "rose",
  "selenite",
  "aquamarine",
  "emerald",
  "tourmaline",
  "fluorite",
  "calcite",
  "diamond",
  "garnet",
  "ruby",
  "sapphire",
  "opal",
  "blackOpal",
  "boulderOpal",
  "labradorite",
  "obsidian",
  "onyx",
  "malachite",
  "pyrite",
  "gold",
  "silver",
  "copper",
]

const EXPECTED_SHAPES = [
  "crystal",
  "double",
  "cluster",
  "burst",
  "brilliant",
  "oval",
  "step",
  "princess",
  "rose",
  "shard",
]

describe("procedural-gems catalog", () => {
  test("SPECIES_KEYS lists 26 built-in minerals", () => {
    expect(SPECIES_KEYS.length).toBe(26)
    expect([...SPECIES_KEYS].sort()).toEqual([...EXPECTED_SPECIES].sort())
  })

  test("SHAPES lists 10 cuts", () => {
    expect(SHAPES.length).toBe(10)
    expect([...SHAPES].sort()).toEqual([...EXPECTED_SHAPES].sort())
  })
})

describe("Gem construction and recipe", () => {
  test("same seed is deterministic via generateGem", () => {
    const a = generateGem({ species: "diamond", shape: "brilliant", seed: 42 })
    const b = generateGem({ species: "diamond", shape: "brilliant", seed: 42 })
    expect(a.seed).toBe(b.seed)
    expect(buildSolids(a).length).toBe(buildSolids(b).length)
  })

  test("gem.set updates recipe for shape options", () => {
    const gem = new Gem({ species: "quartz", shape: "crystal", seed: 1 })
    expect(gem.recipe.species).toBe("quartz")
    gem.set({ species: "ruby", shape: "oval", seed: 1 })
    expect(gem.recipe.species).toBe("ruby")
    expect(gem.recipe.shape).toBe("oval")
  })

  test("gem.morph returns true for continuous single-stone blend", () => {
    const gem = new Gem({ species: "amethyst", shape: "brilliant", seed: 5 })
    const continuous = gem.morph(
      { species: "amethyst", shape: "brilliant", seed: 5 },
      { species: "sapphire", shape: "step", seed: 5 },
      0.35,
    )
    expect(continuous).toBe(true)
  })

  test("gem.morph returns false from a cluster to another shape", () => {
    const gem = new Gem({ species: "diamond", shape: "brilliant", seed: 1 })
    const continuous = gem.morph(
      { species: "diamond", shape: "cluster", seed: 1 },
      { species: "diamond", shape: "brilliant", seed: 1 },
      0.2,
    )
    expect(continuous).toBe(false)
  })
})

describe("procedural-gems/export", () => {
  test("toJSON and toCode emit real options", () => {
    const opts = { species: "emerald" as const, shape: "step" as const, seed: 9 }
    const json = JSON.parse(toJSON(opts))
    expect(json.species).toBe("emerald")
    expect(toCode(opts, "three")).toContain("new Gem")
    expect(toCode(opts, "dom")).toContain("mountGem")
  })

  test("toOBJ and toSTL return non-empty geometry", () => {
    const gem = new Gem({ species: "garnet", shape: "princess", seed: 2 })
    const obj = toOBJ(gem)
    expect(obj.includes("v ")).toBe(true)
    expect(obj.length).toBeGreaterThan(100)
    const stl = toSTL(gem)
    expect(stl.byteLength).toBeGreaterThan(80)
  })

  test("toOBJ repeats for the same seed and changes for the next seed", () => {
    const first = toOBJ(new Gem({ species: "diamond", shape: "brilliant", seed: 42 }))
    const second = toOBJ(new Gem({ species: "diamond", shape: "brilliant", seed: 42 }))
    const next = toOBJ(new Gem({ species: "diamond", shape: "brilliant", seed: 43 }))
    expect(first).toBe(second)
    expect(first).not.toBe(next)
  })
})

describe("procedural-gems/dom API", () => {
  test("isSupported and mountGem are exported functions", () => {
    expect(typeof isSupported).toBe("function")
    expect(typeof mountGem).toBe("function")
  })
})