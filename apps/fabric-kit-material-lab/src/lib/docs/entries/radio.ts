import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "radio",
  title: "Radio group",
  group: "Inputs",
  description: "One choice from a few: a list, or cards.",
  files: ["components/fabricui/radio.tsx", "components/fabricui/radio.css"],
  shared: ["lib/fabricui/goo-slide.js"],
  usage: `"use client";

import * as React from "react";
import { RadioGroup } from "@/components/fabricui/radio";

export function Plan() {
  const [plan, setPlan] = React.useState("pro");
  return (
    <RadioGroup
      variant="cards"
      aria-label="Plan"
      value={plan}
      onValueChange={setPlan}
      options={[
        { value: "starter", label: "Starter", hint: "For trying things out", meta: "$0" },
        { value: "pro", label: "Pro", hint: "For one person shipping often", meta: "$12" },
        { value: "team", label: "Team", hint: "Shared workspace, up to 10", meta: "$29", disabled: true },
      ]}
    />
  );
}`,
  props: [
    { name: "options", type: "{ value, label, hint?, meta?, disabled? }[]", description: "The choices. hint is a dim line under the label; meta sits on the right (a price, say)." },
    { name: "value", type: "string", description: "The chosen value, if you control it." },
    { name: "defaultValue", type: "string", description: "The starting choice when you don't." },
    { name: "onValueChange", type: "(value: string) => void", description: "Called when the choice changes." },
    { name: "variant", type: '"list" | "cards"', default: '"list"', description: "Rows with a line between them, or cards with a highlight that slides to the chosen one." },
    { name: "name", type: "string", description: "The radios' form name. One is made up if you leave it out." },
    { name: "Radio", type: "component", description: "The dot on its own (a native radio input), for your own layouts. Takes every <input> prop." },
  ],
};

export default entry;
