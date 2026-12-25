/**
 * Cool-tech lab chrome only: GPU support note, scene links, and flight presets via public window.mote APIs.
 */
import './lab.css';

const REQUIRED: Readonly<Record<string, string>> = {
  'atomic-vec2u-min-max': 'atomic-vec2u-min-max',
  subgroups: 'subgroups',
  'texture-formats-tier1': 'texture-formats-tier1',
  'float32-filterable': 'float32-filterable',
};

const EARTH_R = 6_371_000;
const PLACE: readonly [number, number, number] = [0.2, 0.6, -0.8];
const PLACE_LEN = Math.hypot(...PLACE);
const alongPlace = (away: number): [number, number, number] => [
  (PLACE[0] / PLACE_LEN) * away,
  (PLACE[1] / PLACE_LEN) * away,
  (PLACE[2] / PLACE_LEN) * away,
];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Record<string, string>,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (key === 'class') node.className = value;
      else node.setAttribute(key, value);
    }
  }
  for (const child of children) {
    node.append(child instanceof Node ? child : document.createTextNode(child));
  }
  return node;
}

function link(href: string, label: string): HTMLAnchorElement {
  const a = el('a', { href, rel: 'noopener noreferrer' });
  a.textContent = label;
  return a;
}

function navHref(params: Record<string, string>): string {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(params)) {
    if (value === '') url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  return `${url.pathname}${url.search}`;
}

function buildGpuBanner(): HTMLElement {
  const banner = el('div', { id: 'lab-gpu', class: 'lab-gpu', role: 'status' });
  const title = el('strong');
  title.textContent = 'WebGPU for mote';
  banner.append(title, document.createTextNode(' '));

  if (!navigator.gpu) {
    banner.append(document.createTextNode('navigator.gpu is not available in this browser.'));
    banner.classList.add('lab-gpu--bad');
    return banner;
  }

  void navigator.gpu.requestAdapter().then((adapter) => {
    if (!adapter) {
      banner.append(document.createTextNode('No graphics adapter was offered.'));
      banner.classList.add('lab-gpu--bad');
      return;
    }
    const info = adapter.info as GPUAdapterInfo | undefined;
    const bits: string[] = [];
    if (info?.vendor) bits.push(`vendor ${info.vendor}`);
    if (info?.architecture) bits.push(info.architecture);
    if (bits.length > 0) banner.append(document.createTextNode(bits.join(', ') + '. '));

    const missing = Object.entries(REQUIRED).filter(([name]) => !adapter.features.has(name));
    if (adapter.limits.maxComputeWorkgroupStorageSize < 25 * 1024) {
      missing.push(['maxComputeWorkgroupStorageSize', '25 KiB workgroup storage']);
    }
    if (missing.length > 0) {
      banner.append(
        document.createTextNode(`Missing: ${missing.map(([, label]) => label).join(', ')}.`),
      );
      banner.classList.add('lab-gpu--bad');
    } else {
      banner.append(document.createTextNode('Required features present.'));
      banner.classList.add('lab-gpu--ok');
    }
  });

  return banner;
}

function applyFlight(preset: 'orbit' | 'start' | 'hills' | 'pebbles'): void {
  const mote = window.mote as {
    camera?: { look: (from: [number, number, number], to: [number, number, number]) => void; walking?: boolean };
  };
  const camera = mote?.camera;
  if (!camera?.look) return;

  if (preset === 'orbit') {
    camera.walking = false;
    camera.look(alongPlace(EARTH_R * 2.9), [0, 0, 0]);
    return;
  }
  if (preset === 'start') {
    const eye = alongPlace(EARTH_R + 15_000);
    camera.look(eye, [eye[0] + 30, eye[1] + 8, eye[2] + 20]);
    return;
  }
  if (preset === 'hills') {
    camera.walking = false;
    const eye = alongPlace(EARTH_R + 120);
    camera.look(eye, [eye[0] + 40, eye[1] - 8, eye[2] + 25]);
    return;
  }
  const eye = alongPlace(EARTH_R + 4);
  camera.walking = true;
  camera.look(eye, [eye[0] + 2, eye[1] - 0.5, eye[2] + 1]);
}

function buildStrip(): HTMLElement {
  const strip = el('nav', { id: 'lab-strip', class: 'lab-strip', 'aria-label': 'Mote Planet Lab controls' });
  const heading = el('span', { class: 'lab-strip__title' });
  heading.textContent = 'Mote Planet Lab';
  strip.append(heading);

  const flights = el('div', { class: 'lab-strip__group' });
  const flightLabel = el('span', { class: 'lab-strip__label' });
  flightLabel.textContent = 'Views';
  flights.append(flightLabel);
  for (const [id, label] of [
    ['orbit', 'Orbit'],
    ['start', 'Start hill'],
    ['hills', 'Low hills'],
    ['pebbles', 'Pebbles'],
  ] as const) {
    const btn = el('button', { type: 'button', class: 'lab-strip__btn' });
    btn.textContent = label;
    btn.addEventListener('click', () => applyFlight(id));
    flights.append(btn);
  }
  strip.append(flights);

  const scenes = el('div', { class: 'lab-strip__group' });
  const sceneLabel = el('span', { class: 'lab-strip__label' });
  sceneLabel.textContent = 'Scenes';
  scenes.append(sceneLabel);
  const params = new URLSearchParams(location.search);
  const planet = link(navHref({ scene: '' }), 'Planet');
  if (!params.get('scene')) planet.setAttribute('aria-current', 'page');
  const marbles = link(navHref({ scene: 'marbles' }), 'Marbles');
  if (params.get('scene') === 'marbles') marbles.setAttribute('aria-current', 'page');
  const halfRoom = link(navHref({ room: '1' }), 'Half store');
  if (params.get('room') === '1') halfRoom.setAttribute('aria-current', 'page');
  scenes.append(planet, marbles, halfRoom);
  strip.append(scenes);

  const refs = el('div', { class: 'lab-strip__group lab-strip__refs' });
  refs.append(
    link('https://github.com/3merillon/mote', 'Upstream'),
    document.createTextNode(' · '),
    link('https://mote.gs', 'mote.gs'),
    document.createTextNode(' · '),
    link('https://x.com/3merillon/status/2134350463088853272', 'Launch post'),
  );
  strip.append(refs);

  return strip;
}

function mount(): void {
  const root = document.body;
  root.append(buildStrip(), buildGpuBanner());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
else mount();