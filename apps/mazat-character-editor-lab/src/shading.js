// All strengths, threshold, warmth, outline and light power are percentages.
// The scene light lives in the project. Surface settings are standard VRM 1 MToon.
export const shadowColors = {
  Slate: "#82899f",
  Lilac: "#9986be",
  Iris: "#7980bd",
  Ocean: "#6495b2",
  Jade: "#769d93",
  Rose: "#bb7888",
  Clay: "#b9826b",
  Graphite: "#858585",
};
const light = { azimuth: 31, elevation: 41, intensity: 100 };
export const presets = {
  Flat: {
    skin: 0,
    hair: 0,
    clothing: 0,
    color: shadowColors.Graphite,
    warmth: 0,
    threshold: 38,
    outline: 75,
    ...light,
  },
  Anime: {
    skin: 36,
    hair: 60,
    clothing: 65,
    color: shadowColors.Slate,
    warmth: 12,
    threshold: 55,
    outline: 100,
    ...light,
  },
  Hoyo: {
    skin: 54,
    hair: 100,
    clothing: 96,
    color: shadowColors.Lilac,
    warmth: 28,
    threshold: 53,
    outline: 90,
    ...light,
  },
  Manga: {
    skin: 60,
    hair: 100,
    clothing: 95,
    color: "#141414",
    warmth: 0,
    threshold: 54,
    outline: 158,
    ...light,
  },
};
export const ranges = {
  skin: ["Skin", 0, 100],
  hair: ["Hair", 0, 100],
  clothing: ["Clothing", 0, 100],
  warmth: ["Warmth", -100, 100],
  threshold: ["Cel threshold", 0, 100],
  outline: ["Outline thickness", 0, 200],
  azimuth: ["Direction", -180, 180, "°"],
  elevation: ["Elevation", -90, 90, "°"],
  intensity: ["Intensity", 0, 200],
};
export function shadingFor(p) {
  const s = p.shading;
  if (s === undefined && p.base === "import") return null;
  if (s !== undefined && (!s || typeof s !== "object" || Array.isArray(s)))
    throw Error("Invalid shading settings.");
  const preset = s?.preset === "Illustrated" ? "Hoyo" : (s?.preset ?? "Anime");
  if (typeof preset !== "string" || !Object.hasOwn(presets, preset))
    throw Error("Unknown shading preset.");
  for (const [key, value] of Object.entries(s || {})) {
    if (key === "preset") continue;
    if (
      key === "color" &&
      typeof value === "string" &&
      /^#[\da-f]{6}$/i.test(value)
    )
      continue;
    if (
      !Object.hasOwn(ranges, key) ||
      !Number.isFinite(value) ||
      value < ranges[key][1] ||
      value > ranges[key][2]
    )
      throw Error("Invalid shading control: " + key);
  }
  return { ...presets[preset], ...s, preset };
}
export function setLight(key, settings) {
  const { azimuth, elevation, intensity } = settings ?? light;
  const a = (azimuth * Math.PI) / 180,
    e = (elevation * Math.PI) / 180;
  key.position.set(
    Math.sin(a) * Math.cos(e),
    Math.sin(e),
    Math.cos(a) * Math.cos(e),
  );
  key.intensity = (1.85 * intensity) / 100;
}
function region(name) {
  if (/_(Face|Body)_\d+_SKIN|^(face|body|skin)$|\bskin\b/i.test(name))
    return "skin";
  if (/hair/i.test(name)) return "hair";
  if (
    /_CLOTH|outfit|shirt|pants|jacket|dress|boots|shoes|accessor|cloth|fabric|skirt/i.test(
      name,
    )
  )
    return "clothing";
}
export function surface(name, s) {
  const group = region(name);
  if (!s || !group) return;
  const strength = s[group] / 100;
  const warm = s.preset === "Manga" ? 0 : s.warmth / 100;
  const shade = (s.preset === "Manga" ? "#141414" : s.color)
    .match(/\w\w/g)
    .map((c, k) => {
      const tint =
        parseInt(c, 16) / 255 +
        [warm * 0.22, -Math.abs(warm) * 0.045, -warm * 0.22][k];
      return 1 - strength * (1 - Math.min(1, Math.max(0, tint)) ** 2.2);
    });
  // Raise the light cutoff on skin so the eyes and nose stay readable.
  const shift = 1 - (2 * s.threshold) / 100;
  return {
    shadeColorFactor: shade,
    shadingToonyFactor: group === "skin" ? 0.9 : 0.965,
    shadingShiftFactor:
      group === "skin" ? shift + 0.24 * (1 - Math.abs(shift)) : shift,
    outlineWidthFactor: (0.0008 * s.outline) / 100,
  };
}
export function shadeMaterial(m, s) {
  const t = m.extensions?.VRMC_materials_mtoon;
  const props = surface(m.name || "", s);
  if (s?.preset === "Manga") {
    const pbr = m.pbrMetallicRoughness;
    if (pbr?.baseColorFactor) {
      const [r, g, b, a] = pbr.baseColorFactor,
        v = 0.3 * r + 0.59 * g + 0.11 * b;
      pbr.baseColorFactor = [v, v, v, a];
    }
    m.emissiveFactor = [0, 0, 0];
    if (t) {
      delete t.matcapTexture;
      delete t.rimMultiplyTexture;
      t.parametricRimColorFactor = [0, 0, 0];
      t.outlineColorFactor = [0.002, 0.002, 0.002];
      t.outlineLightingMixFactor = 0;
      if (pbr?.baseColorTexture)
        t.shadeMultiplyTexture = structuredClone(pbr.baseColorTexture);
      if (!props) t.shadeColorFactor = [1, 1, 1];
    }
  }
  if (!t || !props) return;
  if (s.preset === "Hoyo") {
    const strength = s[region(m.name)] / 100;
    t.parametricRimColorFactor = (
      region(m.name) === "skin" ? [0.05, 0.022, 0.014] : [0.093, 0.07, 0.11]
    ).map((v) => v * strength);
    t.parametricRimFresnelPowerFactor = 4.2;
    t.parametricRimLiftFactor = 0;
    t.rimLightingMixFactor = 0.25;
  }
  if (t.outlineWidthMode !== "worldCoordinates")
    delete props.outlineWidthFactor;
  Object.assign(t, props);
}
