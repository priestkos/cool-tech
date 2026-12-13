import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "select",
  title: "Select",
  group: "Inputs",
  description: "A list that hangs from its field.",
  files: ["components/fabricui/select.tsx", "components/fabricui/select.css", "lib/fabricui/select-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import * as React from "react";
import { Select } from "@/components/fabricui/select";

const PLANS = [
  { value: "starter", label: "Starter", meta: "Free" },
  { value: "pro", label: "Pro", meta: "$12/mo" },
  { sep: true as const },
  { value: "enterprise", label: "Enterprise", meta: "Custom" },
];

export function Plan() {
  const [plan, setPlan] = React.useState("pro");
  return <Select options={PLANS} value={plan} onValueChange={setPlan} label="Plan" />;
}`,
  props: [
    { name: "options", type: "({ value: string; label: string; meta?: string } | { sep: true })[]", description: "The choices, in order. meta is a dim note on the right (a price, a count); { sep: true } draws a line between groups." },
    { name: "value", type: "string", description: "The chosen value, if you control it." },
    { name: "defaultValue", type: "string", description: "The starting value when you don't (the first option, if left out)." },
    { name: "onValueChange", type: "(value: string) => void", description: "Called with the new value when another option is picked." },
    { name: "label", type: "string", description: "The list's accessible name." },
    { name: "aria-labelledby", type: "string", description: "Ids of what names the field, given to the trigger." },
    { name: "className", type: "string", description: "Added to the root." },
  ],
};

export default entry;
