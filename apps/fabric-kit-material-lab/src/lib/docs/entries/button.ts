import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "button",
  title: "Button",
  group: "Inputs",
  description: "One button in three sizes and four looks. It squeezes a little when pressed.",
  files: ["components/fabricui/button.tsx", "components/fabricui/button.css"],
  shared: [],
  usage: `import { Button } from "@/components/fabricui/button";

export function Actions() {
return (
  <div className="flex gap-2">
    <Button>Save changes</Button>
    <Button variant="ghost">Cancel</Button>
  </div>
);
}`,
  props: [
    { name: "variant", type: '"primary" | "ghost" | "soft" | "danger"', default: '"primary"', description: "primary for the one main action, ghost for secondary, soft for small inline actions, danger for destructive ones." },
    { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "sm (28px) inside rows, md (34px) inside panels, lg (38px) on the page." },
    { name: "...props", type: "ButtonHTMLAttributes", description: "Anything a <button> takes: onClick, disabled, type, aria-*." },
  ],
};

export default entry;
