import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "date-picker",
  title: "Date picker",
  group: "Inputs",
  description: "Pick one date. It drops open like fabric.",
  files: ["components/fabricui/date-picker.tsx"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["calendar"],
  usage: `"use client";

import * as React from "react";
import { DatePicker } from "@/components/fabricui/date-picker";

export function DueDate() {
  const [due, setDue] = React.useState<Date | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <span id="due">Due date</span>
      <DatePicker value={due} onValueChange={setDue} aria-labelledby="due" />
    </div>
  );
}`,
  props: [
    { name: "value", type: "Date | null", description: "The date, if you control it; null for none yet." },
    { name: "defaultValue", type: "Date | null", description: "The starting date when you don't (none, if left out)." },
    { name: "onValueChange", type: "(value: Date) => void", description: "Called with the picked date." },
    { name: "placeholder", type: "string", default: '"Pick a date"', description: "What the trigger says while no date is picked." },
    { name: "presets", type: "{ label: string; days: number }[]", default: "Today, Tomorrow, Next week", description: "Quick picks above the month, in days from today." },
    { name: "panelLabel", type: "string", default: '"Choose a date"', description: "The panel's accessible name." },
    { name: "aria-labelledby", type: "string", description: "Ids of the field's label; the trigger reads as the label followed by the date. (Name it this way rather than wrapping it in a <label>: a click anywhere in a <label> presses the trigger, which would close the panel.)" },
    { name: "className", type: "string", description: "Added to the root." },
  ],
};

export default entry;
