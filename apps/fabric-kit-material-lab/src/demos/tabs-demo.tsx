
import * as React from "react";
import { Tabs, Segmented } from "@/components/fabricui/tabs";
import { Field, FieldLabel, Input } from "@/components/fabricui/input";
import { Switch, SwitchRow } from "@/components/fabricui/switch";
import { Button } from "@/components/fabricui/button";
import { Slides, Variant } from "@/components/docs/slides";
import "./tabs-demo.css";

const Setting = ({ id, name, hint, on }: { id: string; name: string; hint: string; on: boolean }) => (
  <SwitchRow className="setting">
    <div className="setting__text"><div className="setting__name" id={id}>{name}</div><div className="setting__hint">{hint}</div></div>
    <Switch defaultChecked={on} aria-labelledby={id} />
  </SwitchRow>
);

const PANELS = [
  {
    value: "account", label: "Account", content: <>
      <h2 className="panel__title">Account</h2>
      <p className="panel__desc">Update your name and how people find you.</p>
      <div className="panel__fields">
        <Field><FieldLabel>Name</FieldLabel><Input defaultValue="Mira Chen" autoComplete="off" /></Field>
        <Field><FieldLabel>Username</FieldLabel><Input defaultValue="mira" autoComplete="off" /></Field>
      </div>
      <div className="panel__foot"><Button variant="primary">Save changes</Button></div>
    </>,
  },
  {
    value: "password", label: "Password", content: <>
      <h2 className="panel__title">Password</h2>
      <p className="panel__desc">Use at least 12 characters. You&apos;ll stay signed in here.</p>
      <div className="panel__fields">
        <Field><FieldLabel>Current password</FieldLabel><Input type="password" autoComplete="current-password" /></Field>
        <Field><FieldLabel>New password</FieldLabel><Input type="password" autoComplete="new-password" /></Field>
      </div>
      <div className="panel__foot"><Button variant="primary">Update password</Button></div>
    </>,
  },
  {
    value: "notifications", label: "Notifications", content: <>
      <h2 className="panel__title">Notifications</h2>
      <p className="panel__desc">Choose what reaches your inbox.</p>
      <div className="panel__fields" style={{ gap: 0 }}>
        <Setting id="set-mentions" name="Comments and mentions" hint="When someone replies or tags you" on />
        <Setting id="set-updates" name="Product updates" hint="A short note when something ships" on={false} />
      </div>
      <div className="panel__foot"><Button variant="primary">Save preferences</Button></div>
    </>,
  },
];

/**
 * Segmented: the line below says what the choice means, swapping with a quick fade.
 */
const NOTES: Record<string, string> = {
  daily: "Every morning at 8, if anything changed.",
  weekly: "One email every Monday morning.",
  monthly: "A short recap on the first of the month.",
  never: "No emails. You can still check in any time.",
};
function Digest() {
  const note = React.useRef<HTMLParagraphElement>(null);
  const t = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(t.current), []);
  return (
    <div className="demo-tabs fui-tabs seg-screen">
      <div className="seg-label" id="freq-l">Email digest</div>
      <Segmented
        aria-labelledby="freq-l"
        name="freq"
        defaultValue="weekly"
        options={[{ value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }, { value: "never", label: "Never" }]}
        onValueChange={v => {
          const n = note.current!;
          n.setAttribute("data-out", "");
          clearTimeout(t.current);
          t.current = setTimeout(() => { n.textContent = NOTES[v]; n.removeAttribute("data-out"); }, 140);
        }}
      />
      <p ref={note} className="seg-note" aria-live="polite" dangerouslySetInnerHTML={{ __html: NOTES.weekly }} />
    </div>
  );
}

// the same two screens as the original Tabs page
export default function TabsDemo() {
  return (
    <Slides labels={["With panels", "Segmented"]}>
      <Variant label="With panels"><div className="demo-tabs"><Tabs label="Settings" items={PANELS} /></div></Variant>
      <Variant label="Segmented"><Digest /></Variant>
    </Slides>
  );
}
