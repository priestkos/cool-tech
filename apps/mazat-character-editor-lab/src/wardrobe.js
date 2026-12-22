import names from "./wardrobe.json" with { type: "json" };

// Assign by cut, not by the character wearing the item. The library also
// has a few identical custom copies of the original painted base layers.
const cuts = {
  "InnerBottom-001": "Female",
  "InnerBottom-Default": "Male",
  "InnerBottom-Initial_001": "Both",
  "InnerBottom-6033165bcaaed190": "Both",
  "InnerBottom-c68071e856b5a4b9": "Both",
  "InnerTop-003": "Both",
  "InnerTop-Initial_010": "Both",
};
export function fitFor(row) {
  return cuts[row.id] ?? (row.slot === "InnerTop" ? "Female" : "Both");
}
export function fits(row, body) {
  return !body || fitFor(row) === "Both" || fitFor(row) === body;
}
// Preserve aliases in recipes and MCP results. In a base-layer rack show
// each painted texture once, prioritizing any saved selection.
export function rackEntries(catalog, slot, body, selected) {
  const items = catalog.filter(
    (x) =>
      x.slot === slot && (x.id === selected || (!x.hidden && fits(x, body))),
  );
  if (
    !items.some((x) => x.family) &&
    slot !== "InnerTop" &&
    slot !== "InnerBottom"
  )
    return items;
  const seen = new Map();
  for (const x of items) {
    const key =
      x.family ??
      (slot === "InnerTop" || slot === "InnerBottom"
        ? JSON.stringify([x.layers, x.parts.map((p) => [p.map, p.Astrid.n])])
        : x.id);
    if (!seen.has(key) || x.id === selected) seen.set(key, x);
  }
  const rows = [...seen.values()];
  if (slot === "Tops" || slot === "Bottoms")
    rows.sort((a, b) => rank(a) - rank(b));
  return rows;
}
const corset = "Tops-26c1db2e2c035ca5";
const outfits = new Set([
  corset,
  "Bottoms-a51cc1ab976aeefe",
  "Bottoms-3fd6e094d679c1f4",
  "Tops-b371e09134f7b906",
  "Tops-376927783a253a9f",
  "Tops-209fe551dbc15c9f",
  "Tops-Initial_060",
  "Tops-Initial_062",
  "Tops-Initial_063",
  "Tops-Initial_070",
  "Tops-Initial_080",
]);
// Older projects can have the full leather set in Tops with a second
// skirt and belt underneath. Both finishes contain the same lower mesh.
export function normalizeOutfit(p) {
  const wear = p.wear;
  const leather =
    wear?.Tops === corset || wear?.Tops === "Tops-a853f872f136a357";
  const retired = [
    "Bottoms-129",
    "Bottoms-8390ec170bdb1a5f",
    "Bottoms-6d81d3b239f42e39",
    "Bottoms-17d140e5e23743cf",
  ].includes(wear?.Bottoms);
  const robe = ["Tops-6742d2ec49e19676", "Tops-80d0c92afccac01a"].find(
    (id) => id === wear?.Tops || id === wear?.Onepiece,
  );
  if (!leather && !retired && !robe) return p;
  const { Tops, Bottoms, AccessoryWaist, ...rest } = wear;
  const removed = leather
    ? [Bottoms, AccessoryWaist]
    : [robe, retired && Bottoms].filter(Boolean);
  const keep = (map) =>
    Object.fromEntries(
      Object.entries(map ?? {}).filter(
        ([key]) => !removed.some((id) => id && key.startsWith(id + ".")),
      ),
    );
  const next = leather ? { ...rest, Onepiece: Tops } : { ...wear };
  if (retired && !leather) next.Bottoms = "Bottoms-104";
  if (robe) {
    delete next.Onepiece;
    next.Tops = "Tops-001";
    next.Bottoms ??= "Bottoms-118";
  }
  return {
    ...p,
    wear: next,
    tints: keep(p.tints),
    textures: keep(p.textures),
  };
}
const pleated = "InnerTop-580d85ee055628fe";
const hidden = new Set([
  pleated,
  "Tops-376927783a253a9f",
  "AccessoryArm-7c67bfa2b16464a8",
]);

// The library filenames are stable IDs. Decode old slot names separately
// from the catalog so old recipes can still be composed without migration.
export function wardrobeCatalog(raw) {
  const rows = raw.map((r) => {
    if (!r.parts) return r;
    const cut = r.family ?? r.id;
    const slot = outfits.has(cut)
      ? "Onepiece"
      : cut === "Bottoms-d273f9f381ebe19d"
        ? "AccessoryWaist"
        : r.slot;
    return {
      ...r,
      slot,
      hidden: hidden.has(cut),
      ...(slot !== r.slot ? { legacySlot: r.slot } : {}),
      // The source mask cuts out the entire upper arm even though the
      // leather shoulder pieces are sleeveless. Keep the body intact.
      ...(cut === corset ? { mask: [], lined: true } : {}),
    };
  });
  const source = raw.find((r) => r.id === pleated);
  if (source)
    for (const [slot, part, label] of [
      ["Tops", 0, "Pleated set top"],
      ["Bottoms", 2, "Cream pleated skirt"],
      ["AccessoryArm", 0, "Leather cuffs"],
      ["AccessoryLeg", 1, "Leather thigh strap"],
    ]) {
      const id = slot + "-Pleated";
      const dye = source.dyes?.find((d) => d.key === source.id + "." + part);
      rows.push({
        id,
        slot,
        label,
        mask: [],
        layers: [],
        parts: [source.parts[part]],
        dyes: [{ key: id + ".0", color: dye?.color }],
      });
    }
  return rows;
}
function rank(row) {
  const name = cutName(row);
  const groups =
    row.slot === "Bottoms"
      ? [
          /jean/i,
          /trouser|pant|slack|chino|capri|breech/i,
          /short|cutoff|bloomer/i,
          /skirt/i,
          /legging/i,
        ]
      : [
          /tee|t-shirt/i,
          /halter|crop top|corset|set top/i,
          /blouse/i,
          /shirt/i,
          /sweater|knit|vest|pullover|cardigan/i,
          /hoodie/i,
          /blazer/i,
          /jacket|bomber|bolero|racing/i,
          /coat|mantle/i,
          /tunic/i,
        ];
  const i = groups.findIndex((re) => re.test(name));
  return i < 0 ? groups.length : i;
}
export const channelNames = ["Primary", "Secondary", "Tertiary"];
const cutNames = {
  "AccessoryArm-104": "Sport gloves",
  "AccessoryNeck-104": "Ribbon bow",
  "AccessoryNeck-105": "Cravat",
  "AccessoryNeck-112": "String bow",
  "AccessoryNeck-114": "Necktie",
  "Bottoms-006": "Cutoff shorts",
  "Bottoms-117": "Sailor shorts",
  "Bottoms-120": "Track pants",
  "Bottoms-Preset_F": "Cuffed shorts",
  "InnerBottom-Initial_001": "Boxers",
  "InnerTop-001": "Strapless top",
  "InnerTop-Initial_001": "Bustier",
  "Onepiece-001": "Café dress",
  "Onepiece-006": "Collared dress",
  "Onepiece-008": "School dress",
  "Onepiece-011": "Sundress",
  "Shoes-Initial_060": "Platform boots",
  "Shoes-116": "Sport boots",
  "Shoes-122": "Guard boots",
  "Socks-001": "Tights",
  "Socks-004": "Thigh highs",
  "Socks-007": "Crew socks",
  "Socks-010": "Knee socks",
  "Tops-111": "Long sleeve sweater vest",
  "Tops-152": "Moto jacket",
  "Bottoms-a51cc1ab976aeefe": "Day dress",
  "Bottoms-3fd6e094d679c1f4": "Layered day dress",
  "Tops-376927783a253a9f": "Mage coat",
  "Shoes-f09056196a22e5ed": "Travel boots",
  "Tops-153c3ae7055ec2e0": "Cropped jacket",
  "Tops-26c1db2e2c035ca5": "Leather corset set",
  "Shoes-85936276173998c4": "Leather boots",
  "InnerTop-580d85ee055628fe": "Pleated set",
  "Tops-115126bfcfd4b272": "Solar racing jersey",
  "Tops-b371e09134f7b906": "Travel coat",
  "AccessoryArm-7c67bfa2b16464a8": "Arm set",
  "Bottoms-d273f9f381ebe19d": "Utility belt",
  "Tops-001": "T-shirt",
  "Tops-009": "Hoodie",
  "Tops-019": "Button-up shirt",
  "Tops-024": "Hibiscus shirt",
  "Tops-104": "Knit vest",
  "Tops-120": "Track jacket",
  "Shoes-001": "Court sneakers",
  "Shoes-007": "Low sneakers",
  "Shoes-011": "High tops",
  "Shoes-016": "Strap sandals",
  "Shoes-019": "Platforms",
  "Shoes-022": "Cork sandals",
  "Shoes-025": "Loafers",
  "Bottoms-001": "Chinos",
  "Bottoms-104": "Pleated skirt",
  "Bottoms-105": "Slim jeans",
  "Bottoms-123": "Cycling shorts",
  "Bottoms-126": "Gym shorts",
};
export function dyeOptions(row) {
  return (row.dyes ?? []).map((d, i) => ({
    ...d,
    label: channelNames[i] ?? surfaces(row).find((m) => m.key === d.key)?.label,
  }));
}
export function cutName(row) {
  return cutNames[row.family] ?? garmentName(row);
}
export function finishes(catalog, row, body) {
  if (!row?.family) return row ? [row] : [];
  const distinct = new Map();
  for (const x of catalog) {
    if (
      x.family !== row.family ||
      !fits(x, body) ||
      (x.hidden && x.id !== row.id)
    )
      continue;
    const key = JSON.stringify([x.parts.map((p) => p.map), x.layers]);
    if (!distinct.has(key) || row.id === x.id) distinct.set(key, x);
  }
  return [...distinct.values()];
}
export function materialKeys(row) {
  return [
    ...surfaces(row).map((m) => m.key),
    ...(row.dyes ?? []).map((d) => d.key),
  ];
}
export function garmentName(row) {
  return names[row.id]?.[0] ?? row.label;
}
// Piece IDs and keys remain stable when the order of wear changes.
export function surfaces(row) {
  const label = garmentName(row);
  return row.parts
    .map((_, i) => {
      const part =
        names[row.id]?.[i + 1] ??
        (row.parts.length > 1 ? "Panel " + (i + 1) : "");
      return {
        key: row.id + "." + i,
        label: part ? label + " · " + part : label,
        slot: row.slot,
      };
    })
    .concat(
      row.layers.length
        ? [
            {
              key: row.id + ".layer",
              label: label + (row.parts.length ? " · Base layer" : ""),
              slot: row.slot,
              layer: true,
            },
          ]
        : [],
    );
}
export function activeMaterials(p, catalog) {
  return Object.values(p.wear || {}).flatMap((id) => {
    const row = catalog.find((r) => r.id === id);
    return row?.parts ? surfaces(row) : [];
  });
}
const stockNames = {
  Ella: ["Lace-up boots", "Redline jacket", "Utility shorts"],
  Rimor: [
    "Boots",
    "Boot straps",
    "Hood",
    "Travel coat",
    "Inner robe",
    "Draped skirt",
  ],
  Astrid: [
    "Scarf",
    "Pleated skirt",
    "Boots",
    "Leg straps",
    "Side clasps",
    "Stockings",
    "Boot cuffs",
    "Camisole",
    "Cropped jacket",
    "Ribbon",
    "Utility belt",
    "Waist trim",
    "Petticoat",
  ],
  "Yvette-Proto": ["Racing jersey", "Pleated racing skirt", "Racing boots"],
  Raya: [
    "Lace-up boots",
    "Belted pullover",
    "Shorts",
    "Shorts trim",
    "Boot bows",
  ],
  Samira: [
    "Puff sleeve blouse",
    null,
    "Leather bodice",
    "Boots",
    "Wrist guards",
    "Utility belt",
    "Waist trim",
    "Pleated skirt",
  ],
  Tio: ["Chinos", "Sneakers", "Island shirt"],
};
export function materialTitle(m, outfit) {
  if (m.fabric) return m.fabric.label;
  const name = stockNames[outfit]?.[m.i - (outfit === "Samira" ? 8 : 9)];
  return (
    name ||
    m.name
      .replace(/^N\d+_(?:\d+_)+/, "")
      .split(" (")[0]
      .replace(/ _CLOTH$/, "")
      .replaceAll("_", " ")
  );
}
export const fabrics = {
  Ink: "#13141b",
  Charcoal: "#262837",
  Graphite: "#444656",
  Slate: "#746c78",
  Stone: "#a49fa8",
  Silver: "#caced6",
  Ivory: "#f5f4ec",
  Espresso: "#38232a",
  Cocoa: "#6f443a",
  Chestnut: "#9f5c40",
  Caramel: "#bd8556",
  Sand: "#e2c196",
  Cream: "#fff1d3",
  White: "#ffffff",
  Wine: "#541935",
  Garnet: "#8f2034",
  Scarlet: "#bd2635",
  Poppy: "#dd515d",
  Coral: "#fa766a",
  Salmon: "#ffa899",
  Blush: "#ffdbd2",
  Aubergine: "#482343",
  Berry: "#9a3662",
  Fuchsia: "#d64491",
  Rose: "#cb80aa",
  Orchid: "#e6a0d1",
  Peony: "#ffc1d9",
  Petal: "#ffe1f0",
  Plum: "#362551",
  Grape: "#613c83",
  Violet: "#7854a9",
  Iris: "#8564df",
  Lilac: "#b69bea",
  Lavender: "#d5c1f3",
  Mist: "#ebe4ff",
  Midnight: "#152641",
  Navy: "#203f74",
  Denim: "#3f6092",
  Cobalt: "#3c6ce2",
  Azure: "#669ff2",
  Sky: "#9fcdfa",
  Ice: "#d5ebff",
  Lagoon: "#103d47",
  Teal: "#17656d",
  Ocean: "#238b9c",
  Lake: "#61a7bc",
  Aqua: "#59d3d6",
  Seafoam: "#a3ebdf",
  Frost: "#dafaf1",
  Pine: "#133c34",
  Forest: "#24593f",
  Jade: "#3a8069",
  Emerald: "#33af7e",
  Sage: "#90b49b",
  Mint: "#a4e8bb",
  Pistachio: "#dcf6bd",
  Olive: "#55632f",
  Moss: "#789049",
  Citron: "#ccdc58",
  Lemon: "#ffe775",
  Honey: "#f1ba45",
  Amber: "#d78443",
  Tangerine: "#f56b29",
};

// Applied when a garment is first picked. Recipes save normal editable
// tints, so clearing them restores the undyed fabric and old looks stay intact.
const finishesByCut = {
  Tops: {
    "030": "Lake",
    "031": "Jade",
    "032": "Rose",
    "033": "Slate",
    "040": "Poppy",
    "050": "Denim",
    "051": "Pine",
    "052": "Caramel",
    "060": "Ocean",
    "061": "Chestnut",
    "062": "Wine",
    "063": "Teal",
    "070": "Plum",
    "071": "Sage",
    "080": "Navy",
    1001: "Graphite",
    1002: "Lilac",
    1003: "Amber",
  },
  Bottoms: {
    "010": "Denim",
    "011": "Olive",
    "012": "Azure",
    "020": "Charcoal",
    "040": "Aubergine",
    "041": "Cocoa",
    "042": "Teal",
    "043": "Garnet",
    "050": "Lake",
    "060": "Wine",
    "070": "Sage",
    "080": "Midnight",
    1001: "Rose",
    1002: "Plum",
  },
  Onepiece: {
    "010": "Berry",
    "011": "Jade",
    "012": "Amber",
    "020": "Midnight",
    "021": "Scarlet",
    "022": "Grape",
    "030": "Rose",
    "040": "Ocean",
    1001: "Charcoal",
    1002: "Denim",
  },
  Outerwear: {
    "010": "Caramel",
    "011": "Ice",
    "012": "Graphite",
    "013": "Jade",
    "014": "Lilac",
    "015": "Scarlet",
  },
  AccessoryArm: { 1001: "Sand", 1002: "Lilac", 1003: "Denim" },
};
const palettes = {
  "Bottoms-a51cc1ab976aeefe": ["Sky", "Navy", "Ice"],
  "Bottoms-3fd6e094d679c1f4": ["Wine", "Rose", "Ivory", "Cream"],
  "Tops-140": ["Peony"],
  "Tops-141": ["Lavender"],
  "Tops-158": ["Ice", "Navy"],
  "Tops-Initial_1002": ["Lilac", "Mist"],
  "Onepiece-Initial_1002": ["Denim", "Sky"],
  "AccessoryArm-Initial_1001": ["Cocoa", "Petal"],
  "AccessoryArm-Initial_1003": ["Denim", "Ivory"],
};
export function defaultTints(row) {
  if (!row) return {};
  const [type, number] = row.id.split("-Initial_");
  const palette = palettes[row.id] ?? [finishesByCut[type]?.[number]];
  return Object.fromEntries(
    surfaces(row).flatMap(({ key }, i) =>
      palette[i] ? [[key, fabrics[palette[i]]]] : [],
    ),
  );
}
export function tintAll(p, row, materials, value) {
  for (const key of materialKeys(row)) delete p.tints[key];
  for (const m of materials) {
    if (m.index) delete p.tints[m.index];
    if (value) p.tints[m.key] = value;
  }
}
