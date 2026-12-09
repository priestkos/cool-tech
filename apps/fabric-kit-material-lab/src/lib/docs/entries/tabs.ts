import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "tabs",
  title: "Tabs",
  group: "Navigation",
  description: "Switch views with panels, or a value with one compact control.",
  files: ["components/fabricui/tabs.tsx", "components/fabricui/tabs.css", "lib/fabricui/tabs-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js", "lib/fabricui/goo-slide.js"],
  usage: `"use client";

import * as React from "react";
import { Tabs, Segmented } from "@/components/fabricui/tabs";

export function Settings() {
  return (
    <Tabs
      label="Settings"
      items={[
        { value: "account", label: "Account", content: <AccountForm /> },
        { value: "password", label: "Password", content: <PasswordForm /> },
      ]}
    />
  );
}

export function Digest() {
  const [freq, setFreq] = React.useState("weekly");
  return (
    <Segmented
      aria-label="Email digest"
      value={freq}
      onValueChange={setFreq}
      options={[{ value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "never", label: "Never" }]}
    />
  );
}`,
  props: [
    { name: "items", type: "{ value, label, content }[]", description: "Tabs: the tabs and their panels. Panels share one height (the tallest), so nothing jumps." },
    { name: "label", type: "string", description: "Tabs: the tab list's name, for screen readers." },
    { name: "value", type: "string", description: "The open tab (Segmented: the choice), if you control it." },
    { name: "defaultValue", type: "string", description: "The starting one when you don't (the first if left out)." },
    { name: "onValueChange", type: "(value: string) => void", description: "Called when another is chosen." },
    { name: "Segmented", type: "component", description: "One compact control for a value: native radios under a white pill that slides like a drop. Takes options, value, defaultValue, onValueChange, name." },
  ],
};

export default entry;
