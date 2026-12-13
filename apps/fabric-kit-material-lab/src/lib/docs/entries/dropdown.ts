import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "dropdown",
  title: "Dropdown menu",
  group: "Navigation",
  description: "Actions, with a submenu that opens at once.",
  files: ["components/fabricui/dropdown.tsx", "components/fabricui/dropdown.css", "lib/fabricui/dropdown-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  // its engine borrows the context menu's pointer-path test (lib/fabricui/context-menu-engine.js)
  uses: ["context-menu"],
  usage: `"use client";

import { DropdownMenu } from "@/components/fabricui/dropdown";

const ITEMS = [
  { id: "settings", text: "Settings", kbd: "⌘ ," },
  { id: "share", text: "Share", items: [{ id: "link", text: "Copy link", kbd: "⌘ L" }, { id: "email", text: "Email" }] },
  { sep: true as const },
  { id: "logout", text: "Log out", danger: true, kbd: "⇧ ⌘ Q" },
];

export function Workspace() {
  return <DropdownMenu label="Acme Studio" subLabel="Share" items={ITEMS} trigger="Acme Studio" onSelect={item => run(item.id)} />;
}`,
  props: [
    { name: "items", type: "({ id, text, icon?, kbd?, danger?, items? } | { sep: true })[]", description: "The rows. icon is the inner markup of a 24×24 stroke icon (Hugeicons <path>s); kbd a shortcut shown at the end; items a submenu (one level) that opens at once on hover; sep a line." },
    { name: "trigger", type: "ReactNode", description: "What the trigger shows, before its chevron." },
    { name: "onSelect", type: "(item) => void", description: "Called with the chosen action." },
    { name: "label", type: "string", description: "The menu's accessible name." },
    { name: "subLabel", type: "string", description: "The submenu's accessible name." },
    { name: "className", type: "string", description: "Added to the root. Takes any other <div> prop too." },
  ],
};

export default entry;
