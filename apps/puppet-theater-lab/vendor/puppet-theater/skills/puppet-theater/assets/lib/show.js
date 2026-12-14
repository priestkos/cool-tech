// Puppet Theater (c) 2026 nqkane, https://github.com/nqkane. MIT License, see LICENSE.
// show.js — the stage manager: runs a SHOW (acts made of beats), draws the story card, the title, the controls,
// and exposes a deterministic hook for captures.
//
//   import { play } from './lib/show.js';
//   play({ title, byline, theme, stage: { w, h }, cast(K) {...}, acts: [ { name, mood, set(K, cast) {...}, beats: [...] } ] });
//
// A BEAT is one sentence or two of story plus what the stage does while it is read:
//   { text: 'Pim bowed to the empty square.', who: 'optional speaker label', hold: seconds (default: reading time),
//     do: ({ pim, moon, stage, sound, at }) => { pim.act('bow'); at(1.2, () => moon.in()); } }
// `do` receives the cast and whatever the act's set() returned, by name. at(seconds, fn) schedules inside the beat;
// if the reader skips ahead, everything still pending runs at once, so the stage always ends a beat in its final state.
//
// URL parameters: ?beat=7 start there (no title), ?auto=0 wait for taps, ?mute, ?capture (fixed clock, no UI motion).
// Hook: window.__show = { ready, count, beats, goto(i, seconds), step(seconds), title(), end() }.

import { Theatre } from './stage.js';
import { Puppet, humanoid, GESTURES, LOOPS, mirrorPose } from './puppet.js';
import { piece, glowDisc, S, Col, rng, EXPRESSIONS } from './paint.js';
import { Sound } from './sound.js';
import { place, PLACES } from './places.js';

const ICON = {
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-8 7 8 7z"/></svg>', next: '<svg viewBox="0 0 24 24"><path d="M9 5l8 7-8 7z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  on: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16 8a5 5 0 010 8v-2a3 3 0 000-4z"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM15 9l5 6M20 9l-5 6" stroke="currentColor" stroke-width="2" fill="none"/><path d="M4 9v6h4l5 4V5L8 9z"/></svg>',
};
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const readTime = (text) => Math.max(3.4, 1.8 + String(text || '').split(/\s+/).length * 0.36);

export async function play(show, { mount = document.body } = {}) {
  const q = new URLSearchParams(location.search), capture = q.has('capture');
  let auto = q.get('auto') !== '0' && !capture;
  if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.load("600 20px 'Fraunces'").catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);

  // the curtain: show.curtain (or stage.curtain) = 'drop' (top to bottom, the default) | 'sides' (left and right); ?curtain= overrides
  const CURT = { drop: 'rise', rise: 'rise', fall: 'rise', top: 'rise', vertical: 'rise', sides: 'part', part: 'part', draw: 'part', horizontal: 'part' };
  const curtStyle = CURT[q.get('curtain')] || CURT[show.curtain] || CURT[show.stage?.curtain] || 'rise';
  const stage = new Theatre({ mount, theme: show.theme, seed: show.seed ?? 1, capture, ...(show.stage || {}), curtain: curtStyle });
  const sound = new Sound(show.music === false ? false : { ...stage.theme.music, ...(show.music || {}) });
  if (q.has('mute')) sound.on = false;
  const K = {
    stage, sound, S, Col, rng, piece, glowDisc, humanoid, Puppet, GESTURES, LOOPS, EXPRESSIONS, mirrorPose,
    pal: stage.theme.pal, theme: stage.theme, get W() { return stage.W; }, H: stage.H,
    flat: (o) => stage.flat(o), glow: (o) => stage.glow(o), backcloth: (f) => stage.backcloth(f), floor: (f) => stage.floor(f),
    puppet: (spec) => stage.add(spec instanceof Puppet ? spec : new Puppet(spec)),
    place: (kind, o) => place(K, kind, o), ambient: (kind, o) => stage.ambient(kind, o), PLACES,
    get horizon() { return stage.horizon; },
  };
  const cast = show.cast ? show.cast(K) || {} : {};
  for (const k in cast) { const p = cast[k]; if (p instanceof Puppet) { if (!p.stage) stage.add(p); p.onStep = () => sound.step(); } }

  const beats = [];
  show.acts.forEach((act, a) => act.beats.forEach((beat, b) => beats.push({ act, a, b, beat, hold: beat.hold ?? readTime(beat.text) })));

  // ---------------------------------------------------------------- interface
  const ui = el('div', 'pt-ui');
  const titleCard = el('div', 'pt-title');
  titleCard.append(
    Object.assign(document.createElement('div'), { className: 'pt-title-kicker', textContent: show.kicker || 'A puppet play' }),
    Object.assign(document.createElement('h1'), { textContent: show.title || 'Untitled' }),
  );
  if (show.byline) titleCard.append(Object.assign(document.createElement('div'), { className: 'pt-title-by', textContent: show.byline }));
  titleCard.append(Object.assign(document.createElement('button'), { className: 'pt-begin', type: 'button', textContent: 'Raise the curtain' }));
  const endCard = el('div', 'pt-title pt-end');
  endCard.append(Object.assign(document.createElement('h1'), { textContent: show.endTitle || 'The End' }));
  if (show.endNote) endCard.append(Object.assign(document.createElement('div'), { className: 'pt-title-by', textContent: show.endNote }));
  endCard.append(Object.assign(document.createElement('button'), { className: 'pt-begin', type: 'button', textContent: 'Play it again' }));
  if (show.credit !== false) {
    const credit = Object.assign(document.createElement('a'), { className: 'pt-credit', href: 'https://github.com/nqkane', target: '_blank', rel: 'noopener', textContent: 'Built with Puppet Theater by nqkane' });
    endCard.append(credit);
  }
  const card = el('div', 'pt-card'), kicker = el('div', 'pt-kicker'), text = el('p', 'pt-text'); text.setAttribute('aria-live', 'polite'); card.append(kicker, text);
  const bar = el('div', 'pt-bar');
  const bPrev = el('button', 'pt-btn', ICON.prev), bPlay = el('button', 'pt-btn', auto ? ICON.pause : ICON.play), bNext = el('button', 'pt-btn', ICON.next), bSnd = el('button', 'pt-btn', sound.on ? ICON.on : ICON.off), pips = el('div', 'pt-pips');
  bPrev.title = 'Back'; bNext.title = 'Next'; bPlay.title = 'Autoplay'; bSnd.title = 'Sound';
  for (const b of [bPrev, bPlay, bNext, bSnd]) b.type = 'button';
  beats.forEach((B, i) => { const p = el('i', B.b === 0 && i ? 'pt-pip pt-pip-act' : 'pt-pip'); pips.append(p); });
  const hint = el('div', 'pt-hint', '<span><b>Tap</b> the stage or press <b>space</b> to turn the story &nbsp;·&nbsp; <b>&larr;</b> goes back</span>');
  bar.append(bPrev, bPlay, bNext, pips, bSnd); ui.append(titleCard, endCard, hint, card, bar); mount.append(ui);
  if (capture) mount.classList.add('pt-capture');
  const layout = () => { const r = stage.apronRect(); card.style.left = r.left + 'px'; card.style.top = r.top + 'px'; card.style.width = r.width + 'px'; card.style.height = r.height + 'px'; card.style.fontSize = Math.max(11, r.width / 23) + 'px'; bar.style.left = r.left + 'px'; bar.style.width = r.width + 'px'; bar.style.top = r.top + r.height * 1.1 + 'px'; hint.style.left = r.left + 'px'; hint.style.width = r.width + 'px'; hint.style.top = r.top + 'px'; hint.style.height = r.height + 'px'; ui.style.setProperty('--pt-u', r.width / 10 + 'px'); };
  stage.onResize = layout; layout();
  let refitT = null; window.addEventListener('resize', () => { clearTimeout(refitT); refitT = setTimeout(() => { if (stage.refit()) { layout(); if (phase === 'run' && cur >= 0) goto(cur, 0.5); else if (phase !== 'run') { stage.curtain(false, true); stage.render(); } } }, 250); });

  // ---------------------------------------------------------------- state
  let phase = 'title', cur = -1, beatT = 0, queue = [], ctx = null, curAct = -1, busy = false, pending = [];
  const wait = (secs, fn) => pending.push({ t: secs, fn });
  const flush = () => { const qd = queue.slice().sort((x, y) => x.t - y.t); queue = []; for (const it of qd) it.fn(); };
  const setCaption = (B) => {
    kicker.textContent = B ? [B.b === 0 ? B.act.name : null, B.beat.who].filter(Boolean).join(' · ') : '';
    const words = B && B.beat.text ? String(B.beat.text).split(/(\s+)/) : [];
    text.innerHTML = ''; let n = 0;
    for (const w of words) { if (/^\s+$/.test(w)) { text.append(' '); continue; } const s = el('span', 'pt-w'); s.textContent = w; s.style.animationDelay = n++ * 0.045 + 's'; text.append(s); }
    card.classList.toggle('pt-card-on', !!(B && B.beat.text));
    card.classList.toggle('pt-card-said', !!(B && B.beat.who));
    [...pips.children].forEach((p, i) => p.classList.toggle('pt-pip-on', B && i <= cur));
  };
  const startAct = (a) => {
    const act = show.acts[a]; curAct = a; stage.clear();
    stage.mood(act.mood || stage.theme.mood, 0);
    if (act.music) sound.music(act.music);
    const handles = act.set ? act.set(K, cast) || {} : {};
    ctx = { ...cast, ...handles, cast, set: handles, stage, K, sound, at: (t, fn) => queue.push({ t: beatT + t, fn }) };
  };
  const runBeat = (i) => { cur = i; beatT = 0; queue = []; const B = beats[i]; if (B.beat.do) B.beat.do(ctx); setCaption(B); };
  /** advance the world: beat clock, scheduled cues, physics */
  const advance = (dt) => {
    beatT += dt;
    if (queue.length) { queue.sort((x, y) => x.t - y.t); while (queue.length && queue[0].t <= beatT) queue.shift().fn(); }
    for (const p of pending) p.t -= dt; const due = pending.filter((p) => p.t <= 0); pending = pending.filter((p) => p.t > 0); for (const p of due) p.fn();
    stage.step(dt);
  };
  /** jump straight to beat i with the stage as it would be had the show played to there */
  const goto = (i, settle = 0) => {
    i = Math.max(0, Math.min(beats.length - 1, i)); pending = []; busy = false; phase = 'run';
    titleCard.classList.remove('pt-show'); endCard.classList.remove('pt-show'); mount.classList.add('pt-running');
    const a = beats[i].a, first = beats.findIndex((B) => B.a === a);
    sound.quiet = true; startAct(a); stage.curtain(true, true);
    for (let j = first; j < i; j++) { cur = j; beatT = 0; queue = []; const B = beats[j]; if (B.beat.do) B.beat.do(ctx); const T = Math.min(B.hold, 6); for (let t = 0; t < T; t += 1 / 30) advance(1 / 30); flush(); for (let t = 0; t < 0.5; t += 1 / 30) advance(1 / 30); }
    runBeat(i); for (let t = 0; t < settle; t += 1 / 60) advance(1 / 60);
    sound.quiet = false; stage.render();
  };
  const next = () => {
    if (phase !== 'run' || busy) return;
    flush();
    if (cur >= beats.length - 1) return finish();
    const B = beats[cur + 1];
    if (B.a !== curAct) {
      busy = true; setCaption(null); sound.whoosh(1.4); stage.curtain(false);
      wait(2.5, () => { startAct(B.a); stage.curtain(true); sound.whoosh(1.4); wait(0.9, () => { busy = false; runBeat(cur + 1); }); });
    } else runBeat(cur + 1);
  };
  const prev = () => { if (phase === 'run' && !busy && cur > 0) goto(cur - 1); };
  const begin = (from = 0) => {
    sound.unlock(); titleCard.classList.remove('pt-show'); endCard.classList.remove('pt-show'); mount.classList.add('pt-running');
    phase = 'run'; busy = true; cur = from - 1; startAct(beats[from].a); stage.curtain(true); sound.whoosh(1.5);
    wait(1.1, () => { busy = false; runBeat(from); });
  };
  const finish = () => {
    if (phase !== 'run') return; busy = true; setCaption(null); stage.curtain(false); sound.whoosh(1.5);
    wait(1.9, () => { phase = 'end'; busy = false; endCard.classList.add('pt-show'); mount.classList.remove('pt-running'); });
  };
  const showTitle = () => { phase = 'title'; cur = -1; stage.clear(); stage.curtain(false, true); setCaption(null); titleCard.classList.add('pt-show'); endCard.classList.remove('pt-show'); mount.classList.remove('pt-running'); };

  // ---------------------------------------------------------------- controls
  titleCard.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); begin(0); });
  endCard.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); begin(0); });
  bNext.addEventListener('click', (e) => { e.stopPropagation(); sound.unlock(); next(); });
  bPrev.addEventListener('click', (e) => { e.stopPropagation(); prev(); });
  bPlay.addEventListener('click', (e) => { e.stopPropagation(); auto = !auto; bPlay.innerHTML = auto ? ICON.pause : ICON.play; });
  bSnd.addEventListener('click', (e) => { e.stopPropagation(); sound.unlock(); sound.setOn(!sound.on); bSnd.innerHTML = sound.on ? ICON.on : ICON.off; });
  stage.renderer.domElement.addEventListener('click', (e) => { if (phase !== 'run') return; sound.unlock(); const b = mount.getBoundingClientRect(); (e.clientX - b.left) / b.width < 0.3 ? prev() : next(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); phase === 'run' ? next() : begin(0); }
    else if (e.key === 'ArrowLeft') prev(); else if (e.key === 'p') bPlay.click(); else if (e.key === 'm') bSnd.click();
    else if (e.key === 'f') (document.fullscreenElement ? document.exitFullscreen() : mount.requestFullscreen && mount.requestFullscreen());
  });

  // ---------------------------------------------------------------- run
  showTitle();
  const startBeat = q.has('beat') ? parseInt(q.get('beat'), 10) : null;
  if (startBeat != null && !Number.isNaN(startBeat)) { auto = q.get('auto') === '1'; bPlay.innerHTML = auto ? ICON.pause : ICON.play; goto(startBeat, 0); }
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!capture) {
      advance(dt);
      if (phase === 'run' && !busy && auto && beatT > beats[cur]?.hold) next();
    }
    stage.render(); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  stage.step(1 / 60); stage.render();

  const api = {
    ready: true, count: beats.length, stage, sound, cast, show,
    beats: beats.map((B, i) => ({ i, act: B.a, name: B.act.name, text: B.beat.text, hold: B.hold })),
    goto: (i, seconds = 2.5) => { goto(i, seconds); return i; },
    step: (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) advance(1 / 60); stage.render(); },
    title: () => { showTitle(); stage.step(1 / 60); stage.render(); },
    end: () => { showTitle(); titleCard.classList.remove('pt-show'); endCard.classList.add('pt-show'); stage.render(); },
    next, prev, begin,
  };
  api.curtain = (o) => { stage.curtainT = stage.curtainO = o; stage._curtainApply(); stage.render(); };
  window.__show = api;
  return api;
}

export { Theatre, Puppet, humanoid, GESTURES, LOOPS, EXPRESSIONS, mirrorPose, piece, glowDisc, S, Col, rng, Sound };
export { THEMES, makeTheme } from './themes.js';
