import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "secret-reveal",
  title: "Secret Reveal",
  group: "Display",
  description: "A sheer knit veil over something secret. Pull it off, or click it.",
  files: ["components/fabricui/secret-reveal.tsx", "components/fabricui/secret-reveal.css", "lib/fabricui/veil.js"],
  shared: ["lib/fabricui/dither.js"],
  usage: `import { SecretReveal } from "@/components/fabricui/secret-reveal";

export function ApiKey() {
return (
  <SecretReveal label="Reveal API key">
    <code data-veil-cell>sk-live-4f9a2c…</code>
  </SecretReveal>
);
}`,
  props: [
    { name: "children", type: "ReactNode", description: "What lies under the veil. Mark the parts to hide with data-veil-cell; each blurs by how much cloth covers it." },
    { name: "revealed", type: "boolean", description: "Revealed, if you control it." },
    { name: "onRevealedChange", type: "(revealed: boolean) => void", description: "Called when the veil comes off or goes back on." },
    { name: "lift", type: "number", default: "6", description: "How high the cloth lifts over a hovering pointer, px." },
    { name: "settle", type: "number", default: "1.6", description: "Seconds for the cloth to settle back after a tug that didn't take it off." },
    { name: "bleed", type: "number", default: "160", description: "How far past its own box the cloth may be drawn as it's pulled away, px." },
    { name: "label", type: "string", default: '"Reveal"', description: "The keyboard label for taking the veil off." },
  ],
};

export default entry;
