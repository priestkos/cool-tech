import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "scrubber",
  title: "Scrubber",
  group: "Navigation",
  description: "A rail of threads that swell under the pointer; each item's card drops in as cloth.",
  files: ["components/fabricui/scrubber.tsx", "components/fabricui/scrubber.css", "lib/fabricui/scrubber-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import * as React from "react";
import { Scrubber } from "@/components/fabricui/scrubber";

const messages = [
  { id: "1", title: "Kick-off: what are we shipping?", detail: "Three launches, one migration.", weight: 2 },
  { id: "2", title: "Billing redesign", detail: "Invoices move into the dashboard." },
  { id: "3", title: "Offline mode", detail: "Drafts save locally and sync later." },
] as const;

export function Outline() {
  const [at, setAt] = React.useState(0);
  return <Scrubber items={[...messages]} value={at} onSelect={setAt} label="Jump to a message" />;
}`,
  props: [
    { name: "items", type: "{ id: string; title: string; detail?: string; weight?: 1 | 2 }[]", description: "One tick each. title and detail fill the card (and the tick's label for screen readers); weight 2 draws a longer tick, for landmarks." },
    { name: "value", type: "number", description: "The current item: a brighter, longer tick, and where Tab lands." },
    { name: "onSelect", type: "(index: number) => void", description: "An item was picked: clicked, scrubbed to and let go, or Enter / Space." },
    { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: "Down the side with cards to the right, or along the bottom with cards above." },
    { name: "label", type: "string", default: '"Jump to"', description: "The rail's accessible name." },
  ],
};

export default entry;
