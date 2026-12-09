import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "hold-to-delete",
  title: "Hold to delete",
  group: "Inputs",
  description: "Hold to confirm: a cloth is drawn over the row, or across the button.",
  files: [
    "components/fabricui/hold-to-delete.tsx",
    "components/fabricui/hold-to-delete.css",
    "lib/fabricui/holddelete.js",
    "lib/fabricui/holdbutton.js",
  ],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-sheet.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import { HoldToDelete, HoldButton } from "@/components/fabricui/hold-to-delete";

const FILES = [
  { name: "Q4 report.pdf", meta: "2.4 MB · Edited 2h ago" },
  { name: "Brand assets.zip", meta: "18 MB · Edited yesterday" },
];

export function Files() {
  return <HoldToDelete items={FILES} onDelete={file => removeFile(file.name)} onUndo={file => restoreFile(file.name)} />;
}

export function DeleteAccount() {
  return <HoldButton label="Hold to delete" doneLabel="Deleted" onConfirm={deleteAccount} />;
}`,
  props: [
    { name: "items", type: "{ name: string; meta?: ReactNode; icon?: ReactNode }[]", description: "The rows. Read when the list mounts; give it a new key to start over with other rows." },
    { name: "onDelete", type: "(item, index) => void", description: "Called when a row's hold completes. The row shows \"Deleted … Undo\" until it closes up." },
    { name: "onUndo", type: "(item, index) => void", description: "Called when a deleted row's Undo is pressed." },
    { name: "onEmpty", type: "() => void", description: "Called once the last row has closed up." },
    { name: "emptyText", type: "ReactNode", default: "\"All files deleted\"", description: "Shown when every row is gone." },
    { name: "ref", type: "{ restore: () => void }", description: "restore() puts every original row back, one after another." },
    { name: "HoldButton", type: "component", description: "A single button that fills with cloth while held. Props: label (\"Hold to delete\"), doneLabel (\"Deleted\"), onConfirm, and any <button> prop." },
  ],
};

export default entry;
