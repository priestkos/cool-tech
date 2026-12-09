import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "textarea",
  title: "Textarea",
  group: "Inputs",
  description: "Room to write: it grows, it counts, and it shakes on errors.",
  files: ["components/fabricui/textarea.tsx", "lib/fabricui/textarea-grip.js"],
  shared: ["lib/fabricui/mount.js"],
  uses: ["input"],
  usage: `import { Field, FieldLabel, FieldHint } from "@/components/fabricui/input";
import { Textarea, FieldFoot, FieldCount } from "@/components/fabricui/textarea";

export function Bio() {
  return (
    <Field>
      <FieldLabel>Bio</FieldLabel>
      <Textarea max={160} aria-describedby="bio-count" />
      <FieldFoot>
        <FieldHint>Shown on your profile.</FieldHint>
        <FieldCount id="bio-count" />
      </FieldFoot>
    </Field>
  );
}`,
  props: [
    { name: "autoGrow", type: "boolean", default: "false", description: "Start one line tall and grow smoothly with what's typed, up to 160px, then scroll." },
    { name: "max", type: "number", description: "Count characters against this limit into the FieldCount its aria-describedby points at: brighter in the last 10%, red (and aria-invalid) past it." },
    { name: "resizable", type: "boolean", default: "true", description: "A corner grip to drag the box taller or shorter (60–360px, or the box's min-/max-height). Its dots pinch into a goo drop when grabbed and stretch as it moves; double-tap it to spring back. Off with autoGrow." },
    { name: "value / defaultValue", type: "string", description: "The text, controlled or not. Takes every other <textarea> prop too." },
    { name: "FieldFoot", type: "component", description: "A row under the box: the hint on the left, a FieldCount on the right." },
    { name: "FieldCount", type: "component", description: "Where a Textarea with max writes its count. Give it an id and point the Textarea's aria-describedby at it." },
  ],
};

export default entry;
