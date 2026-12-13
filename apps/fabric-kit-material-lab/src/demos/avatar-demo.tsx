
import * as React from "react";
import { Avatar, AvatarStack, AvatarSpeaker, type AvatarStatus } from "@/components/fabricui/avatar";
import { TooltipProvider, type TooltipProviderHandle } from "@/components/fabricui/tooltip";
import { Slides, Variant } from "@/components/docs/slides";
import "./avatar-demo.css";

const FILL: React.CSSProperties = { position: "absolute", inset: 0 };

/** Text that fades up and out, then the new text in (the page's swap()). */
function Swap({ text }: { text: string }) {
  const el = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const span = el.current!;
    if (span.textContent === text) return;
    span.setAttribute("data-out", "");
    const t = setTimeout(() => { span.textContent = text; span.removeAttribute("data-out"); }, 150);
    return () => clearTimeout(t);
  }, [text]);
  return <span ref={el} className="swap" />;
}

const SPEAKERS = [{ name: "Mira Chen", short: "Mira" }, { name: "Jon Park", short: "Jon" }, { name: "Ada Lee", short: "Ada" }];

/* Speaking: whoever's talking ripples like cloth; it moves from person to person while this screen shows. */
function Speaking({ run }: { run: number }) {
  const [who, setWho] = React.useState(-1);
  React.useEffect(() => {
    if (!run) return;
    const next = () => setWho(w => (w + 1) % SPEAKERS.length);
    const first = setTimeout(next);
    const t = setInterval(next, 3000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [run]);
  return (
    <div className="demo-avatar av-screen">
      <div className="av-call">
        {SPEAKERS.map((s, i) => (
          <div className="av-speaker" key={s.name}>
            <AvatarSpeaker speaking={run > 0 && who === i}><Avatar size="lg" name={s.name} weave /></AvatarSpeaker>
            <span className="av-name">{s.short}</span>
          </div>
        ))}
      </div>
      <p className="av-hint av-speaking" aria-live="polite"><Swap text={who < 0 ? "" : `${SPEAKERS[who].short} is speaking`} /></p>
    </div>
  );
}

/* Group: the stack fans open on hover; names come from the Tooltip. */
function Group() {
  return (
    <div className="demo-avatar av-screen">
      <div className="av-group">
        <AvatarStack aria-label="People in this file">
          {["Mira Chen", "Jon Park", "Ada Lee", "Sam Rivera", "Noor Haddad"].map(n => <Avatar key={n} as="button" size="md" name={n} weave data-tip={n} />)}
          <Avatar as="button" size="md" className="avatar--more" aria-label="3 more: Theo, Kai and Lin" data-tip="Theo, Kai and Lin">+3</Avatar>
        </AvatarStack>
        <p className="av-hint">Hover the group: it opens, and each person has a tooltip.</p>
      </div>
    </div>
  );
}

/* Status: click someone to move them to the next status; the dot pops. */
const ORDER: AvatarStatus[] = ["online", "away", "busy", "offline"];
const LABEL = { online: "Online", away: "Away", busy: "Busy", offline: "Offline" };
const PEOPLE = [{ name: "Mira Chen", short: "Mira", status: "online" }, { name: "Jon Park", short: "Jon", status: "away" }, { name: "Ada Lee", short: "Ada", status: "busy" }, { name: "Sam Rivera", short: "Sam", status: "offline" }] as const;

function Status() {
  const [st, setSt] = React.useState<AvatarStatus[]>(PEOPLE.map(p => p.status));
  return (
    <div className="demo-avatar av-screen">
      <div className="av-people">
        {PEOPLE.map((p, i) => (
          <button
            key={p.name}
            className="av-person"
            type="button"
            aria-label={`${p.name}, ${LABEL[st[i]]}. Click to change status.`}
            onClick={() => setSt(s => s.map((x, k) => (k === i ? ORDER[(ORDER.indexOf(x) + 1) % ORDER.length] : x)))}
          >
            <Avatar size="lg" name={p.name} weave status={st[i]} decorative />
            <span className="av-name">{p.short}</span><span className="av-sub">{LABEL[st[i]]}</span>
          </button>
        ))}
      </div>
      <p className="av-hint">Click someone to change their status.</p>
    </div>
  );
}

function Sizes() {
  const sizes = ["xs", "sm", "md", "lg"] as const;
  return (
    <div className="demo-avatar av-screen">
      <div className="av-grid">
        <span className="av-rowlabel">Initials</span>
        {sizes.map(s => <Avatar key={s} size={s} name="Mira Chen" />)}
        <span className="av-rowlabel">Weave</span>
        {sizes.map(s => <Avatar key={s} size={s} name="Mira Chen" weave />)}
        <span />
        {[24, 32, 40, 56].map(n => <span key={n} className="av-size">{n}</span>)}
      </div>
    </div>
  );
}

// the same four screens as the original Avatar page
export default function AvatarDemo() {
  const tips = React.useRef<TooltipProviderHandle>(null);
  const SPEAKING = 0; // the Speaking screen's place
  const [run, setRun] = React.useState(1);
  return (
    <TooltipProvider ref={tips} className="demo-avatar" style={FILL}>
      <Slides
        labels={["Speaking", "Group", "Status", "Sizes"]}
        onChange={i => { tips.current?.hide(true); setRun(r => (i === SPEAKING ? r + 1 : 0)); }}
      >
        <Variant label="Speaking"><Speaking run={run} /></Variant>
        <Variant label="Group"><Group /></Variant>
        <Variant label="Status"><Status /></Variant>
        <Variant label="Sizes"><Sizes /></Variant>
      </Slides>
    </TooltipProvider>
  );
}
