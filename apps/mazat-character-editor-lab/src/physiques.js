// Independent of the original body sliders. Overrides are absolute control
// values so recipes, double-click reset and switching styles agree.
export const builds = ["Chibi", "Sculpt", "PS2"];
export const buildLabel = (id) => (id === "Sculpt" ? "Anime" : id);
export const usesSculpt = (build) => build === "Sculpt" || build === "PS2";
export const bodyKeys = ["shoulders", "bust", "waist", "hips", "thighs"];
export const sculptLabels = {
  frame: "Shoulder width",
  delts: "Deltoids",
  arms: "Upper arms",
  forearms: "Forearms",
  chest: "Chest",
  bust: "Bust volume",
  lift: "Bust height",
  separation: "Separation",
  ribs: "Rib cage",
  back: "Upper back",
  waist: "Waist",
  hips: "Hip width",
  seat: "Glutes",
  thighs: "Thighs",
  calves: "Calves",
  neck: "Neck width",
  definition: "Definition",
};
export function sculptGroups(body) {
  return {
    Torso: [
      ...(body === "Female"
        ? ["bust", "lift", "separation"]
        : ["chest", "definition"]),
      "ribs",
      "back",
      "waist",
    ],
    "Lower body": ["hips", "seat", "thighs", "calves"],
    "Shoulders & arms": ["frame", "delts", "arms", "forearms", "neck"],
  };
}
export const physiques = {
  Female: {
    Slim: {
      frame: -14,
      arms: -10,
      waist: -18,
      ribs: -12,
      bust: -38,
      hips: -27,
      seat: -18,
      thighs: -25,
      calves: -14,
    },
    Athletic: {
      frame: 40,
      delts: 40,
      arms: 32,
      forearms: 26,
      back: 24,
      ribs: 12,
      bust: 6,
      lift: 20,
      waist: -18,
      hips: 12,
      seat: 40,
      thighs: 36,
      calves: 41,
      neck: 12,
    },
    Curvy: {
      frame: 13,
      arms: 15,
      forearms: 10,
      bust: 46,
      lift: 10,
      waist: -25,
      hips: 79,
      seat: 78,
      thighs: 84,
      calves: 42,
    },
    Hourglass: {
      frame: 26,
      delts: 8,
      arms: 14,
      forearms: 12,
      bust: 88,
      lift: 17,
      separation: -10,
      ribs: 18,
      waist: -59,
      hips: 64,
      seat: 60,
      thighs: 48,
      calves: 28,
    },
  },
  Male: {
    Slim: {
      frame: -23,
      arms: -13,
      forearms: -10,
      chest: -14,
      ribs: -20,
      back: -15,
      waist: -25,
      hips: -15,
      thighs: -18,
      calves: -9,
    },
    Athletic: {
      frame: 34,
      delts: 34,
      arms: 28,
      forearms: 27,
      chest: 37,
      ribs: 13,
      back: 27,
      waist: -24,
      definition: 42,
      neck: 22,
      seat: 15,
      thighs: 24,
      calves: 30,
    },
    Muscular: {
      frame: 66,
      delts: 65,
      arms: 64,
      forearms: 57,
      chest: 69,
      ribs: 30,
      back: 62,
      waist: -17,
      definition: 78,
      neck: 53,
      hips: 9,
      seat: 25,
      thighs: 50,
      calves: 49,
    },
    Heavyweight: {
      frame: 97,
      delts: 95,
      arms: 98,
      forearms: 95,
      chest: 97,
      ribs: 77,
      back: 94,
      waist: 42,
      definition: 63,
      neck: 98,
      hips: 16,
      seat: 47,
      thighs: 85,
      calves: 82,
    },
  },
};
export const defaultPreset = () => "Athletic";
export function sculptSettings(body, sculpt) {
  const preset =
    sculpt?.preset === undefined ? defaultPreset(body) : sculpt.preset;
  if (
    (sculpt !== undefined &&
      (!sculpt || typeof sculpt !== "object" || Array.isArray(sculpt))) ||
    typeof preset !== "string" ||
    !Object.hasOwn(physiques[body], preset) ||
    Object.keys(sculpt ?? {}).some((k) => k !== "preset" && k !== "values")
  )
    throw Error("Choose a physique for this body.");
  const values = sculpt?.values;
  if (
    values !== undefined &&
    (!values || typeof values !== "object" || Array.isArray(values))
  )
    throw Error("Invalid Sculpt values.");
  const keys = Object.values(sculptGroups(body)).flat();
  for (const [key, v] of Object.entries(values ?? {}))
    if (!keys.includes(key) || !Number.isFinite(v) || Math.abs(v) > 100)
      throw Error("Invalid Sculpt control: " + key);
  return { preset, values: { ...physiques[body][preset], ...values } };
}
