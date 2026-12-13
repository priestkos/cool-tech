import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "sortable",
  title: "Sortable list",
  group: "Display",
  description: "Pick a row up and drag it. It moves like fabric.",
  files: ["components/fabricui/sortable.tsx", "components/fabricui/sortable.css", "lib/fabricui/sortable-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import { SortableList } from "@/components/fabricui/sortable";

const TASKS = [
  { title: "Write the announcement", meta: "Mon" },
  { title: "Record the demo video", meta: "Tue" },
  { title: "Update the pricing page", meta: "Wed" },
];

export function Launch() {
  return <SortableList items={TASKS} onOrderChange={items => save(items)} />;
}`,
  props: [
    { name: "items", type: "{ title: string; meta?: ReactNode }[]", description: "The rows, in their starting order. Read when the list mounts; from then on it keeps its own order." },
    { name: "onOrderChange", type: "(items) => void", description: "Called with the items in their new order after a row is moved (by dragging its grip, or with the arrow keys)." },
    { name: "className", type: "string", description: "Added to the list." },
  ],
};

export default entry;
