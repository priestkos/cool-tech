import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "calendar",
  title: "Calendar",
  group: "Inputs",
  description: "A range picker that drops open like fabric.",
  files: ["components/fabricui/calendar.tsx", "components/fabricui/calendar.css", "lib/fabricui/calendar-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import * as React from "react";
import { Calendar, type DateRange } from "@/components/fabricui/calendar";

export function TripDates() {
  const [range, setRange] = React.useState<DateRange>();
  return <Calendar value={range} onValueChange={setRange} />;
}`,
  props: [
    { name: "mode", type: '"range" | "single"', default: '"range"', description: "range: the first click sets the start, the second the end, then it closes. single: one click picks a date." },
    { name: "value", type: "DateRange | Date | null", description: "The range ({ start, end }), or in single mode the date, if you control it." },
    { name: "defaultValue", type: "DateRange | Date | null", description: "The starting value when you don't. Range: today if left out. Single: no date." },
    { name: "onValueChange", type: "(value: DateRange | Date) => void", description: "Called with the new range once its end is picked, or with the picked date." },
    { name: "placeholder", type: "string", default: '"Pick a date"', description: "What the trigger says while no date is picked (single mode)." },
    { name: "presets", type: "{ label: string; days: number }[]", description: "Quick picks above the month (days from today), as in the Date picker." },
    { name: "panelLabel", type: "string", default: '"Choose dates" / "Choose a date"', description: "The panel's accessible name." },
    { name: "aria-labelledby", type: "string", description: "Ids of the field's label; the trigger reads as the label followed by the date." },
    { name: "className", type: "string", description: "Added to the root." },
  ],
};

export default entry;
