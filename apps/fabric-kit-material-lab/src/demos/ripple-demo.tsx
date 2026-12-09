
import * as React from "react";
import { Ripple, type RippleState } from "@/components/fabricui/ripple";
import { Segmented } from "@/components/fabricui/tabs";
import { Slides, Variant } from "@/components/docs/slides";
import "./ripple-demo.css";

const STATES: { value: RippleState; label: string }[] = [
  { value: "thinking", label: "Thinking" },
  { value: "searching", label: "Searching" },
  { value: "listening", label: "Listening" },
  { value: "speaking", label: "Speaking" },
  { value: "done", label: "Done" },
  { value: "error", label: "Error" },
];

/** The ball on its own, with its states to step through. */
function States() {
  const [state, setState] = React.useState<RippleState>("thinking");
  return (
    <div className="demo-ripple">
      <Ripple state={state} size={120} />
      <Segmented options={STATES} value={state} onValueChange={v => setState(v as RippleState)} aria-label="State" />
    </div>
  );
}

/** The sizes: an avatar (64) and beside a line of text (20). */
function Sizes() {
  return (
    <div className="demo-ripple">
      <div className="demo-ripple__chat">
        <Ripple state="thinking" size={64} />
        <div className="demo-ripple__bubble">
          <p className="demo-ripple__line"><Ripple state="searching" size={20} /> Searching the release notes…</p>
          <p className="demo-ripple__line demo-ripple__line--dim"><Ripple state="done" size={20} /> Read 12 pages</p>
        </div>
      </div>
    </div>
  );
}

export default function RippleDemo() {
  return (
    <Slides labels={["States", "Sizes"]}>
      <Variant label="States"><States /></Variant>
      <Variant label="Sizes"><Sizes /></Variant>
    </Slides>
  );
}
