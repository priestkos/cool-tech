import { project } from "./catalog.js";
import { bodyKeys } from "./physiques.js";

const templatePhysiques = {
  momo: "Slim",
  pip: "Athletic",
  nox: "Athletic",
  roan: "Athletic",
  mika: "Slim",
  elio: "Athletic",
  akane: "Curvy",
  ren: "Slim",
  lumi: "Slim",
  ciel: "Muscular",
  dahlia: "Athletic",
  zephyr: "Athletic",
};
const allTemplates = [
  {
    id: "mika",
    name: "Mika",
    background: "#e4ba9d",
    recipe: {
      base: "Ella",
      tone: 11,
      hair: "Medium Brown",
      locks: {
        AllHair: "AllHair-230",
      },
      iris: "Samira",
      eyeColor: "#855831",
      brow: 110,
      wear: {
        InnerBottom: "InnerBottom-001",
        InnerTop: "InnerTop-005",
        Tops: "Tops-007",
        Bottoms: "Bottoms-004",
        Shoes: "Shoes-007",
      },
      values: {
        eyeSize: 9,
        tilt: -7,
        jaw: -6,
        hairVolume: 12,
      },
    },
  },
  {
    id: "elio",
    name: "Elio",
    background: "#99bbbf",
    recipe: {
      base: "Rimor",
      tone: 18,
      hair: "Black",
      locks: {
        AllHair: "AllHair-231",
      },
      iris: "Rimor",
      eyeColor: "#568476",
      brow: 151,
      wear: {
        InnerBottom: "InnerBottom-Default",
        Tops: "Tops-001",
        Bottoms: "Bottoms-001",
        Shoes: "Shoes-007",
      },
      values: {
        eyeSize: -8,
        browHeight: -9,
        jaw: 12,
        shoulders: 19,
        hairVolume: 15,
      },
    },
  },
  {
    id: "akane",
    name: "Akane",
    background: "#e88262",
    recipe: {
      base: "Yvette-Proto",
      tone: 10,
      hair: "Black",
      locks: {
        AllHair: "AllHair-235",
      },
      iris: "Raya",
      eyeColor: "#e7843a",
      brow: 145,
      wear: {
        InnerBottom: "InnerBottom-001",
        InnerTop: "InnerTop-005",
        Onepiece: "Onepiece-105",
        Shoes: "Shoes-111",
      },
      values: {
        eyeSize: 22,
        tilt: 39,
        jaw: -28,
        chin: 13,
        browAngle: 23,
        hairVolume: 24,
        waist: -20,
        hips: 18,
      },
    },
  },
  {
    id: "ren",
    name: "Ren",
    background: "#a49bd7",
    recipe: {
      base: "Tio",
      tone: 17,
      hair: "Black",
      locks: {
        AllHair: "AllHair-232",
      },
      iris: "Astrid",
      eyeColor: "#e89f59",
      brow: 126,
      wear: {
        InnerBottom: "InnerBottom-Default",
        Onepiece: "Onepiece-101",
        Shoes: "Shoes-105",
      },
      values: {
        browHeight: -25,
        browAngle: -29,
        eyeSize: -26,
        tilt: 32,
        jaw: -23,
        chin: 33,
        shoulders: 10,
        hairLength: 16,
      },
    },
  },
  {
    id: "lumi",
    name: "Lumi",
    background: "#8ecbb8",
    recipe: {
      base: "Raya",
      tone: 19,
      hair: "Pink",
      locks: {
        AllHair: "AllHair-246",
      },
      iris: "Ella",
      eyeColor: "#2aa184",
      brow: 133,
      wear: {
        InnerBottom: "InnerBottom-001",
        InnerTop: "InnerTop-005",
        Onepiece: "Onepiece-108",
        Shoes: "Shoes-118",
        AccessoryArm: "AccessoryArm-105",
      },
      values: {
        tilt: -18,
        eyeSize: 21,
        mouth: -9,
        jaw: -18,
        hips: 14,
        hairVolume: 25,
        hairLength: 28,
      },
    },
  },
  {
    id: "ciel",
    name: "Ciel",
    background: "#88b7ea",
    recipe: {
      base: "Tio",
      tone: 7,
      hair: "Blond",
      locks: {
        AllHair: "AllHair-251",
      },
      iris: "Rimor",
      eyeColor: "#376bdf",
      brow: 101,
      wear: {
        InnerBottom: "InnerBottom-Default",
        Tops: "Tops-154",
        Bottoms: "Bottoms-147",
        Shoes: "Shoes-007",
      },
      values: {
        eyeSize: -9,
        spacing: 15,
        browHeight: -36,
        tilt: 27,
        jaw: 33,
        shoulders: 56,
        waist: -10,
        hairLength: -12,
      },
      tints: {
        "Shoes-007.0": "#271c24",
      },
    },
  },
  {
    id: "dahlia",
    name: "Dahlia",
    background: "#bd87ae",
    recipe: {
      base: "Samira",
      tone: 26,
      hair: "Cool Red",
      locks: {
        AllHair: "AllHair-229",
      },
      iris: "Yvette",
      eyeColor: "#86c3f9",
      brow: 115,
      wear: {
        InnerBottom: "InnerBottom-001",
        InnerTop: "InnerTop-005",
        Tops: "Tops-028",
        Bottoms: "Bottoms-143",
        Shoes: "Shoes-012",
        AccessoryNeck: "AccessoryNeck-120",
        AccessoryArm: "AccessoryArm-111",
      },
      values: {
        eyeSize: -19,
        tilt: 43,
        spacing: 9,
        browAngle: 24,
        chin: 20,
        waist: -24,
        hips: 5,
        hairLength: 21,
        hairVolume: 12,
      },
    },
  },
  {
    id: "zephyr",
    name: "Zephyr",
    background: "#6aa8bc",
    recipe: {
      base: "Rimor",
      tone: 29,
      hair: "White",
      locks: {
        AllHair: "AllHair-79e95dc780163479",
      },
      iris: "Rimor",
      eyeColor: "#45bcba",
      brow: 153,
      wear: {
        InnerBottom: "InnerBottom-Default",
        Tops: "Tops-153c3ae7055ec2e0",
        Bottoms: "Bottoms-118",
        Shoes: "Shoes-Default",
        AccessoryNeck: "AccessoryNeck-119",
        InnerTop: "InnerTop-003",
      },
      values: {
        eyeSize: -17,
        spacing: 19,
        tilt: 27,
        browAngle: 31,
        shoulders: 52,
        jaw: 33,
        mouth: 17,
        hairVolume: 52,
      },
      tints: {
        "InnerTop-003.layer": "#f4f2ec",
      },
    },
  },
  {
    id: "momo",
    name: "Momo",
    background: "#fcc1a0",
    recipe: {
      build: "Chibi",
      base: "Ella",
      tone: 12,
      hair: "Pink",
      locks: { AllHair: "AllHair-227" },
      iris: "Raya",
      eyeColor: "#b23954",
      brow: 110,
      facePaint: "stars",
      wear: {
        InnerBottom: "InnerBottom-001",
        InnerTop: "InnerTop-005",
        Onepiece: "Onepiece-116",
        Shoes: "Shoes-113",
        Socks: "Socks-007",
      },
      values: { eyeSize: 20, tilt: -14, jaw: 7, hairVolume: 14 },
    },
  },
  {
    id: "pip",
    name: "Pip",
    background: "#92d5be",
    recipe: {
      build: "Chibi",
      base: "Rimor",
      tone: 23,
      hair: "Light Orange",
      locks: { AllHair: "AllHair-221" },
      iris: "Samira",
      eyeColor: "#17867b",
      brow: 151,
      facePaint: "bandage",
      wear: {
        InnerBottom: "InnerBottom-Default",
        InnerTop: "InnerTop-003",
        Tops: "Tops-009",
        Bottoms: "Bottoms-120",
        Shoes: "Shoes-011",
      },
      tints: {
        "Tops-009.0": "#158b8d",
        "Bottoms-120.0": "#263356",
        "Shoes-011.0": "#da6832",
      },
      values: { eyeSize: 12, tilt: 19, browAngle: 22, hairVolume: 16 },
    },
  },
  {
    id: "nox",
    name: "Nox",
    background: "#94859f",
    recipe: {
      build: "PS2",
      base: "Samira",
      tone: 23,
      hair: "Black",
      locks: { AllHair: "AllHair-222" },
      iris: "Yvette",
      eyeColor: "#9878c0",
      brow: 115,
      lip: "#a13d57",
      earrings: "large",
      wear: {
        InnerBottom: "InnerBottom-001",
        InnerTop: "InnerTop-005",
        Tops: "Tops-028",
        Bottoms: "Bottoms-143",
        Shoes: "Shoes-012",
        AccessoryNeck: "AccessoryNeck-120",
        AccessoryArm: "AccessoryArm-111",
      },
      tints: {
        "AccessoryNeck-120.0": "#b5b5da",
        "Bottoms-143.1": "#403957",
        "Tops-028.0": "#231e30",
      },
      values: {
        eyeSize: -38,
        tilt: 29,
        browHeight: -12,
        hairVolume: 15,
        chin: 20,
        waist: -24,
        hips: 5,
      },
    },
  },
  {
    id: "roan",
    name: "Roan",
    background: "#7291ac",
    recipe: {
      build: "PS2",
      base: "Tio",
      tone: 18,
      hair: "Cool Gray",
      locks: { AllHair: "AllHair-254" },
      iris: "Rimor",
      eyeColor: "#c47939",
      brow: 153,
      earrings: "stud",
      facePaint: "brow",
      wear: {
        InnerBottom: "InnerBottom-Default",
        InnerTop: "InnerTop-003",
        Tops: "Tops-120",
        Bottoms: "Bottoms-118",
        Shoes: "Shoes-116",
      },
      tints: { "Tops-120.0": "#963b31", "Bottoms-118.0": "#27324c" },
      values: {
        eyeSize: -34,
        jaw: 28,
        tilt: 19,
        browAngle: 30,
        browHeight: -9,
        hairVolume: 22,
      },
    },
  },
];
/** Slim lab subset: flagship Lumi template only (full upstream has 12). */
export const templates = allTemplates.filter((t) => t.id === "lumi");
export function fromTemplate(id) {
  const item = templates.find((x) => x.id === id);
  if (!item) throw Error("Unknown template: " + id);
  const values = {};
  for (const k of bodyKeys) {
    const value = item.recipe.values[k];
    if (value !== undefined) values[k === "shoulders" ? "frame" : k] = value;
  }
  return {
    ...project(item.recipe.base),
    ...structuredClone(item.recipe),
    rigPreset: id,
    sculpt: { preset: templatePhysiques[id], values },
    name: item.name,
  };
}

export function matchingTemplate(p) {
  if (!p.locks?.AllHair || Object.keys(p.textures).length) return;
  const item = templates.find(
    (t) => t.recipe.locks.AllHair === p.locks.AllHair,
  );
  if (!item) return;
  const reference = fromTemplate(item.id);
  reference.name = p.name;
  return JSON.stringify(p) === JSON.stringify(reference) ? item.id : undefined;
}
