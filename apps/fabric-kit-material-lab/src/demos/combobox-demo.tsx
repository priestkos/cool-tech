
import * as React from "react";
import { Combobox, avatarLead, type ComboboxHandle } from "@/components/fabricui/combobox";
import { Slides, Variant } from "@/components/docs/slides";
import "./combobox-demo.css";

/* ---------- One: assign a person ---------- */
const PEOPLE = [
  ["mira", "Mira Chen", "Design", "Suggested"], ["jon", "Jon Park", "Engineering", "Suggested"], ["ada", "Ada Lee", "Engineering", "Suggested"],
  ["sam", "Sam Rivera", "Research", "Everyone"], ["noah", "Noah Kim", "Design", "Everyone"], ["lena", "Lena Ortiz", "Marketing", "Everyone"],
  ["theo", "Theo Grant", "Support", "Everyone"], ["iris", "Iris Novak", "Engineering", "Everyone"],
];
const PEOPLE_OPTIONS = PEOPLE.map(([value, label, meta, group]) => ({ value, label, meta, group, lead: avatarLead(label) }));
const INVITE = {
  label: (q: string) => `Invite ${q}`,
  make: (q: string) => ({ value: "invite:" + q, label: q, meta: "Invited", lead: `<span class="avatar avatar--xs">${q[0].toUpperCase()}</span>` }),
};

/* ---------- Several: labels as chips ---------- */
// Tailwind 500s (red, emerald, purple, blue, teal, orange, pink, indigo), as in the Mono label designs
const LABELS = [
  { value: "bug", label: "Bug", dot: "#ef4444" },
  { value: "feature", label: "Feature", dot: "#10b981" },
  { value: "design", label: "Design", dot: "#a855f7" },
  { value: "docs", label: "Docs", dot: "#3b82f6" },
  { value: "research", label: "Research", dot: "#14b8a6" },
  { value: "performance", label: "Performance", dot: "#f97316" },
  { value: "accessibility", label: "Accessibility", dot: "#ec4899" },
  { value: "onboarding", label: "Onboarding", dot: "#6366f1" },
];
const CREATE = {
  label: (q: string) => `Create ${q}`,
  make: (q: string) => ({ value: q.toLowerCase().replace(/\s+/g, "-"), label: q, dot: "var(--fabric-neutral)" }),
};

// the same two screens as the original Combobox page
export default function ComboboxDemo() {
  const one = React.useRef<ComboboxHandle>(null);
  const several = React.useRef<ComboboxHandle>(null);
  return (
    <Slides labels={["One", "Several"]} onChange={() => { one.current?.close({ restore: true }); several.current?.close({ restore: true }); }}>
      <Variant label="One">
        <div className="demo-combobox cbp-screen">
          <Combobox ref={one} label="Assign to" placeholder="Search people" defaultValue="ada" options={PEOPLE_OPTIONS} create={INVITE} empty={q => `No one matches “${q}”`} />
        </div>
      </Variant>
      <Variant label="Several">
        <div className="demo-combobox cbp-screen">
          <Combobox ref={several} multiple label="Labels" placeholder="Add labels" defaultValue={["design", "feature"]} options={LABELS} create={CREATE} empty={q => `No labels match “${q}”`} />
        </div>
      </Variant>
    </Slides>
  );
}
