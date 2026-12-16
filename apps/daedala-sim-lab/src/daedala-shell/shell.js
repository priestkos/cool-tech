// Shared Daedala example shell for Sim Lab (upstream hello shell + embed bridge + WebGL2 fallback).
import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const q = new URLSearchParams(location.search);
export const params = {
  shot: q.has('shot'),
  embed: q.has('embed'),
  t: q.has('t') ? parseFloat(q.get('t')) : null,
  get: (k) => q.get(k),
  has: (k) => q.has(k),
};

const FALLBACK_MSG =
  'This lab needs WebGPU or WebGL2 (three.js WebGPU backend). Use a current Chromium-based browser with GPU support enabled.';

function canAttemptWebGLBackend() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const ui = { loaded: 0, expected: 0, failed: false, done: false, load: null, fill: null, msg: null };
const CSS = `
.dx{font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:#e9ecf1;-webkit-font-smoothing:antialiased}
.dx a{color:inherit}
#dx-load{position:fixed;inset:0;z-index:40;background:#05060a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;transition:opacity .7s ease;text-align:center;padding:24px}
#dx-load h1{font-size:26px;font-weight:600;margin:0}#dx-load small{font-size:11px;letter-spacing:.22em;text-transform:uppercase;opacity:.6}
#dx-bar{width:min(340px,70vw);height:2px;background:#ffffff22;border-radius:2px;overflow:hidden}#dx-fill{height:100%;width:0;background:#e9ecf1;transition:width .25s linear}
#dx-fill.busy{width:35%!important;animation:dx-slide 1.3s ease-in-out infinite;transition:none}@keyframes dx-slide{0%{margin-left:-35%}100%{margin-left:100%}}
#dx-msg{font-size:13px;opacity:.75;min-height:18px;max-width:480px;line-height:1.55}#dx-msg code{background:#ffffff14;padding:1px 6px;border-radius:4px;font-size:12px}
#dx-crumb{position:fixed;left:18px;top:16px;z-index:50;font-size:12px;letter-spacing:.04em;display:flex;gap:8px;align-items:center;padding:7px 13px;border-radius:99px;background:#05060a8c;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid #ffffff17}
#dx-crumb a{opacity:.75;text-decoration:none}#dx-crumb a:hover{opacity:1;text-decoration:underline}#dx-crumb i{font-style:normal;opacity:.35}#dx-crumb b{font-weight:600}
#dx-card{position:fixed;right:24px;top:18px;z-index:30;width:min(340px,calc(100vw - 48px));background:#0b0d13cc;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid #ffffff1f;border-radius:12px;font-size:13px;line-height:1.5;box-shadow:0 10px 40px #0007}
#dx-card summary{list-style:none;cursor:pointer;padding:10px 14px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;opacity:.8;display:flex;justify-content:space-between;user-select:none}
#dx-card summary::-webkit-details-marker{display:none}#dx-card summary:after{content:"+";opacity:.6}#dx-card[open] summary:after{content:"\\2212"}
#dx-card .in{padding:0 14px 14px;max-height:calc(100vh - 140px);overflow:auto}#dx-card p{margin:0 0 10px}#dx-card dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:6px 12px}
#dx-card dt{font-size:10px;letter-spacing:.14em;text-transform:uppercase;opacity:.55;padding-top:3px}#dx-card dd{margin:0;opacity:.88}
#dx-hud{position:fixed;left:28px;bottom:24px;pointer-events:none;text-shadow:0 1px 12px #000a;max-width:min(560px,calc(100vw - 360px))}
#dx-hud .k{font-size:11px;letter-spacing:.22em;text-transform:uppercase;opacity:.6}#dx-hud .t{font-size:28px;font-weight:600;margin-top:4px}#dx-hud .s{font-size:14px;opacity:.75;margin-top:2px}
#dx-panel{position:fixed;right:24px;bottom:24px;z-index:20;font-size:12px;display:flex;flex-direction:column;gap:8px;align-items:flex-end;padding:12px 14px;border-radius:12px;background:#05060a70;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid #ffffff12}
#dx-panel:empty{display:none}
#dx-panel label{display:flex;gap:10px;align-items:center;opacity:.88;letter-spacing:.08em;text-transform:uppercase;font-size:10px;cursor:pointer}
#dx-panel input[type=range]{width:200px;accent-color:#e9ecf1}#dx-panel input[type=checkbox]{accent-color:#e9ecf1}
#dx-panel output{min-width:44px;text-align:right;font-variant-numeric:tabular-nums;opacity:.7}
#dx-panel .row{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
#dx-panel button{font:inherit;font-size:11px;letter-spacing:.06em;color:#e9ecf1;background:#ffffff12;border:1px solid #ffffff26;border-radius:99px;padding:5px 11px;cursor:pointer}
#dx-panel button:hover{background:#ffffff22}#dx-panel button.on{background:#e9ecf1;color:#05060a}
@media (max-width:760px){#dx-crumb{left:14px;top:12px;font-size:11px}#dx-card{right:12px;top:44px}#dx-hud{display:none}#dx-panel{right:12px;bottom:12px}#dx-panel input[type=range]{width:140px}}
.dx-shot #dx-crumb,.dx-shot #dx-card,.dx-shot #dx-hud,.dx-shot #dx-panel,.dx-shot #dx-load{display:none!important}
.dx-embed #dx-crumb,.dx-embed #dx-card,.dx-embed #dx-hud,.dx-embed #dx-panel{display:none!important}`;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (html) => {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
};

const labHooks = { onParam: null, checks: null };

export function setLabParamHandler(fn) {
  labHooks.onParam = fn;
}

export function publishChecks(checks) {
  labHooks.checks = checks;
}

function postLabState(state) {
  if (!params.embed || window.parent === window) return;
  window.parent.postMessage(
    {
      type: 'daedala-sim-lab',
      fps: state.fps,
      webgpu: state.webgpu,
      ready: state.ready,
      backend: state.webgpu ? 'webgpu' : 'webgl2',
      checks: labHooks.checks,
    },
    '*',
  );
}

function bindLabCommands(state, clock) {
  addEventListener('message', (ev) => {
    const msg = ev.data;
    if (!msg || msg.type !== 'daedala-sim-lab-cmd') return;
    if (msg.cmd === 'play') state.play();
  else if (msg.cmd === 'pause') {
      clock.playing = false;
    } else if (msg.cmd === 'restart') {
      clock.t = 0;
      clock.playing = true;
      state.play();
    } else if (msg.cmd === 'seek' && typeof msg.t === 'number') {
      state.seek(msg.t);
    } else if (msg.cmd === 'param' && labHooks.onParam) {
      labHooks.onParam(msg.id, msg.value);
    }
  });
}

function progress() {
  if (ui.failed || !ui.fill) return;
  const f = ui.expected ? Math.min(ui.loaded / ui.expected, 1) : 0;
  ui.fill.style.width = `${(f * 100).toFixed(1)}%`;
  if (ui.expected && f < 0.995)
    ui.msg.textContent = `Loading the baked data: ${(ui.loaded / 1e6).toFixed(ui.expected < 2e7 ? 1 : 0)} of ${(ui.expected / 1e6).toFixed(ui.expected < 2e7 ? 1 : 0)} MB`;
  else if (ui.loaded) {
    ui.fill.classList.add('busy');
    ui.msg.textContent = 'Preparing the scene…';
  }
}

/** Trusted static strings only; allows optional <code>…</code> from example messages. */
function setFailMessage(el, html) {
  el.replaceChildren();
  const re = /<code>([\s\S]*?)<\/code>/g;
  let last = 0;
  for (const m of html.matchAll(re)) {
    if (m.index > last) el.appendChild(document.createTextNode(html.slice(last, m.index)));
    const code = document.createElement('code');
    code.textContent = m[1];
    el.appendChild(code);
    last = m.index + m[0].length;
  }
  if (last < html.length) el.appendChild(document.createTextNode(html.slice(last)));
}

function failPlainText(html) {
  return html.replace(/<code>([\s\S]*?)<\/code>/g, '$1');
}

export function fail(html) {
  if (ui.done || ui.failed) return;
  ui.failed = true;
  if (ui.fill) ui.fill.parentNode.style.display = 'none';
  if (ui.msg) setFailMessage(ui.msg, html);
  else document.body.textContent = failPlainText(html);
  if (params.embed && window.parent !== window) {
    window.parent.postMessage({ type: 'daedala-sim-lab', ready: false, error: failPlainText(html) }, '*');
  }
}

function mountChrome(o) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  document.body.classList.add('dx');
  if (params.shot) document.body.classList.add('dx-shot');
  if (params.embed) document.body.classList.add('dx-embed');
  const crumb = el(
    `<nav id="dx-crumb" class="dx"><span>Daedala Sim Lab</span><i>/</i><b>${esc(o.title)}</b></nav>`,
  );
  ui.load = el(
    `<div id="dx-load" class="dx"><small>Made with Daedala</small><h1>${esc(o.title)}</h1><div id="dx-bar"><div id="dx-fill"></div></div><div id="dx-msg">Starting…</div></div>`,
  );
  ui.fill = ui.load.querySelector('#dx-fill');
  ui.msg = ui.load.querySelector('#dx-msg');
  const a = o.about ?? {},
    rows = [
      ['Model', a.model],
      ['Simulation', a.simulation],
      ['Page', a.page],
      ['Try', a.tryit],
    ].filter((r) => r[1]);
  const card = el(
    `<details id="dx-card" class="dx"><summary>About this example</summary><div class="in">${a.what ? `<p>${a.what}</p>` : ''}<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div></details>`,
  );
  if (innerWidth > 760 && !a.collapsed) card.open = true;
  card.style.display = 'none';
  const hud = el(
    `<div id="dx-hud" class="dx"><div class="k">${esc(o.kicker ?? 'Daedala example')}</div><div class="t">${esc(o.title)}</div><div class="s">${o.subtitle ?? ''}</div></div>`,
  );
  const panel = el('<div id="dx-panel" class="dx"></div>');
  document.body.append(ui.load, crumb, card, hud, panel);
  ui.card = card;
  const realFetch = window.fetch;
  window.fetch = (input, init) =>
    realFetch(input, init).then((r) => {
      const url = String(input?.url ?? input);
      if (!/(^|\/)data\//.test(url) || !r.ok || !r.body) return r;
      const reader = r.body.getReader();
      const stream = new ReadableStream({
        pull: (c) =>
          reader.read().then((x) => {
            if (x.done) {
              c.close();
              return;
            }
            ui.loaded += x.value.byteLength;
            progress();
            c.enqueue(x.value);
          }),
        cancel: (why) => reader.cancel(why),
      });
      return new Response(stream, { status: r.status, statusText: r.statusText, headers: r.headers });
    });
  addEventListener('error', (e) => {
    if (!ui.done) fail(`This example could not start: ${esc(e.message || 'unknown error')}.`);
  });
  addEventListener('unhandledrejection', (e) => {
    if (!ui.done)
      fail(`This example could not start: ${esc(String(e.reason?.message ?? e.reason).slice(0, 300))}.`);
  });
  return panel;
}

function finishLoading() {
  if (ui.done || ui.failed) return;
  ui.done = true;
  setTimeout(() => {
    if (!ui.load) return;
    ui.load.style.opacity = '0';
    ui.load.style.pointerEvents = 'none';
    if (ui.card) ui.card.style.display = '';
    setTimeout(() => ui.load?.remove(), 800);
  }, 250);
}

async function fetchData(url) {
  let r;
  try {
    r = await fetch(url);
  } catch (e) {
    throw new Error(`${url}: ${e.message}`);
  }
  if (!r.ok) {
    fail(
      `This example's data is not there yet (${esc(url)}: ${r.status}). Run <code>bun run bake</code> in apps/daedala-sim-lab, then reload.`,
    );
    throw new Error(`${url} ${r.status}`);
  }
  return r;
}

export async function loadBin(url, Type = Float32Array) {
  return new Type(await (await fetchData(url)).arrayBuffer());
}

export async function loadJSON(url) {
  return (await fetchData(url)).json();
}

export async function createApp(o = {}) {
  const panel = mountChrome(o);
  const hasWebGPU = !!navigator.gpu;
  const hasWebGL = canAttemptWebGLBackend();
  if (!hasWebGPU && !hasWebGL) {
    fail(FALLBACK_MSG);
    throw new Error('no gpu backend');
  }
  const renderer = new THREE.WebGPURenderer({ antialias: o.antialias ?? true, forceWebGL: !hasWebGPU });
  try {
    await renderer.init();
  } catch (e) {
    fail(FALLBACK_MSG);
    throw e;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, o.pixelRatio ?? 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1;
  document.body.style.cssText += ';margin:0;overflow:hidden;background:#000';
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(o.background ?? 0x05060a);
  const c = o.camera ?? {};
  const camera = new THREE.PerspectiveCamera(c.fov ?? 40, innerWidth / innerHeight, c.near ?? 0.05, c.far ?? 500);
  camera.position.set(...(c.pos ?? [0, 1.5, 6]));
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...(c.target ?? [0, 0, 0]));
  controls.enableDamping = true;
  if (params.get('cam')) {
    const v = params.get('cam').split(',').map(Number);
    camera.position.set(v[0], v[1], v[2]);
    if (v.length > 5) controls.target.set(v[3], v[4], v[5]);
  }
  controls.update();

  const post = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const color = scenePass.getTextureNode('output');
  const b =
    o.bloom === false
      ? null
      : bloom(color, o.bloom?.strength ?? 0.5, o.bloom?.radius ?? 0.6, o.bloom?.threshold ?? 0.85);
  post.outputNode = b ? color.add(b) : color;

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const clock = { t: params.t ?? 0, dt: 0, playing: params.t === null, speed: 1 };
  const state = (window.__demo = {
    ready: false,
    fps: 0,
    webgpu: !!renderer.backend?.isWebGPUBackend,
    clock,
    seek(t) {
      clock.t = t;
      clock.playing = false;
    },
    play() {
      clock.playing = true;
    },
    restart() {
      clock.t = 0;
      clock.playing = true;
    },
  });
  Object.assign(state, { camera, controls, renderer, scene });
  bindLabCommands(state, clock);

  let tour = null;
  function orbit({ speed = 0.06, bob = 0.04, button = true } = {}) {
    const off = camera.position.clone().sub(controls.target),
      r = Math.hypot(off.x, off.z),
      y0 = off.y;
    tour = { on: !params.has('notour') && !params.get('cam'), a0: Math.atan2(off.z, off.x), r, y0, speed, bob, t0: 0, a: 0 };
    const stop = () => {
      if (tour.on) {
        tour.on = false;
        btn?.classList.remove('on');
      }
    };
    renderer.domElement.addEventListener('pointerdown', stop);
    renderer.domElement.addEventListener('wheel', stop, { passive: true });
    const resume = () => {
      const o2 = camera.position.clone().sub(controls.target);
      Object.assign(tour, {
        on: true,
        a0: Math.atan2(o2.z, o2.x),
        r: Math.hypot(o2.x, o2.z),
        y0: o2.y,
        t0: clock.t,
        a: 0,
      });
      btn?.classList.add('on');
    };
    renderer.domElement.addEventListener('dblclick', resume);
    let btn = null;
    if (button && !params.embed) {
      btn = buttons(panel, [['tour', () => (tour.on ? stop() : resume())]])[0];
      if (tour.on) btn.classList.add('on');
    }
    return { stop, resume, get on() { return tour.on; } };
  }

  let last = performance.now(),
    frames = 0,
    acc = 0,
    postAcc = 0;
  function start(update) {
    renderer.setAnimationLoop(() => {
      const now = performance.now(),
        real = Math.min((now - last) / 1000, 0.1);
      last = now;
      clock.dt = clock.playing ? real * clock.speed : 0;
      clock.t += clock.dt;
      if (tour?.on) {
        tour.a += real * tour.speed;
        const a = tour.a0 + tour.a,
          t = controls.target;
        camera.position.set(
          t.x + Math.cos(a) * tour.r,
          t.y + tour.y0 * (1 + tour.bob * Math.sin(tour.a * 1.7)),
          t.z + Math.sin(a) * tour.r,
        );
      }
      controls.update();
      update?.(clock);
      post.render();
      frames++;
      acc += real;
      postAcc += real;
      if (acc > 1) {
        state.fps = frames / acc;
        frames = 0;
        acc = 0;
      }
      if (postAcc > 0.4) {
        postLabState(state);
        postAcc = 0;
      }
      if (!state.ready) {
        state.ready = true;
        finishLoading();
        postLabState(state);
      }
    });
  }
  return {
    THREE,
    renderer,
    scene,
    camera,
    controls,
    post,
    scenePass,
    clock,
    panel,
    state,
    start,
    orbit,
    expect: (n) => {
      ui.expected = n;
      progress();
    },
  };
}

export function slider(panel, label, min, max, value, oninput, { step = (max - min) / 1000, format = (v) => (+v).toFixed(2) } = {}) {
  const w = el(
    `<label><span>${esc(label)}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output></output></label>`,
  );
  const i = w.querySelector('input'),
    out = w.querySelector('output');
  const show = () => {
    out.textContent = format(parseFloat(i.value));
  };
  i.addEventListener('input', () => {
    show();
    oninput(parseFloat(i.value));
  });
  show();
  if (!params.embed) panel.appendChild(w);
  i.set = (v) => {
    i.value = v;
    show();
    oninput(parseFloat(i.value));
  };
  return i;
}

export function toggle(panel, label, on, onchange) {
  const w = el(`<label><span>${esc(label)}</span><input type="checkbox"${on ? ' checked' : ''}></label>`);
  const i = w.querySelector('input');
  i.addEventListener('change', () => onchange(i.checked));
  if (!params.embed) panel.appendChild(w);
  return i;
}

export function buttons(panel, list) {
  const row = el('<div class="row"></div>');
  const bs = list.map(([label, fn]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', fn);
    row.appendChild(b);
    return b;
  });
  if (!params.embed) panel.appendChild(row);
  return bs;
}