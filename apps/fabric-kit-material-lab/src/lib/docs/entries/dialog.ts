import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "dialog",
  title: "Dialog",
  group: "Overlays",
  description: "A confirmation that pops in with a ripple.",
  files: ["components/fabricui/dialog.tsx", "components/fabricui/dialog.css", "lib/fabricui/dialog-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["button"],
  usage: `"use client";

import { Button } from "@/components/fabricui/button";
import { Dialog } from "@/components/fabricui/dialog";

export function DeleteProject() {
  return (
    <Dialog
      trigger={<Button variant="primary">Delete project</Button>}
      title="Delete project?"
      description="This permanently deletes the project and its files."
      onClose={reason => reason === "confirm" && deleteProject()}
    >
      <Button variant="ghost" data-close="cancel">Cancel</Button>
      <Button variant="danger" data-close="confirm">Delete project</Button>
    </Dialog>
  );
}`,
  props: [
    { name: "trigger", type: "ReactElement", description: "The button that opens it. One element, rendered as it is." },
    { name: "title", type: "ReactNode", description: "The heading." },
    { name: "description", type: "ReactNode", description: "The line under it." },
    { name: "children", type: "ReactNode", description: "The actions. Mark each with data-close: clicking it closes the dialog with that reason. The one marked data-close=\"cancel\" (required) gets focus when it opens." },
    { name: "open", type: "boolean", description: "Open, if you control it. Leave out to let the trigger open it." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it opens or closes." },
    { name: "onClose", type: "(reason: string) => void", description: "Called when it closes: the data-close of the button that closed it, or \"dismiss\" (Escape, or a click on the backdrop)." },
    { name: "className", type: "string", description: "Added to the panel." },
  ],
};

export default entry;
