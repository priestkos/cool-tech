import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "drawer",
  title: "Drawer",
  group: "Overlays",
  description: "A sheet from the bottom edge you can drag, flick and snap.",
  files: ["components/fabricui/drawer.tsx", "components/fabricui/drawer.css", "lib/fabricui/drawer-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import * as React from "react";
import { Drawer } from "@/components/fabricui/drawer";
import { Button } from "@/components/fabricui/button";

// it rises from the bottom of its nearest positioned ancestor
export function Share() {
  const [open, setOpen] = React.useState(false);
  return (
    <div style={{ position: "relative", height: 480 }}>
      <Button onClick={() => setOpen(true)}>Share</Button>
      <Drawer label="Share" open={open} onOpenChange={setOpen} width={440}>
        <p>Send to…</p>
      </Drawer>
    </div>
  );
}

// or always there, resting at one of several heights
export function Places() {
  return <Drawer label="Places" stops={[92, 330, "max"]}>…</Drawer>;
}`,
  props: [
    { name: "label", type: "string", description: "Its name, for screen readers." },
    { name: "children", type: "ReactNode", description: "What's in it. Taller than the space, it scrolls (at full height)." },
    { name: "open", type: "boolean", description: "Modal: open or closed. It opens as cloth over a scrim; drag or flick it down, press the handle, Escape or the scrim to close." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it opens or closes." },
    { name: "stops", type: '(number | "max")[]', description: "Instead of modal: always there, resting at one of these heights (px showing, lowest first; \"max\" is all of it)." },
    { name: "start", type: "number", default: "0", description: "Stops: which one it starts at." },
    { name: "onStopChange", type: "(stop: number) => void", description: "Stops: called when it settles at another." },
    { name: "width", type: "number | string", description: "How wide, centred (all the width by default)." },
    { name: "ref", type: "{ open(), close(), snapTo(i) }", description: "Drive it from code." },
  ],
};

export default entry;
