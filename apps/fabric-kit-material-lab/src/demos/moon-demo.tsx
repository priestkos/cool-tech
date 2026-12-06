
import * as React from "react";
import { Moon, type MoonState } from "@/components/fabricui/moon";
import { Segmented } from "@/components/fabricui/tabs";
import { Slides, Variant } from "@/components/docs/slides";
import "./moon-demo.css";

const STATES: { value: MoonState; label: string }[] = [
  { value: "thinking", label: "Thinking" },
  { value: "searching", label: "Searching" },
  { value: "listening", label: "Listening" },
  { value: "speaking", label: "Speaking" },
  { value: "done", label: "Done" },
  { value: "error", label: "Error" },
];

/** The moon on its own, with its states to step through. */
function States() {
  const [state, setState] = React.useState<MoonState>("thinking");
  return (
    <div className="demo-moon">
      <Moon state={state} size={120} />
      <Segmented options={STATES} value={state} onValueChange={v => setState(v as MoonState)} aria-label="State" />
    </div>
  );
}

/** The sizes: an avatar (64) and beside a line of text (20). */
function Sizes() {
  return (
    <div className="demo-moon">
      <div className="demo-moon__chat">
        <Moon state="thinking" size={64} />
        <div className="demo-moon__bubble">
          <p className="demo-moon__line"><Moon state="searching" size={20} /> Searching the release notes…</p>
          <p className="demo-moon__line demo-moon__line--dim"><Moon state="done" size={20} /> Read 12 pages</p>
        </div>
      </div>
    </div>
  );
}

export default function MoonDemo() {
  return (
    <Slides labels={["States", "Sizes"]}>
      <Variant label="States"><States /></Variant>
      <Variant label="Sizes"><Sizes /></Variant>
    </Slides>
  );
}
