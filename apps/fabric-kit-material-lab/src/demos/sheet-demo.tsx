
import * as React from "react";
import { Sheet } from "@/components/fabricui/sheet";
import { Field, FieldLabel, FieldHint, Input } from "@/components/fabricui/input";
import { Textarea } from "@/components/fabricui/textarea";
import { Button } from "@/components/fabricui/button";
import "./sheet-demo.css";

// the same Edit profile sheet as the original Sheet page
export default function SheetDemo() {
  const [log, setLog] = React.useState("");
  return (
    <div className="contents">
      <div className="demo-sheet-room" aria-hidden="true" />
      <div className="demo-sheet">
      <Sheet
        trigger={<Button variant="primary" size="lg" className="open-btn" aria-haspopup="dialog">Edit profile</Button>}
        title="Edit profile"
        description="Changes show up for everyone in Acme Studio."
        onClose={reason => setLog(reason === "save" ? "Profile saved" : "")}
      >
        <Field><FieldLabel>Name</FieldLabel><Input name="name" defaultValue="Mira Chen" autoComplete="off" /></Field>
        <Field><FieldLabel>Username</FieldLabel><Input name="username" defaultValue="mira" autoComplete="off" /><FieldHint>acme.studio/@mira</FieldHint></Field>
        <Field><FieldLabel>Email</FieldLabel><Input name="email" type="email" defaultValue="mira@acme.studio" autoComplete="off" /></Field>
        <Field><FieldLabel>Bio</FieldLabel><Textarea name="bio" resizable={false} placeholder="A line or two about you" defaultValue="Product designer. Mostly typography and motion." /></Field>
      </Sheet>
      <div className="fui-sheet sheet-log" aria-live="polite">{log}</div>
      </div>
    </div>
  );
}
