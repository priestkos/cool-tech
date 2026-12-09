
import * as React from "react";
import { Badge, BadgeCount, Tag } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { Slides, Variant } from "@/components/docs/slides";
import "./badge-demo.css";

// Hugeicons, as on the original page
const Svg = ({ d }: { d: string[] }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{d.map(p => <path key={p} d={p} />)}</svg>
);
const TICK = ["M5 14L8.5 17.5L19 6.5"];
const ALERT = ["M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z", "M12 9V13", "M12.125 16.75H12M12.25 16.75C12.25 16.8881 12.1381 17 12 17C11.8619 17 11.75 16.8881 11.75 16.75C11.75 16.6119 11.8619 16.5 12 16.5C12.1381 16.5 12.25 16.6119 12.25 16.75Z"];
const BELL = ["M15.5 18C15.5 19.933 13.933 21.5 12 21.5C10.067 21.5 8.5 19.933 8.5 18", "M19.2311 18H4.76887C3.79195 18 3 17.208 3 16.2311C3 15.762 3.18636 15.3121 3.51809 14.9803L4.12132 14.3771C4.68393 13.8145 5 13.0514 5 12.2558V9.5C5 5.63401 8.13401 2.5 12 2.5C15.866 2.5 19 5.634 19 9.5V12.2558C19 13.0514 19.3161 13.8145 19.8787 14.3771L20.4819 14.9803C20.8136 15.3121 21 15.762 21 16.2311C21 17.208 20.208 18 19.2311 18Z"];
const MAIL = ["M2 6L8.91302 9.91697C11.4616 11.361 12.5384 11.361 15.087 9.91697L22 6", "M2.01577 13.4756C2.08114 16.5412 2.11383 18.0739 3.24496 19.2094C4.37608 20.3448 5.95033 20.3843 9.09883 20.4634C11.0393 20.5122 12.9607 20.5122 14.9012 20.4634C18.0497 20.3843 19.6239 20.3448 20.7551 19.2094C21.8862 18.0739 21.9189 16.5412 21.9842 13.4756C22.0053 12.4899 22.0053 11.5101 21.9842 10.5244C21.9189 7.45886 21.8862 5.92609 20.7551 4.79066C19.6239 3.65523 18.0497 3.61568 14.9012 3.53657C12.9607 3.48781 11.0393 3.48781 9.09882 3.53656C5.95033 3.61566 4.37608 3.65521 3.24495 4.79065C2.11382 5.92608 2.08114 7.45885 2.01576 10.5244C1.99474 11.5101 1.99475 12.4899 2.01577 13.4756Z"];

function Looks() {
  return (
    <div className="demo-badge bd-screen">
      <div className="bd-grid">
        <span className="bd-rowlabel">Looks</span>
        <div className="bd-set"><Badge>Draft</Badge><Badge variant="solid">New</Badge><Badge variant="success">Paid</Badge><Badge variant="danger">Overdue</Badge><Badge variant="outline">Beta</Badge></div>
        <span className="bd-rowlabel">With a mark</span>
        <div className="bd-set"><Badge variant="success" dot>Live</Badge><Badge dot>Draft</Badge><Badge variant="success"><Svg d={TICK} />Shipped</Badge><Badge variant="danger"><Svg d={ALERT} />Failed</Badge><Badge variant="outline" dot>Invited</Badge></div>
        <span className="bd-rowlabel">Small</span>
        <div className="bd-set"><Badge size="sm">Draft</Badge><Badge size="sm" variant="solid">New</Badge><Badge size="sm" variant="success">Paid</Badge><Badge size="sm" variant="danger">Overdue</Badge><Badge size="sm" variant="outline">Beta</Badge></div>
      </div>
    </div>
  );
}

const DEPLOYS = [
  { name: "acme-web", meta: "main · 2m ago", badge: <Badge variant="success" dot>Live</Badge> },
  { name: "docs", meta: "feat/search · just now", badge: <Badge busy>Building</Badge> },
  { name: "api", meta: "fix/auth · 14m ago", badge: <Badge variant="danger" dot>Failed</Badge> },
  { name: "blog", meta: "main · 3d ago", badge: <Badge variant="outline" dot>Paused</Badge> },
];

function Status() {
  return (
    <div className="demo-badge bd-screen">
      <div className="bd-list" aria-label="Deployments">
        {DEPLOYS.map(d => (
          <div className="bd-row" key={d.name}><div className="bd-row__text"><span className="bd-row__name">{d.name}</span><span className="bd-row__meta">{d.meta}</span></div>{d.badge}</div>
        ))}
      </div>
    </div>
  );
}

function Count() {
  const [n, setN] = React.useState({ bell: 3, mail: 12 });
  const label = (name: string, c: number) => `${name}, ${c ? c + " unread" : "no unread"}`;
  return (
    <div className="demo-badge bd-screen">
      <div className="bd-counts">
        <BadgeCount count={n.bell}>
          <Button variant="ghost" size="lg" className="bd-iconbtn" aria-label={label("Notifications", n.bell)} onClick={() => setN(s => ({ ...s, bell: 0 }))}><Svg d={BELL} /></Button>
        </BadgeCount>
        <BadgeCount count={n.mail}>
          <Button variant="ghost" size="lg" className="bd-iconbtn" aria-label={label("Inbox", n.mail)} onClick={() => setN(s => ({ ...s, mail: 0 }))}><Svg d={MAIL} /></Button>
        </BadgeCount>
      </div>
      <div className="bd-actions">
        <Button variant="soft" onClick={() => setN(s => (s.bell <= s.mail ? { ...s, bell: s.bell + 1 } : { ...s, mail: s.mail + 1 }))}>Add one</Button>
        <Button variant="ghost" onClick={() => setN({ bell: 0, mail: 0 })}>Mark all read</Button>
      </div>
    </div>
  );
}

const TAGS = ["Design", "Motion", "Typography", "Dark mode", "Components"];

function Tags() {
  // each Reset is a new generation of tags, popping in one after another
  const [gen, setGen] = React.useState(0);
  const [tags, setTags] = React.useState(TAGS);
  const reset = React.useRef<HTMLButtonElement>(null);
  return (
    <div className="demo-badge bd-screen">
      <div className="bd-tags-wrap">
        <span className="bd-rowlabel" id="filters-l">Filters</span>
        <div className="bd-tags" role="list" aria-labelledby="filters-l">
          {tags.map((t, i) => (
            <Tag
              key={`${gen}-${t}`}
              role="listitem"
              popDelay={gen ? 1 + i * 35 : 0}
              onRemove={() => {
                // focus is still on this tag's button only when it had no neighbour to pass to: it goes to Reset
                if (document.activeElement?.getAttribute("aria-label") === `Remove ${t}`) reset.current?.focus();
                setTags(l => l.filter(x => x !== t));
              }}
            >
              {t}
            </Tag>
          ))}
        </div>
        <Button ref={reset} variant="soft" size="sm" onClick={() => { setGen(g => g + 1); setTags(TAGS); }}>Reset</Button>
      </div>
    </div>
  );
}

// the same four screens as the original Badge page
export default function BadgeDemo() {
  return (
    <Slides labels={["Variants", "Status", "Count", "Tags"]}>
      <Variant label="Variants"><Looks /></Variant>
      <Variant label="Status"><Status /></Variant>
      <Variant label="Count"><Count /></Variant>
      <Variant label="Tags"><Tags /></Variant>
    </Slides>
  );
}
