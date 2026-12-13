import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "popover",
  title: "Popover",
  group: "Overlays",
  description: "A small task, hanging from its bar.",
  files: ["components/fabricui/popover.tsx", "components/fabricui/popover.css", "lib/fabricui/popover-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["button"],
  usage: `import { Popover } from "@/components/fabricui/popover";
import { Button } from "@/components/fabricui/button";

export function ShareFile() {
  return (
    <Popover
      trigger="Share"
      label="Share Q3 report"
      bar={<div className="file__text"><div className="file__name">Q3 report.pdf</div><div className="file__meta">Edited 2h ago</div></div>}
    >
      <h2 className="pop__title">Share “Q3 report”</h2>
      <p className="pop__desc">Anyone with the link can view.</p>
      <div className="link">
        <span className="link__url">acme.studio/f/q3-report</span>
        <Button variant="soft" size="sm">Copy</Button>
      </div>
    </Popover>
  );
}`,
  props: [
    { name: "bar", type: "ReactNode", description: "What the bar shows, left of the trigger. The classes file__icon, file__text, file__name and file__meta style a file's icon and name." },
    { name: "trigger", type: "ReactNode", description: "The trigger button's text." },
    { name: "label", type: "string", description: "The panel's name, for screen readers." },
    { name: "children", type: "ReactNode", description: "The panel. pop__title, pop__desc, link, sep, people/person and setting style the parts of a share panel." },
    { name: "open", type: "boolean", description: "Open or closed, if you control it. Leave out and the trigger toggles it." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it opens or closes." },
    { name: "onHidden", type: "() => void", description: "Called once it has finished closing: reset what's in it here, out of sight." },
  ],
};

export default entry;
