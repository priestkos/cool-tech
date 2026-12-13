
import * as React from "react";
import { Progress, ProgressRing, ProgressSteps } from "@/components/fabricui/progress";
import { Button } from "@/components/fabricui/button";
import { Progress as Bars } from "@/lib/fabricui/progress-engine";
import { Slides, Variant } from "@/components/docs/slides";
import "@/components/fabricui/badge.css";
import "./progress-demo.css";

const useIsoLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

// text the page's script owns: React writes it once and never again
const H = (html: string) => ({ dangerouslySetInnerHTML: { __html: html } });

// Hugeicons, as on the original page
const FILE = ["M8 7L16 7", "M8 11L12 11", "M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C12.9044 21.8623 12.9702 21.835 13.0345 21.8043C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z"];
const X = ["M18.9991 19L5 5.00098", "M19 5L5.00092 18.999"];
const Svg = ({ d }: { d: string[] }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{d.map(p => <path key={p} d={p} />)}</svg>;

/* ---------- the page's script (progress.html), scoped to this demo ---------- */
type Bar = { set: (v: number, o?: { instant?: boolean }) => unknown; indeterminate: (on: boolean) => unknown };
const TICK = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14L8.5 17.5L19 6.5" /></svg>`;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
// text that changes state eases in; plain number ticks just update
function swap(el: HTMLElement, html: string) {
  el.innerHTML = html;
  el.classList.remove("pg-swap");
  void el.offsetWidth;
  el.classList.add("pg-swap");
}
// each demo runs as a little script; a new run (or leaving the screen) ends the old one
function runner(fn: (gone: () => boolean) => Promise<void>) {
  let run = 0;
  return {
    start() { const id = ++run; fn(() => id !== run); },
    stop() { run++; },
  };
}

function script(root: HTMLElement, signal: AbortSignal) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = root) => r.querySelector(s) as T;
  const bar = (el: HTMLElement) => Bars.get(el) as Bar;
  const on = (el: HTMLElement, fn: () => void) => el.addEventListener("click", fn, { signal });

  /* ---------- 1. Upload: uneven chunks, like a real network ---------- */
  const up = $("[data-demo=upload]");
  const upBar = bar($(".progress", up));
  const SIZE = 18.4;
  const upload = runner(async gone => {
    const meta = $("[data-meta]", up), pct = $("[data-pct]", up), cancel = $("[data-cancel]", up);
    $(".progress", up).removeAttribute("data-state");
    upBar.set(0, { instant: true });
    cancel.hidden = false;
    pct.textContent = "0%";
    meta.textContent = "Starting…";
    let v = 0;
    const t0 = performance.now();
    await sleep(500);
    while (v < 100) {
      if (gone()) return;
      const stall = Math.random() < 0.15;
      v = Math.min(100, v + (stall ? 1 : 4 + Math.random() * 10));
      upBar.set(v);
      pct.textContent = Math.round(v) + "%";
      const secs = ((performance.now() - t0) / v) * (100 - v) / 1000;
      meta.textContent = `${(SIZE * v / 100).toFixed(1)} of ${SIZE} MB · ${v < 100 ? Math.max(1, Math.round(secs)) + "s left" : "finishing"}`;
      await sleep(stall ? 700 : 260 + Math.random() * 320);
    }
    if (gone()) return;
    await sleep(350);
    $(".progress", up).dataset.state = "done";
    cancel.hidden = true;
    swap(pct, `<span class="pg-ok">${TICK}Uploaded</span>`);
    swap(meta, `${SIZE} MB · just now`);
  });
  on($("[data-cancel]", up), () => {
    upload.stop();
    $(".progress", up).dataset.state = "paused";
    $("[data-cancel]", up).hidden = true;
    swap($("[data-pct]", up), "");
    swap($("[data-meta]", up), "Upload canceled");
  });

  /* ---------- 2. Export: unknown at first, then counted ---------- */
  const ex = $("[data-demo=export]");
  const exEl = $(".progress", ex), exBar = bar(exEl);
  const exporting = runner(async gone => {
    const title = $("[data-title]", ex), meta = $("[data-meta]", ex), pct = $("[data-pct]", ex);
    exEl.removeAttribute("data-state");
    exBar.set(0, { instant: true });
    exBar.indeterminate(true);
    title.textContent = "Preparing your export";
    meta.textContent = "Gathering frames, this can take a moment";
    pct.textContent = "";
    await sleep(3600);
    if (gone()) return;
    // now we know how much there is: the band hands over to a real fill
    exBar.indeterminate(false);
    swap(title, "Exporting 24 frames");
    for (let f = 1; f <= 24; f++) {
      exBar.set((f / 24) * 100);
      pct.textContent = Math.round((f / 24) * 100) + "%";
      meta.textContent = `Frame ${f} of 24`;
      await sleep(150 + Math.random() * 120);
      if (gone()) return;
    }
    await sleep(300);
    exEl.dataset.state = "done";
    swap(title, "Export ready");
    swap(meta, "24 frames · 6.2 MB");
    swap(pct, `<span class="pg-ok">${TICK}Done</span>`);
  });

  /* ---------- 3. Circular ---------- */
  const sy = $("[data-demo=sync]");
  const ringEl = $(".progress-ring", sy), ring = bar(ringEl);
  const FILES = ["Buttons.fig", "Inputs.fig", "Icons / Hugeicons.fig", "Tokens.json", "Dialogs.fig", "Menus.fig", "Avatars.fig", "Charts.fig", "Toasts.fig", "Tabs.fig"];
  const syncing = runner(async gone => {
    const q = (k: string) => $(`[data-${k}]`, sy);
    const put = (k: string, h: string) => { q(k).innerHTML = h; };
    ringEl.removeAttribute("data-state");
    ring.set(0, { instant: true });
    q("ring").innerHTML = `<b data-pct>0%</b><small>synced</small>`;
    put("badge", `<span class="fui fui-badge badge badge--sm badge--dot badge--busy">Syncing</span>`);
    put("files", `0 <span>/ 128</span>`);
    put("speed", "—");
    put("left", "—");
    put("current", "Waiting to start…");
    await sleep(400);
    let n = 0;
    const t0 = performance.now();
    while (n < 128) {
      if (gone()) return;
      n = Math.min(128, n + 3 + Math.floor(Math.random() * 9));
      const v = (n / 128) * 100;
      ring.set(v);
      q("pct").textContent = Math.round(v) + "%";
      put("files", `${n} <span>/ 128</span>`);
      put("speed", `${(1.8 + Math.random() * 1.4).toFixed(1)} MB/s`);
      const secs = ((performance.now() - t0) / n) * (128 - n) / 1000;
      put("left", n < 128 ? `${Math.max(1, Math.round(secs))}s` : "—");
      put("current", `Syncing ${FILES[n % FILES.length]}`);
      await sleep(140 + Math.random() * 160);
    }
    await sleep(350);
    if (gone()) return;
    ringEl.dataset.state = "done";
    q("ring").innerHTML = `<span class="pg-ok">${TICK}</span>`;
    swap(q("badge"), `<span class="fui fui-badge badge badge--sm badge--success badge--dot">Up to date</span>`);
    put("speed", "—");
    swap(q("left"), `<span class="pg-ok">Done</span>`);
    swap(q("current"), "Last synced just now");
  });

  /* ---------- 4. Steps ---------- */
  const st = $("[data-demo=steps]");
  const stEl = $(".progress-steps", st), steps = bar(stEl);
  const STEPS = [
    ["Name your workspace", "It's what your team will see when they join. You can change it later."],
    ["Invite your team", "Add people by email. They'll get a link to join this workspace."],
    ["Connect your tools", "Bring in files from the tools you already use, or skip this for now."],
    ["Pick a theme", "Light, dark or match the system. Everyone can choose their own."],
  ];
  let step = 0;
  function showStep(k: number, instant?: boolean) {
    step = Math.max(0, Math.min(STEPS.length, k));
    steps.set(step, { instant });
    const done = step === STEPS.length;
    stEl.toggleAttribute("data-state", done);
    if (done) stEl.dataset.state = "done";
    const [title, desc] = done ? ["You're all set", "Your workspace is ready. Invite more people any time from settings."] : STEPS[step];
    const put = instant ? (el: HTMLElement, h: string) => { el.innerHTML = h; } : swap;
    put($("[data-count]", st), done ? "Setup complete" : `Step ${step + 1} of ${STEPS.length}`);
    put($("[data-title]", st), title);
    put($("[data-desc]", st), desc);
    $<HTMLButtonElement>("[data-back]", st).disabled = step === 0;
    $("[data-next]", st).textContent = done ? "Start over" : step === STEPS.length - 1 ? "Finish" : "Continue";
  }
  on($("[data-next]", st), () => showStep(step === STEPS.length ? 0 : step + 1));
  on($("[data-back]", st), () => showStep(step - 1));
  showStep(0, true);

  /* ---------- 5. Sizes: fill in from empty ---------- */
  const sizes = runner(async gone => {
    const bars = [...root.querySelectorAll<HTMLElement>("[data-demo=sizes] .progress")];
    bars.forEach(b => bar(b).set(0, { instant: true }));
    await sleep(250);
    for (const b of bars) {
      if (gone()) return;
      bar(b).set(+b.dataset.to!);
      await sleep(90);
    }
  });

  /* ---------- screens ---------- */
  const demos = [upload, exporting, syncing, null, sizes];
  const screens = [...root.querySelectorAll<HTMLElement>(".docs-slide")];
  screens.forEach((s, i) => { const r = s.querySelector<HTMLElement>(".pg-replay"); if (r) on(r, () => demos[i]?.start()); });
  let current = -1;
  function show(i: number) {
    if (i === current) return;           // (a drag reports the same screen)
    if (current >= 0) demos[current]?.stop();
    current = i;
    demos[i]?.start();
  }
  show(0);
  return { show, stop: () => demos.forEach(d => d?.stop()) };
}

// the same five screens as the original Progress page
export default function ProgressDemo() {
  const root = React.useRef<HTMLDivElement>(null);
  const api = React.useRef<{ show: (i: number) => void } | null>(null);
  useIsoLayoutEffect(() => {
    const ac = new AbortController();
    const s = script(root.current!, ac.signal);
    api.current = s;
    return () => { ac.abort(); s.stop(); api.current = null; };
  }, []);
  return (
    <div ref={root} style={{ display: "contents" }}>
      <Slides labels={["Upload", "Export", "Circular", "Steps", "Sizes"]} onChange={i => api.current?.show(i)}>
        <Variant label="Upload">
          <div className="fui demo-progress pg-screen">
            <div className="pg-card" data-demo="upload">
              <div className="pg-head">
                <span className="pg-file__icon"><Svg d={FILE} /></span>
                <div className="pg-text"><span className="pg-name">brand-assets.zip</span><span className="pg-meta" data-meta {...H("Starting…")} /></div>
                <span className="pg-pct" data-pct aria-live="polite" {...H("0%")} />
                <Button variant="ghost" size="sm" className="pg-iconbtn" aria-label="Cancel upload" data-cancel><Svg d={X} /></Button>
              </div>
              <Progress aria-label="Uploading brand-assets.zip" />
            </div>
            <Button variant="ghost" size="sm" className="pg-replay">Replay</Button>
          </div>
        </Variant>
        <Variant label="Export">
          <div className="fui demo-progress pg-screen">
            <div className="pg-card" data-demo="export">
              <div className="pg-head">
                <div className="pg-text"><span className="pg-name" data-title {...H("Preparing your export")} /><span className="pg-meta" data-meta {...H("Gathering frames, this can take a moment")} /></div>
                <span className="pg-pct" data-pct aria-live="polite" />
              </div>
              <Progress aria-label="Export" indeterminate />
            </div>
            <Button variant="ghost" size="sm" className="pg-replay">Replay</Button>
          </div>
        </Variant>
        <Variant label="Circular">
          <div className="fui demo-progress pg-screen">
            <div className="pg-card pg-sync" data-demo="sync">
              <div className="pg-sync__head">
                <div className="pg-text"><span className="pg-name">Design library</span><span className="pg-meta">Acme Studio · 128 components</span></div>
                <span data-badge {...H(`<span class="fui fui-badge badge badge--sm badge--dot badge--busy">Syncing</span>`)} />
              </div>
              <div className="pg-sync__body">
                <ProgressRing aria-label="Syncing design library" size={104}><span className="pg-ring-val" data-ring {...H("<b data-pct>0%</b><small>synced</small>")} /></ProgressRing>
                <dl className="pg-stats">
                  <div><dt>Files</dt><dd data-files {...H("0 <span>/ 128</span>")} /></div>
                  <div><dt>Speed</dt><dd data-speed {...H("—")} /></div>
                  <div><dt>Time left</dt><dd data-left {...H("—")} /></div>
                </dl>
              </div>
              <div className="pg-sync__foot">
                <Svg d={FILE} />
                <span className="pg-meta" data-current {...H("Waiting to start…")} />
              </div>
            </div>
            <Button variant="ghost" size="sm" className="pg-replay">Replay</Button>
          </div>
        </Variant>
        <Variant label="Steps">
          <div className="fui demo-progress pg-screen">
            <div className="pg-card" data-demo="steps">
              <div className="pg-copy" aria-live="polite">
                <span className="pg-eyebrow" data-count {...H("Step 1 of 4")} />
                <h2 className="pg-title" data-title {...H("Name your workspace")} />
                <p className="pg-desc" data-desc {...H("It's what your team will see when they join. You can change it later.")} />
              </div>
              <ProgressSteps aria-label="Workspace setup" steps={4} />
              <div className="pg-actions">
                <Button variant="soft" data-back>Back</Button>
                <Button variant="primary" data-next {...H("Continue")} />
              </div>
            </div>
          </div>
        </Variant>
        <Variant label="Sizes">
          <div className="fui demo-progress pg-screen">
            <div className="pg-card" data-demo="sizes" style={{ gap: 20 }}>
              <div className="pg-size"><div className="pg-size__row"><span className="pg-meta">Small</span><span className="pg-pct">32%</span></div><Progress size="sm" aria-label="Small" data-to="32" /></div>
              <div className="pg-size"><div className="pg-size__row"><span className="pg-meta">Default</span><span className="pg-pct">58%</span></div><Progress aria-label="Default" data-to="58" /></div>
              <div className="pg-size"><div className="pg-size__row"><span className="pg-meta">Large</span><span className="pg-pct">84%</span></div><Progress size="lg" aria-label="Large" data-to="84" /></div>
            </div>
            <Button variant="ghost" size="sm" className="pg-replay">Replay</Button>
          </div>
        </Variant>
      </Slides>
    </div>
  );
}
