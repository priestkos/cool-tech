import {
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  statSync,
  readdirSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fromTemplate, templates } from "./src/templates.js";
import { compose } from "./src/compose.js";
import { sculptStarter } from "./src/catalog.js";
import { wardrobeCatalog } from "./src/wardrobe.js";

const outDir = process.argv[2];
if (!outDir) {
  console.error("Usage: node curate.mjs <outLibraryDir>");
  process.exit(1);
}

const KEEP_TEMPLATES = new Set(["lumi"]);
const STARTER_MODELS = ["Yvette-Proto"];
const KEEP_MOTIONS = ["kawaii-idle-01", "studio-243"];
const EXTRA_WARDROBE = [{ slot: "AllHair", id: "AllHair-230" }];
const ESSENTIAL_WEAR = [
  "InnerBottom-001",
  "InnerBottom-Default",
  "InnerTop-005",
  "InnerTop-003",
  "Tops-007",
  "Tops-028",
  "Bottoms-003",
  "Bottoms-004",
  "Bottoms-118",
  "Shoes-007",
  "Shoes-111",
  "Shoes-118",
  "Shoes-105",
  "Onepiece-108",
  "Onepiece-101",
  "AccessoryArm-105",
  "AccessoryArm-104",
];

const libRoot = "public/library/";
const fullLib = JSON.parse(readFileSync(libRoot + "index.json", "utf8"));
const piecesFull = JSON.parse(readFileSync(libRoot + "pieces/index.json", "utf8"));
const catalog = wardrobeCatalog(piecesFull);
const catalogIds = new Set(catalog.map((r) => r.id));

const files = new Set();

async function traceCompose(recipe) {
  const load = async (f) => {
    files.add(f);
    return new Uint8Array(readFileSync(libRoot + f));
  };
  await compose(recipe, fullLib, load);
}

for (const t of templates) {
  if (!KEEP_TEMPLATES.has(t.id)) continue;
  await traceCompose(fromTemplate(t.id));
  for (const ext of ["-icon.png", "-full.webp", ".webp"]) {
    const p = `templates/${t.id}${ext}`;
    if (existsSync(libRoot + p)) files.add(p);
  }
}

for (const id of STARTER_MODELS) {
  await traceCompose(sculptStarter(id));
  for (const build of ["chibi", "sculpt", "ps2"]) {
    const thumb = `models/${build}-${id}-full.webp`;
    if (existsSync(libRoot + thumb)) files.add(thumb);
  }
}

for (const id of ESSENTIAL_WEAR) {
  const row = catalog.find((r) => r.id === id);
  if (!row) continue;
  const recipe = fromTemplate("lumi");
  if (row.slot === "AllHair") {
    recipe.locks = { AllHair: id };
  } else if (
    ["Front", "Back", "Tied", "Sideburns", "Ahoge", "Hanege", "Base"].includes(
      row.slot,
    )
  ) {
    recipe.locks = { [row.slot]: id };
  } else {
    recipe.wear = {
      InnerBottom: "InnerBottom-001",
      InnerTop: "InnerTop-005",
      Shoes: "Shoes-007",
      [row.slot]: id,
    };
  }
  try {
    await traceCompose(recipe);
  } catch (e) {
    console.warn("essential", id, e.message);
  }
}

for (const { slot, id } of EXTRA_WARDROBE) {
  if (!catalogIds.has(id)) continue;
  const recipe = fromTemplate("lumi");
  if (slot === "AllHair") recipe.locks = { AllHair: id };
  else recipe.wear = { ...recipe.wear, [slot]: id };
  try {
    await traceCompose(recipe);
  } catch (e) {
    console.warn("wardrobe", id, e.message);
  }
}

for (const s of fullLib.skins) {
  files.add(s.face);
  files.add(s.body);
}
for (const h of fullLib.hair) {
  if (h.file) files.add(h.file);
  if (h.cel) files.add(h.cel);
}
for (const b of [101, 110, 126, 133, 145, 151, 115]) {
  const p = `features/brow-${b}.png`;
  if (existsSync(libRoot + p)) files.add(p);
}
for (const iris of ["Ella", "Raya", "Samira", "Rimor", "Astrid", "Yvette"]) {
  files.add(`features/iris-${iris}.png`);
}

const motionFull = JSON.parse(readFileSync(libRoot + "motion/index.json", "utf8"));
const curatedMotion = motionFull.filter((m) => KEEP_MOTIONS.includes(m.id));
for (const m of curatedMotion) files.add(`motion/${m.id}.bin`);

files.add("index.json");
files.add("pieces/index.json");
files.add("motion/index.json");

mkdirSync(outDir, { recursive: true });
const missing = [];
for (const rel of [...files].sort()) {
  if (rel === "index.json" || rel.endsWith("/index.json")) continue;
  const src = libRoot + rel;
  const dest = join(outDir, rel);
  if (!existsSync(src)) {
    missing.push(rel);
    continue;
  }
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest);
}

const essentialSet = new Set(ESSENTIAL_WEAR);
const keepPieceRows = piecesFull.filter(
  (row) =>
    essentialSet.has(row.id) ||
    [...files].some((f) => f.includes(row.id)),
);

const usedBases = new Set(["Raya", "Yvette-Proto"]);
const FEMALE_PHYSIQUE_PREVIEWS = [
  "Slim",
  "Athletic",
  "Curvy",
  "Hourglass",
];
const curatedRigs = {};
for (const [id, rig] of Object.entries(fullLib.rigs)) {
  if (usedBases.has(id)) curatedRigs[id] = rig;
}

const curatedLib = {
  ...fullLib,
  items: [],
  rigs: curatedRigs,
};

for (const preset of FEMALE_PHYSIQUE_PREVIEWS) {
  const rel = `models/sculpt-Female-${preset}.webp`;
  if (existsSync(libRoot + rel)) files.add(rel);
}
for (const row of keepPieceRows) {
  const rel = `pieces/${row.id}.webp`;
  if (existsSync(libRoot + rel)) files.add(rel);
  const maleRel = `pieces/${row.id}-male.webp`;
  if (existsSync(libRoot + maleRel)) files.add(maleRel);
}
for (const id of usedBases) {
  const rel = `pieces/${id}.webp`;
  if (existsSync(libRoot + rel)) files.add(rel);
}
for (const portrait of ["chibi-portrait.webp", "ps2-portrait.webp", "sculpt-portrait.webp"]) {
  const rel = `models/${portrait}`;
  if (existsSync(libRoot + rel)) files.add(rel);
}

// Re-copy preview assets that were added after the first pass.
for (const rel of [...files].sort()) {
  if (rel === "index.json" || rel.endsWith("/index.json")) continue;
  const src = libRoot + rel;
  const dest = join(outDir, rel);
  if (!existsSync(src)) continue;
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest);
}

writeFileSync(join(outDir, "index.json"), JSON.stringify(curatedLib));
writeFileSync(join(outDir, "pieces/index.json"), JSON.stringify(keepPieceRows));
writeFileSync(join(outDir, "motion/index.json"), JSON.stringify(curatedMotion));

if (missing.length) {
  console.error("Missing", missing.length, missing.slice(0, 20));
  process.exit(1);
}

let bytes = 0;
let count = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else {
      bytes += st.size;
      count++;
    }
  }
}
walk(outDir);
console.log(
  JSON.stringify(
    { files: count, mb: (bytes / (1024 * 1024)).toFixed(2), traced: files.size },
    null,
    2,
  ),
);