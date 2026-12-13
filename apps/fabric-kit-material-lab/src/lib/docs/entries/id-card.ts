import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "id-card",
  title: "ID card",
  group: "Display",
  description: "A woven fabric ID card on a stitched lanyard. Take hold of it and it swings and creases like cloth.",
  files: ["components/fabricui/id-card.tsx", "components/fabricui/id-card.css", "lib/fabricui/id-card-engine.js", "lib/fabricui/id-card-cloth.js", "lib/fabricui/id-card-textures.js"],
  shared: ["lib/fabricui/mount.js"],
  dependencies: ["three"],
  usage: `"use client";

import { IdCard } from "@/components/fabricui/id-card";

export function Badge() {
  return (
    <IdCard
      name="Ada L"
      role="Engineer"
      org="Analytical"
      year="1843"
      member="0001"
      access="Engine room"
      style={{ height: 640, borderRadius: 24 }}
    />
  );
}`,
  props: [
    { name: "name", type: "string", default: '"Aditya S"', description: "The holder's name, large across the lower half. A long name shrinks to fit." },
    { name: "role", type: "string", default: '"Design Engineer"', description: "The line under the name." },
    { name: "org", type: "string", default: '"Fabric Kit"', description: "The wordmark in the top left." },
    { name: "year", type: "string", default: '"2026"', description: "Top right, dimmed." },
    { name: "member", type: "string", default: '"0427"', description: "The member number, bottom left." },
    { name: "access", type: "string", default: '"All areas"', description: "What it gets you into, bottom right." },
    { name: "zoom", type: "boolean", default: "true", description: "Scroll or pinch over the card to get close to the weave. Zoomed all the way out, scrolling on moves the page. Off, the wheel always scrolls the page." },
    { name: "entrance", type: "boolean", default: "true", description: "It drops in on its strap and the strap catches it. Off, it is already hanging there." },
    { name: "autoplay", type: "boolean", default: "false", description: "It plays on its own, like a product video: a light breeze, a slow turn now and then, and the camera pushing in on the weave and back out. It doesn't take the pointer (no grabbing; with zoom on, the wheel still zooms)." },
    { name: "onReady", type: "() => void", description: "Called once the card is woven and hanging." },
    { name: "className", type: "string", description: "Added to the root. It's 100% wide and 560 px tall; set its size with a class or style." },
  ],
};

export default entry;
