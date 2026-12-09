import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "drape",
  title: "Drape",
  group: "Orbs",
  description: "An orb for an assistant's states: a cloth of 1-bit dots wrapped over an unseen ball; it lifts and settles while it thinks.",
  files: ["components/fabricui/drape.tsx", "components/fabricui/drape.css", "lib/fabricui/drape-engine.js"],
  shared: ["lib/fabricui/mount.js"],
  usage: `"use client";

import { Drape } from "@/components/fabricui/drape";

export function Assistant({ busy, failed }: { busy: boolean; failed: boolean }) {
  return <Drape state={failed ? "error" : busy ? "thinking" : "done"} size={64} />;
}

// beside a line of text
export function Status() {
  return <p><Drape state="searching" size={20} /> Searching the docs…</p>;
}`,
  props: [
    { name: "state", type: '"idle" | "listening" | "thinking" | "searching" | "speaking" | "done" | "error"', default: '"thinking"', description: "What the assistant is doing (error turns it red). Changes blend; they never cut." },
    { name: "size", type: "number", default: "64", description: "px. Tuned for 20 (beside text) and 64 (an avatar); other sizes use the nearer tuning." },
    { name: "speed", type: "number", default: "1", description: "Animation speed." },
    { name: "paused", type: "boolean", default: "false", description: "Hold it still." },
    { name: "level", type: "number", description: "Listening: the voice level, 0–1, from your audio. Left out, it makes one up." },
    { name: "label", type: "string", description: "What screen readers hear. Default: the state in words (\"Thinking\")." },
  ],
};

export default entry;
