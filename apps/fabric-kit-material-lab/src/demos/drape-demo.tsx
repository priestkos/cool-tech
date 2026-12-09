
import * as React from "react";
import { Drape, type DrapeState } from "@/components/fabricui/drape";
import { Segmented } from "@/components/fabricui/tabs";
import { Slides, Variant } from "@/components/docs/slides";
import "./drape-demo.css";

const STATES: { value: DrapeState; label: string }[] = [
  { value: "thinking", label: "Thinking" },
  { value: "searching", label: "Searching" },
  { value: "listening", label: "Listening" },
  { value: "speaking", label: "Speaking" },
  { value: "done", label: "Done" },
  { value: "error", label: "Error" },
];

/** The drape on its own, with its states to step through. */
function States() {
  const [state, setState] = React.useState<DrapeState>("thinking");
  return (
    <div className="demo-drape">
      <Drape state={state} size={120} />
      <Segmented options={STATES} value={state} onValueChange={v => setState(v as DrapeState)} aria-label="State" />
    </div>
  );
}

/** The sizes: an avatar (64) and beside a line of text (20). */
function Sizes() {
  return (
    <div className="demo-drape">
      <div className="demo-drape__chat">
        <Drape state="thinking" size={64} />
        <div className="demo-drape__bubble">
          <p className="demo-drape__line"><Drape state="searching" size={20} /> Searching the release notes…</p>
          <p className="demo-drape__line demo-drape__line--dim"><Drape state="done" size={20} /> Read 12 pages</p>
        </div>
      </div>
    </div>
  );
}

export default function DrapeDemo() {
  return (
    <Slides labels={["States", "Sizes"]}>
      <Variant label="States"><States /></Variant>
      <Variant label="Sizes"><Sizes /></Variant>
    </Slides>
  );
}
