import groups from "./hairstyles.json" with { type: "json" };

export const bald = "Bald";
export const defaultScalp = "Base-Default";

export function normalizeHair(project) {
  if (project.locks?.AllHair !== "AllHair-3ca2030c14e052a4") return project;
  return { ...project, locks: { ...project.locks, AllHair: "AllHair-229" } };
}

// IDs stay valid for projects and agents. Collapse only verified copies.
const index = new Map();
for (const [slot, styles] of Object.entries(groups)) {
  for (const [group, entries] of Object.entries(styles)) {
    for (const [label, ids] of Object.entries(entries)) {
      const item = { slot, group, label, ids, order: index.size };
      for (const id of ids) index.set(id, item);
    }
  }
}
export function hairStyle(row) {
  return (
    index.get(row.id) ?? {
      slot: row.slot,
      label: row.label,
      group: "Other",
      ids: [row.id],
      order: Infinity,
    }
  );
}
// The coiled bun is a subset of Twisted bun without the extra side lock.
// Share a picker tile while preserving the exact mesh in older projects.
export function hairChoice(row) {
  const info = hairStyle(row);
  return info.ids[0] === "AllHair-d8ef7bb1655122d1"
    ? index.get("AllHair-9d94523aea539770")
    : info;
}
export function hairRack(rows, selected) {
  const found = new Map();
  for (const row of rows) {
    const info = hairChoice(row);
    const key = info.ids[0];
    if (!found.has(key) || row.id === selected ||
        (row.id === key && found.get(key).id !== selected))
      found.set(key, { ...row, ...info });
  }
  return [...found.values()].sort((a, b) => a.order - b.order);
}
const palette = [
  "Black",
  "Cool Gray",
  "Neutral Gray",
  "Warm Gray",
  "White",
  "Dark Brown",
  "Medium Brown",
  "Light Brown",
  "Blond",
  "Light Orange",
  "Berry",
  "Cool Red",
  "Red",
  "Peach",
  "Pink",
  "Orange",
  "Bright Yellow",
  "Yellow",
  "Yellow Green",
  "Lime",
  "Green",
  "Aqua",
  "Light Blue",
  "Blue",
  "Royal Blue",
  "Bluish Purple",
  "Purple",
  "Dark Purple",
  "Magenta",
];
export function hairColors(colors) {
  const rank = (x) =>
    palette.indexOf(x.label) === -1 ? Infinity : palette.indexOf(x.label);
  return [...colors].sort((a, b) => rank(a) - rank(b));
}
