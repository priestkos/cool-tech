import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "combobox",
  title: "Combobox",
  group: "Inputs",
  description: "Type to find an option, or several.",
  files: ["components/fabricui/combobox.tsx", "components/fabricui/combobox.css", "lib/fabricui/combobox-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["badge", "checkbox", "avatar"],
  usage: `"use client";

import * as React from "react";
import { Combobox, avatarLead } from "@/components/fabricui/combobox";

export function Assignee() {
  const [who, setWho] = React.useState("ada");
  return (
    <Combobox
      label="Assign to"
      placeholder="Search people"
      value={who}
      onValueChange={setWho}
      options={[
        { value: "mira", label: "Mira Chen", meta: "Design", lead: avatarLead("Mira Chen") },
        { value: "ada", label: "Ada Lee", meta: "Engineering", lead: avatarLead("Ada Lee") },
      ]}
    />
  );
}

export function Labels() {
  const [labels, setLabels] = React.useState(["feature"]);
  return (
    <Combobox
      multiple
      label="Labels"
      placeholder="Add labels"
      value={labels}
      onValueChange={setLabels}
      options={[
        { value: "bug", label: "Bug", dot: "var(--fabric-danger)" },
        { value: "feature", label: "Feature", dot: "var(--fabric-success)" },
      ]}
      create={{ label: q => \`Create \${q}\`, make: q => ({ value: q.toLowerCase(), label: q }) }}
    />
  );
}`,
  props: [
    { name: "options", type: "{ value, label, meta?, group?, lead?, dot? }[]", description: "The choices. meta is dim text on the right; group puts it under a heading (while nothing's typed); lead is HTML before the label (avatarLead(name) makes an avatar); dot is a coloured dot (multiple)." },
    { name: "label", type: "string", description: "What screen readers hear for the field." },
    { name: "placeholder", type: "string", default: '"Search"', description: "The empty field's hint." },
    { name: "multiple", type: "boolean", default: "false", description: "Pick several: they become chips in the field, and the list stays open." },
    { name: "value", type: "string | string[]", description: "The choice (an array with multiple), if you control it." },
    { name: "defaultValue", type: "string | string[]", description: "The starting choice when you don't." },
    { name: "onValueChange", type: "(value) => void", description: "Called when the choice changes." },
    { name: "create", type: "{ label(q), make(q) }", description: "Offer to make one from what was typed: label(q) is the row's text, make(q) returns the new option." },
    { name: "empty", type: "(q) => string", description: "What the list says when nothing matches." },
    { name: "ref", type: "{ open(), close({ restore }) }", description: "Open or close it from code; restore puts the field back to the choice." },
  ],
};

export default entry;
