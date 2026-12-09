
import * as React from "react";
import { Skeleton as S, Loadable } from "@/components/fabricui/skeleton";
import { Skeleton as Glint } from "@/lib/fabricui/skeleton-engine";
import { ClothDrop } from "@/lib/fabricui/cloth-drop";
import { Dither } from "@/lib/fabricui/dither";
import { Avatar } from "@/components/fabricui/avatar";
import { Badge } from "@/components/fabricui/badge";
import { Button } from "@/components/fabricui/button";
import { Slides, Variant } from "@/components/docs/slides";
import "./skeleton-demo.css";

/**
 * Each screen loads when you arrive on it, and again on Replay. Loading lasts
 * exactly two passes of its shimmer (the dither glint, or the fabric wave),
 * so there's time to see what it is; then the content comes in and stays.
 */
const PASSES = 2;

/**
 * The article's cover: a little landscape in the library's dither (sky, a
 * sun, two hills), made from 2px dots and kept as an image.
 */
function cover(el: HTMLElement) {
  const BAYER = Dither.T4;
  const { width: w, height: h } = el.getBoundingClientRect();
  if (!w) return;
  const dpr = Math.max(1, devicePixelRatio || 1), cell = 2.5;
  const cv = document.createElement("canvas");
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--fabric-text").trim();
  g.globalAlpha = 0.5;
  const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const u = (x + 0.5) * cell / w, v = (y + 0.5) * cell / h;
    const sun = Math.exp(-(((u - 0.7) * w / h) ** 2 + (v - 0.42) ** 2) / 0.03);
    let f = 0.04 + 0.22 * v + 0.9 * sun;                                  // sky, lighter low down
    const far = 0.62 + 0.08 * Math.sin(u * 5.2 + 0.6) + 0.03 * Math.sin(u * 13 + 2);
    const near = 0.76 + 0.07 * Math.sin(u * 3.1 + 2.4);
    if (v > far) f = 0.34 + 0.25 * (v - far);                             // far hill
    if (v > near) f = 0.6 + 0.4 * (v - near);                             // near hill
    if (f > BAYER[(y % 4) * 4 + (x % 4)]) g.fillRect(x * cell + 0.35, y * cell + 0.35, cell - 0.7, cell - 0.7);
  }
  const img = document.createElement("img");
  img.alt = "";
  img.src = cv.toDataURL("image/png");
  el.replaceChildren(img);
}

/** One screen: loads each time it's shown (visit) and on Replay, for two passes of its shimmer. */
function Screen({ active, visit, fabric = false, children }: { active: boolean; visit: number; fabric?: boolean; children: (loading: boolean, paused: boolean) => React.ReactNode }) {
  const root = React.useRef<HTMLDivElement>(null);
  const [replays, setReplays] = React.useState(0);
  const [done, setDone] = React.useState("");
  const run = `${visit}-${replays}`;
  const loading = done !== run;
  React.useEffect(() => {
    if (!active) return;
    const box = root.current!.querySelector(".loadable")!;
    // the fabric's wave: the second crest is off the card a little before its period ends
    const ms = fabric ? Math.round(PASSES * ClothDrop.BILLOW_SWEEP * 1000 * 0.95) : Glint.passes(box, PASSES);
    const t = setTimeout(() => setDone(run), ms);
    return () => clearTimeout(t);
  }, [active, run, fabric]);
  return (
    <div ref={root} className="fui demo-skeleton sk-screen">
      {children(loading, !active)}
      <Button variant="ghost" size="sm" className="sk-replay" onClick={() => setReplays(r => r + 1)}>Replay</Button>
    </div>
  );
}

function Profile({ loading }: { loading: boolean }) {
  return (
    <Loadable
      loading={loading}
      className="sk-card"
      skeletonClassName="sk-col pf"
      contentClassName="sk-col pf"
      skeleton={<>
        <div className="sk-rowc pf-top">
          <S shape="circle" width={56} />
          <div className="sk-lines"><S width={110} /><S width={180} /></div>
        </div>
        <div className="pf-bio"><S /><S width="64%" /></div>
        <div className="sk-rowc pf-stats" style={{ padding: "3px 0" }}><S width={84} /><S width={78} /><S width={70} /></div>
        <div className="pf-actions"><S shape="block" height={34} /><S shape="block" height={34} /></div>
      </>}
    >
      <div className="sk-rowc pf-top">
        <Avatar size="lg" name="Mira Chen" weave status="online" aria-label="Mira Chen, online" />
        <div className="sk-lines"><span className="sk-name">Mira Chen</span><span className="sk-sub">Product designer · Acme Studio</span></div>
      </div>
      <p className="sk-text">Designing calm interfaces for tools people live in all day. Lately: cloth, dither and very small details.</p>
      <div className="sk-rowc pf-stats"><span><span className="sk-num">2,481</span> followers</span><span><span className="sk-num">312</span> following</span><span><span className="sk-num">86</span> projects</span></div>
      <div className="pf-actions"><Button variant="primary">Follow</Button><Button variant="soft">Message</Button></div>
    </Loadable>
  );
}

const COMMENTS = [
  { name: "Jon Park", time: "2m", text: "Can we keep the dither on the toasts? It makes them feel like part of the same family." },
  { name: "Ada Lee", time: "14m", text: "Shipped the new slider. Have a look." },
  { name: "Sam Rivera", time: "1h", text: "Tabs feel great with the goo slide, especially going backwards." },
];

function Feed({ loading }: { loading: boolean }) {
  return (
    <Loadable
      loading={loading}
      className="sk-card"
      skeletonClassName="sk-col fd"
      contentClassName="sk-col fd"
      skeleton={<>
        <div className="sk-rowc fd-head"><S width={88} /><S width={54} /></div>
        <div className="fd-list">
          <div className="fd-row"><S shape="circle" width={32} /><div className="fd-body"><div className="fd-line"><S width={72} /><S width={22} /></div><S width="100%" /><S width="46%" /></div></div>
          <div className="fd-row"><S shape="circle" width={32} /><div className="fd-body"><div className="fd-line"><S width={58} /><S width={22} /></div><S width="82%" /></div></div>
          <div className="fd-row"><S shape="circle" width={32} /><div className="fd-body"><div className="fd-line"><S width={84} /><S width={22} /></div><S width="100%" /><S width="30%" /></div></div>
        </div>
      </>}
    >
      <div className="sk-rowc fd-head"><span className="fd-head__title">Comments <Badge size="sm">3</Badge></span><span className="sk-sub">Newest</span></div>
      <div className="fd-list">
        {COMMENTS.map(c => (
          <div className="fd-row" key={c.name}><Avatar size="sm" name={c.name} weave /><div className="fd-body"><div className="fd-line"><span className="sk-name">{c.name}</span><span className="fd-time">{c.time}</span></div><p className="sk-text">{c.text}</p></div></div>
        ))}
      </div>
    </Loadable>
  );
}

function Article({ loading }: { loading: boolean }) {
  const art = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => { cover(art.current!); }, []);
  return (
    <Loadable
      loading={loading}
      className="sk-card"
      skeletonClassName="sk-col ar"
      contentClassName="sk-col ar"
      skeleton={<>
        <S shape="block" height={128} style={{ borderRadius: "var(--fabric-cell-radius)" }} />
        <div className="sk-rowc ar-meta"><S shape="block" width={58} height={18} /><S width={64} /></div>
        <div className="ar-text"><S shape="block" width={250} height={16} /><S /><S width="78%" /></div>
        <div className="sk-rowc ar-author" style={{ gap: 8 }}><S shape="circle" width={24} /><S width={120} /></div>
      </>}
    >
      <div ref={art} className="ar-cover" data-name="Three effects" aria-hidden="true" />
      <div className="sk-rowc ar-meta"><Badge size="sm" variant="outline">Journal</Badge><span className="sk-sub">4 min read</span></div>
      <div className="ar-text">
        <h2 className="ar-title">Three effects, and only three</h2>
        <p className="sk-text">Fabric for things that drop and open, dither for texture and light, goo for things that slide.</p>
      </div>
      <div className="sk-rowc ar-author"><Avatar size="xs" name="Ada Lee" weave /><span className="sk-sub">Ada Lee · Nov 28</span></div>
    </Loadable>
  );
}

const DAYS = [["M", 46], ["T", 62], ["W", 54], ["T", 71], ["F", 58], ["S", 80], ["S", 92]] as const;

function Stats({ loading, paused }: { loading: boolean; paused: boolean }) {
  const bar = (h: number) => <S shape="block" width="auto" height={h} style={{ flex: 1, borderRadius: 6 }} />;
  return (
    <Loadable
      fabric
      paused={paused}
      loading={loading}
      className="sk-card"
      skeletonClassName="sk-col st"
      contentClassName="sk-col st"
      skeleton={<>
        <div className="sk-rowc st-head"><S width={104} /><S shape="block" width={76} height={18} /></div>
        <div className="sk-rowc st-figure"><S shape="block" width={112} height={24} /><S shape="block" width={46} height={18} /></div>
        <div className="st-chart">{bar(40)}{bar(54)}{bar(47)}{bar(62)}{bar(51)}{bar(70)}{bar(80)}</div>
        <S width={150} style={{ margin: "3px 0" }} />
      </>}
    >
      <div className="sk-rowc st-head"><span className="st-label">Weekly visitors</span><Badge size="sm" variant="outline">Last 7 days</Badge></div>
      <div className="sk-rowc st-figure"><span className="st-number">12,480</span><Badge size="sm" variant="success">+8.2%</Badge></div>
      <div className="st-chart" role="img" aria-label="Visitors per day, rising to a high today">
        {DAYS.map(([d, v], i) => <div className="st-day" key={i} data-today={i === 6 ? "" : undefined}><i style={{ "--v": `${v}%` } as React.CSSProperties} /><span>{d}</span></div>)}
      </div>
      <span className="st-foot">vs. 11,534 the week before</span>
    </Loadable>
  );
}

// the same four screens as the original Skeleton page
export default function SkeletonDemo() {
  const [shown, setShown] = React.useState(0);
  const [visits, setVisits] = React.useState([1, 0, 0, 0]);
  const show = (i: number) => {
    if (i === shown) return;           // (a drag reports the same screen; leave it playing)
    setShown(i);
    setVisits(v => v.map((x, k) => (k === i ? x + 1 : x)));
  };
  return (
    <Slides labels={["Profile", "Feed", "Article", "Fabric"]} onChange={show}>
      <Variant label="Profile"><Screen active={shown === 0} visit={visits[0]}>{l => <Profile loading={l} />}</Screen></Variant>
      <Variant label="Feed"><Screen active={shown === 1} visit={visits[1]}>{l => <Feed loading={l} />}</Screen></Variant>
      <Variant label="Article"><Screen active={shown === 2} visit={visits[2]}>{l => <Article loading={l} />}</Screen></Variant>
      <Variant label="Fabric"><Screen active={shown === 3} visit={visits[3]} fabric>{(l, p) => <Stats loading={l} paused={p} />}</Screen></Variant>
    </Slides>
  );
}
