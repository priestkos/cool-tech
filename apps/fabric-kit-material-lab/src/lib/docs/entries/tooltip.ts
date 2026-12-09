import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "tooltip",
  title: "Tooltip",
  group: "Overlays",
  description: "Instant labels; neighbours show without a wait.",
  files: ["components/fabricui/tooltip.tsx", "components/fabricui/tooltip.css", "lib/fabricui/tooltip-engine.js"],
  shared: ["lib/fabricui/mount.js"],
  usage: `import { TooltipProvider } from "@/components/fabricui/tooltip";

// one provider around an area; anything inside with data-tip gets a tooltip
export function Editor({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <div role="toolbar" aria-label="Formatting">
        <button aria-label="Bold" data-tip="Bold" data-keys="⌘ B">B</button>
        <button aria-label="Copy link" data-tip="Copy link" data-copy="https://acme.studio/f/q3">⧉</button>
      </div>
      {children}
    </TooltipProvider>
  );
}`,
  props: [
    { name: "data-tip", type: "string", description: "On a trigger: the tooltip's text. Give the trigger its own aria-label too; the tooltip is visual only." },
    { name: "data-keys", type: "string", description: "On a trigger: a shortcut shown dimmed after the text, keys separated by spaces (\"⌘ B\")." },
    { name: "data-side", type: '"top" | "bottom"', default: '"top"', description: "On a trigger: which side it shows on. It flips if there's no room." },
    { name: "data-copy", type: "string", description: "On a trigger: makes it a copy button. Clicking copies the value (or the page's address) and the tooltip says \"Copied\" in place." },
    { name: "delay", type: "number", default: "500", description: "TooltipProvider: ms before the first one shows." },
    { name: "skip", type: "number", default: "300", description: "TooltipProvider: ms after one hides during which neighbours still show at once." },
    { name: "gap", type: "number", default: "8", description: "TooltipProvider: px between the tooltip and its trigger." },
    { name: "ref.hide", type: "(now?: boolean) => void", description: "TooltipProvider: hide it from code; now skips the fade." },
  ],
};

export default entry;
