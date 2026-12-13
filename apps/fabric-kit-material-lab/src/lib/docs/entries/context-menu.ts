import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "context-menu",
  title: "Context menu",
  group: "Navigation",
  description: "Right-click for actions. It drops from the pointer like cloth.",
  files: ["components/fabricui/context-menu.tsx", "components/fabricui/context-menu.css", "lib/fabricui/context-menu-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import { ContextMenu } from "@/components/fabricui/context-menu";

const ITEMS = [
  { id: "open", text: "Open", kbd: "⌘ O" },
  { id: "rename", text: "Rename", kbd: "↵" },
  { id: "share", text: "Share", items: [{ id: "link", text: "Copy link" }, { id: "email", text: "Email" }] },
  { sep: true as const },
  { id: "trash", text: "Move to trash", danger: true },
];

export function Files({ files }: { files: string[] }) {
  return (
    <ContextMenu label="File" items={ITEMS} selector=".file" onSelect={(item, el) => run(item.id, el.dataset.name)}>
      <ul>{files.map(f => <li className="file" tabIndex={0} data-name={f} key={f}>{f}</li>)}</ul>
    </ContextMenu>
  );
}`,
  props: [
    { name: "items", type: "({ id, text, icon?, kbd?, danger?, disabled?, checked?, items? } | { sep: true } | { group: string })[]", description: "The rows. icon is the inner markup of a 24×24 stroke icon (Hugeicons <path>s); kbd a shortcut shown at the end; checked makes it a toggle; items a submenu (one level); sep a line; group a small heading." },
    { name: "children", type: "ReactElement", description: "The area right-clicks open it on: one element, given a ref, with nothing wrapped round it. A long press opens it on touch; Shift+F10 or the Menu key from the keyboard." },
    { name: "selector", type: "string", description: "Open only on elements matching this inside the area (\".file\", \"tr\"). Leave out to open on the area itself." },
    { name: "ignore", type: "string", description: "Never open on elements matching this (another menu's targets, so two menus can share an area)." },
    { name: "onSelect", type: "(item, target: HTMLElement) => void", description: "Called with the chosen action (a toggle arrives already flipped) and the element it was opened on." },
    { name: "onOpen", type: "(target, menu) => void", description: "Called as it opens: the last chance to change items with menu.set(id, { … })." },
    { name: "label", type: "string", default: "\"Actions\"", description: "The menu's accessible name." },
    { name: "menuRef", type: "Ref", description: "The running menu, to call set(id, { … }) on or read items from." },
  ],
};

export default entry;
