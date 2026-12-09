import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "checkbox",
  title: "Checkbox",
  group: "Inputs",
  description: "Ink that fills from the centre.",
  files: ["components/fabricui/checkbox.tsx", "components/fabricui/checkbox.css"],
  shared: [],
  usage: `"use client";

import * as React from "react";
import { Checkbox } from "@/components/fabricui/checkbox";

export function Terms() {
  const [agreed, setAgreed] = React.useState(false);
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <Checkbox checked={agreed} onCheckedChange={setAgreed} />
      I agree to the terms
    </label>
  );
}`,
  props: [
    { name: "checked", type: "boolean", description: "Checked or not, if you control it." },
    { name: "defaultChecked", type: "boolean", default: "false", description: "The starting state when you don't." },
    { name: "onCheckedChange", type: "(checked: boolean) => void", description: "Called when it's checked or unchecked." },
    { name: "indeterminate", type: "boolean", default: "false", description: "\"Some of these\": a dash instead of the tick." },
    { name: "round", type: "boolean", default: "false", description: "A round one, 18px, for pills." },
    { name: "size", type: '"md" | "sm"', default: '"md"', description: "22px, or 18px for dense lists and tables." },
  ],
};

export default entry;
