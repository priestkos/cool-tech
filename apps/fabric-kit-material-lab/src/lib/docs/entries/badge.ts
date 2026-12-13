import type { DocEntry } from "../../docs";

const entry: DocEntry = {
  slug: "badge",
  title: "Badge",
  group: "Display",
  description: "Small labels for status, counts and tags.",
  files: ["components/fabricui/badge.tsx", "components/fabricui/badge.css", "lib/fabricui/badge-engine.js"],
  shared: [],
  usage: `"use client";

import * as React from "react";
import { Badge, BadgeCount, Tag } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";

export function Deploy() {
  return <Badge variant="success" dot>Live</Badge>;
}

export function Inbox({ unread }: { unread: number }) {
  return (
    <BadgeCount count={unread}>
      <Button variant="ghost" aria-label={\`Inbox, \${unread} unread\`}>…</Button>
    </BadgeCount>
  );
}

export function Filters() {
  const [tags, setTags] = React.useState(["Design", "Motion"]);
  return tags.map(t => (
    <Tag key={t} onRemove={() => setTags(l => l.filter(x => x !== t))}>{t}</Tag>
  ));
}`,
  props: [
    { name: "variant", type: '"default" | "solid" | "success" | "danger" | "outline"', default: '"default"', description: "Badge: grey, white, green, red, or just a ring." },
    { name: "size", type: '"md" | "sm"', default: '"md"', description: "Badge: 22px or 18px tall." },
    { name: "dot", type: "boolean", default: "false", description: "Badge: a status dot in the badge's own colour." },
    { name: "busy", type: "boolean", default: "false", description: "Badge: the dot breathes, for something in progress." },
    { name: "BadgeCount", type: "component", description: "A count on what it wraps (an icon button, say). count rolls to its new number, springs away at 0 and shows 99+ past 99. It's hidden from screen readers: put the count in the button's label." },
    { name: "Tag", type: "component", description: "A removable badge. onRemove is called once it has shrunk away and its neighbours have closed the gap: take it out of your list then. popDelay pops it in on mount; removeLabel names its close button." },
  ],
};

export default entry;
