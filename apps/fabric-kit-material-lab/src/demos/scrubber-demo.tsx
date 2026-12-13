
import * as React from "react";
import { Scrubber, type ScrubberItem } from "@/components/fabricui/scrubber";
import { Slides, Variant } from "@/components/docs/slides";
import "./scrubber-demo.css";

// a long thread: each question a landmark, the replies between
const THREAD: ScrubberItem[] = [
  ["Kick-off: what are we shipping in Q3?", "Three launches, one migration. Owners and dates below.", 2],
  ["Launch 1 · Billing redesign", "Invoices move into the dashboard; the old portal retires."],
  ["Launch 2 · Team spaces", "Shared folders with roles. Beta with twelve customers."],
  ["Launch 3 · Offline mode", "Drafts save locally and sync when the connection is back."],
  ["Can offline ship before team spaces?", "It depends on the sync layer. Let's check with platform.", 2],
  ["Platform: sync is ready", "The new sync layer is in staging and passes the soak test."],
  ["Then offline goes first", "Moved to week 6. Team spaces follow in week 9."],
  ["Design review notes", "Empty states need another pass; the share sheet is approved."],
  ["Who owns the migration?", "Mira takes it, with Jon on the data checks.", 2],
  ["Migration plan", "Dual-write for two weeks, then read from the new store."],
  ["Rollback", "One flag flips reads back; writes keep going to both."],
  ["Risks", "Large workspaces take longer to backfill. We'll batch them."],
  ["What does support need from us?", "A help-centre page and a macro for billing questions.", 2],
  ["Help-centre draft", "Written; review by Friday."],
  ["Status page", "A maintenance window on the 14th, 02:00–03:00 UTC."],
  ["Launch checklist", "Twenty items. Seventeen done, three waiting on legal."],
  ["Anything blocking?", "Legal sign-off on the new terms.", 2],
  ["Legal: signed off", "The terms are approved with two small wording changes."],
  ["Wrap-up", "Dates locked. Next check-in on Monday."],
].map(([title, detail, weight], i) => ({ id: "t" + i, title: title as string, detail: detail as string, weight: (weight as 1 | 2) ?? 1 }));

// a talk along a timeline: each chapter a landmark, the moments in it between
const CHAPTERS: [string, [string, string][]][] = [
  ["0:00 · Intro", [["0:40", "Why interfaces should feel like materials"], ["1:25", "What we'll build"], ["2:10", "The three effects"]]],
  ["3:00 · Cloth", [["3:35", "Points joined by springs"], ["4:20", "A pull back to flat"], ["5:05", "Taking hold of a point"], ["5:50", "Creases go round, never sharp"], ["6:30", "Letting go"]]],
  ["7:15 · Folding a map", [["7:50", "Three folds, one timeline"], ["8:35", "Minimum-jerk easing"], ["9:20", "The printed back"], ["10:00", "Drawing it as a texture"]]],
  ["10:45 · Dither", [["11:20", "Light in stepped dots"], ["12:00", "A 4×4 Bayer matrix"], ["12:40", "Centred thresholds"], ["13:15", "On a progress bar"], ["13:50", "Fog over a city"]]],
  ["14:30 · Goo", [["15:05", "Blur plus a threshold"], ["15:45", "The slider's drop"], ["16:25", "Liquid that leans to the pointer"], ["17:00", "Merging blobs"]]],
  ["17:40 · Restraint", [["18:15", "Where no effect is right"], ["18:50", "Reduced motion"], ["19:30", "Nothing runs once it settles"]]],
  ["20:10 · Shipping", [["20:45", "Source in your repo"], ["21:20", "One command"], ["21:55", "Theme variables"]]],
  ["22:30 · Questions", [["23:10", "Does it work on phones?"], ["23:55", "Can I change the springs?"], ["24:40", "What's next"]]],
];
export const TALK: ScrubberItem[] = CHAPTERS.flatMap(([chapter, moments], c) => [
  { id: "c" + c, title: chapter, detail: `Chapter ${c + 1} of ${CHAPTERS.length}`, weight: 2 as const },
  ...moments.map(([t, what], m) => ({ id: `c${c}m${m}`, title: `${t} · ${what}`, detail: chapter.split(" · ")[1] })),
]);

function Vertical() {
  const [at, setAt] = React.useState(0);
  return (
    <div className="demo-scrub demo-scrub--v">
      <Scrubber items={THREAD} value={at} onSelect={setAt} label="Jump to a message" />
    </div>
  );
}

function Horizontal() {
  const [at, setAt] = React.useState(0);
  return (
    <div className="demo-scrub demo-scrub--h">
      <Scrubber items={TALK} value={at} onSelect={setAt} orientation="horizontal" label="Jump to a chapter" />
    </div>
  );
}

export default function ScrubberDemo() {
  return (
    <Slides labels={["Vertical", "Horizontal"]}>
      <Variant label="Vertical"><Vertical /></Variant>
      <Variant label="Horizontal"><Horizontal /></Variant>
    </Slides>
  );
}
