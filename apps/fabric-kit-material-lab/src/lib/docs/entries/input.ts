import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "input",
  title: "Input",
  group: "Inputs",
  description: "A field with a label, a hint, and cloth for errors.",
  files: ["components/fabricui/input.tsx", "components/fabricui/input.css"],
  shared: [],
  usage: `import { Field, FieldLabel, FieldHint, Input } from "@/components/fabricui/input";

export function Email() {
  return (
    <Field>
      <FieldLabel>Email</FieldLabel>
      <Input type="email" placeholder="you@studio.com" />
      <FieldHint>We'll never share it.</FieldHint>
    </Field>
  );
}`,
  props: [
    { name: "Input", type: "component", description: "The box: a plain <input>, 36px tall. Takes every <input> prop. aria-invalid=\"true\" turns it red; disabled fades it." },
    { name: "Field", type: "component", description: "Stacks a label, the box and a hint or error. A <label> by default; as=\"div\" when its FieldLabel points at the box with htmlFor." },
    { name: "FieldLabel", type: "component", description: "The field's name. A <label> when given htmlFor, otherwise a <span>." },
    { name: "FieldHint", type: "component", description: "A dim line under the box." },
    { name: "FieldError", type: "component", description: "What's wrong, in red. Pair it with aria-invalid=\"true\" on the box." },
    { name: "FieldSuccess", type: "component", description: "It worked, in green." },
    { name: "InputGroup", type: "component", description: "The box with an icon, a key hint or a button inside it. Holds an InputGroupInput and shows the ring while it has focus." },
    { name: "InputGroupInput", type: "component", description: "The <input> inside an InputGroup." },
    { name: "PasswordStrength", type: "component", description: "Four steps that fill as the password gets stronger, with a word and a tip. Pass it value." },
  ],
};

export default entry;
