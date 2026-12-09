import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "sheet",
  title: "Sheet",
  group: "Overlays",
  description: "A side panel pulled in like fabric.",
  files: ["components/fabricui/sheet.tsx", "components/fabricui/sheet.css", "lib/fabricui/sheet-engine.js"],
  shared: ["lib/fabricui/mount.js", "lib/fabricui/cloth-drop.js", "lib/fabricui/dither.js"],
  uses: ["button"],
  usage: `"use client";

import { Sheet } from "@/components/fabricui/sheet";
import { Button } from "@/components/fabricui/button";
import { Field, FieldLabel, Input } from "@/components/fabricui/input";

export function EditProfile() {
  return (
    <Sheet
      trigger={<Button variant="primary">Edit profile</Button>}
      title="Edit profile"
      description="Changes show up for everyone in Acme Studio."
      onSave={data => save(Object.fromEntries(data))}
    >
      <Field><FieldLabel>Name</FieldLabel><Input name="name" defaultValue="Mira Chen" /></Field>
      <Field><FieldLabel>Email</FieldLabel><Input name="email" type="email" /></Field>
    </Sheet>
  );
}`,
  props: [
    { name: "trigger", type: "ReactElement", description: "The button that opens it, rendered as it is." },
    { name: "title", type: "ReactNode", description: "The heading." },
    { name: "description", type: "ReactNode", description: "The line under it." },
    { name: "children", type: "ReactNode", description: "The fields. They sit in a <form>: submitting it saves and closes." },
    { name: "footer", type: "ReactNode", description: "The buttons at the bottom. data-close=\"cancel\" closes; type=\"submit\" saves. Cancel and \"Save changes\" if left out." },
    { name: "onSave", type: "(data: FormData) => void", description: "Called with the form's data when it's submitted." },
    { name: "onClose", type: "(reason) => void", description: "Called when it closes: \"save\", \"cancel\" or \"dismiss\" (Escape, the backdrop, ✕)." },
    { name: "open", type: "boolean", description: "Open or closed, if you control it." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it opens or closes." },
  ],
};

export default entry;
