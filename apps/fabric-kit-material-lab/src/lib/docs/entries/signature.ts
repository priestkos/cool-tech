import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "signature",
  title: "Signature",
  group: "Inputs",
  description: "A pad to sign on, with ink that thins as you speed up. Pick an eraser and clear it as dust, a cloth wipe, a dither, a melt or a rewind.",
  files: ["components/fabricui/signature.tsx", "components/fabricui/signature.css", "lib/fabricui/signature-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/dither.js", "lib/fabricui/cloth-sheet.js"],
  uses: ["button", "avatar", "select"],
  usage: `"use client";

import * as React from "react";
import { Signature, type SignatureHandle } from "@/components/fabricui/signature";

export function SignContract({ onSigned }: { onSigned: (png: string) => void }) {
  const sig = React.useRef<SignatureHandle>(null);
  return (
    <Signature
      ref={sig}
      name="Mira Chen"
      caption="Signing for Acme Studio"
      onSubmit={png => onSigned(png)}
    />
  );
}

// from code: sig.current?.erase("dust"), and "wipe", "dither", "melt" or "rewind"`,
  props: [
    { name: "label", type: "string", default: '"Sign here"', description: "The pad's label, top left." },
    { name: "name", type: "string", description: "Who's signing: shown in the footer with their avatar (a weave)." },
    { name: "caption", type: "string", description: "A line under the name." },
    { name: "submitLabel", type: "string", default: '"Continue"', description: "The submit button. It's off until there's a signature." },
    { name: "effects", type: '("dust" | "wipe" | "dither" | "melt" | "rewind")[]', default: "all five", description: "The erasers the picker offers, in order; Erase clears it with the one picked. Dust lifts off in fine motes; wipe draws the library's cloth across and gathers it off; dither dissolves it in ordered dots; melt runs it down like goo; rewind unwrites it, last stroke first." },
    { name: "defaultEffect", type: '"dust" | "wipe" | "dither" | "melt" | "rewind"', default: "the first of effects", description: "The eraser picked at first." },
    { name: "defaultStrokes", type: "{ x, y, w? }[][]", description: "Strokes it starts with, drawn in as it appears (points in px from the pad's top left; w is the line's width)." },
    { name: "onChange", type: "(signed: boolean) => void", description: "Called as it gains a signature (true) or is erased (false)." },
    { name: "onSubmit", type: "(png: string) => void", description: "Called with the signature as a PNG data URL (transparent around the ink) when the submit button is pressed." },
    { name: "ref", type: "{ erase(effect?), write(strokes), toDataURL(type?), isEmpty }", description: "Erase it or draw strokes in from code (each returns a promise that settles when it's done), or take the image." },
  ],
};

export default entry;
