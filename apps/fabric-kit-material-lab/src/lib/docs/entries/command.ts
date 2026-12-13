import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "command",
  title: "Command menu",
  group: "Navigation",
  description: "Search everything. Press ⌘K.",
  files: ["components/fabricui/command.tsx", "components/fabricui/command.css", "lib/fabricui/command-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import { CommandMenu } from "@/components/fabricui/command";

const ICONS = { plus: '<path d="M12 5V19M5 12H19" />' };

export function Search() {
  return (
    // the backdrop and menu cover the nearest positioned ancestor
    <div className="relative grid min-h-[600px] place-items-center">
      <CommandMenu
        icons={ICONS}
        groups={[{ name: "Suggestions", items: [{ id: "new", label: "New project", icon: "plus", keys: ["⌘", "N"], words: "create add" }] }]}
        onRun={item => console.log(item.id)}
      />
    </div>
  );
}`,
  props: [
    { name: "groups", type: "{ name: string; items: CommandItem[] }[]", description: "The commands in titled groups. CommandItem: { id, label, icon?, keys?, words?, href? }; words are more terms it's found by, keys its shortcut shown on the right." },
    { name: "icons", type: "Record<string, string>", description: "Icons by name (an item's icon): each an icon's inner SVG markup on a 24-unit grid." },
    { name: "onRun", type: "(item: CommandItem) => void", description: "Called with the command picked (Enter or a click) as the menu closes." },
    { name: "open", type: "boolean", description: "Open, if you control it." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it opens or closes: the trigger, ⌘K / Ctrl+K, Escape, the backdrop, or a run." },
    { name: "triggerLabel", type: "string", default: '"Search…"', description: "The trigger's text." },
    { name: "placeholder", type: "string", default: '"Type a command or search…"', description: "The search field's placeholder." },
    { name: "className", type: "string", description: "Added to the trigger, backdrop and menu." },
  ],
};

export default entry;
