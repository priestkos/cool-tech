import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "map",
  title: "Map",
  group: "Display",
  description: "A cloth map of San Francisco. Hold it to fold it, drag the pin to a place. It stays dark in either theme, like a printed map.",
  files: ["components/fabricui/map.tsx", "components/fabricui/map.css", "lib/fabricui/map-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  usage: `"use client";

import * as React from "react";
import { FoldMap, type FoldMapHandle } from "@/components/fabricui/map";

export function Walk() {
  const map = React.useRef<FoldMapHandle>(null);
  return (
    <>
      <FoldMap ref={map} onOpenChange={open => console.log(open ? "unfolding" : "folding")} />
      <button onClick={() => map.current?.close()}>Fold</button>
    </>
  );
}`,
  props: [
    { name: "places", type: "{ id, name, kind, x, y, note, side?, water? }[]", description: "The places, each with a dot, a name and a card; x and y on the 600 × 400 map. The first is home: where the pin starts and distances are from. Defaults to San Francisco's." },
    { name: "trail", type: "string[]", description: "The walk: place ids in order, drawn as a dashed line through them." },
    { name: "title", type: "string", description: "The map's name, printed on it and on its folded cover." },
    { name: "open", type: "boolean", description: "Open, if you control it. Leave out and it unfolds when the folded map is clicked." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called as it starts to unfold (true) or fold up (false)." },
    { name: "onReady", type: "() => void", description: "Called once it lies folded, ready to be opened." },
    { name: "ref", type: "{ open(), close(), isOpen }", description: "Unfold it or fold it back up (each returns a promise that settles when it's done)." },
  ],
};

export default entry;
