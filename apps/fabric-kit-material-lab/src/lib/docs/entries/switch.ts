import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "switch",
  title: "Switch",
  group: "Inputs",
  description: "A knob that leans into the move.",
  files: ["components/fabricui/switch.tsx", "components/fabricui/switch.css", "lib/fabricui/switch-engine.js"],
  shared: ["lib/fabricui/mount.js"],
  usage: `"use client";

import * as React from "react";
import { Switch, SwitchRow } from "@/components/fabricui/switch";

export function Settings() {
  const [sound, setSound] = React.useState(true);
  return (
    <SwitchRow>
      <span id="sound">Sound effects</span>
      <Switch checked={sound} onCheckedChange={setSound} aria-labelledby="sound" />
    </SwitchRow>
  );
}`,
  props: [
    { name: "checked", type: "boolean", description: "On or off, if you control it." },
    { name: "defaultChecked", type: "boolean", default: "false", description: "The starting state when you don't." },
    { name: "onCheckedChange", type: "(checked: boolean) => void", description: "Called when it flips." },
    { name: "disabled", type: "boolean", default: "false", description: "Greys it out; it can't be pressed." },
    { name: "SwitchRow", type: "component", description: "A row that toggles the Switch inside it when any of it is clicked." },
  ],
};

export default entry;
