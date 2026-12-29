// Liquid: metal, glass, jelly, honey, oil, lava. The form becomes a distance volume, the volume flows, and every ray that
// meets it is followed: mirrored off it, or bent through it. Shaders in liquid.wgsl.js, per-object work in liquid.body.js.
import { fromPoints } from '../core/unitmesh.js';
import { LiquidBody } from './liquid.body.js';
import { BODY_SURFACE, COMMON, DROPS, DROP_SURFACE, DROP_VERTEX, LIGHT, LOOK, MAP, SHADOWED, UPDATE } from './liquid.wgsl.js';

const amount = (label, group, value, max, help, extra = {}) => ({ type: 'number', min: 0, max, step: 0.01, default: value, label, group, help, ...extra });
const palette = (label, group, value, help) => ({ type: 'palette', default: value, label, group, help });

/** A closed ball, triangles facing outwards. */
function ball(around, rows) {
  const points = [], indices = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i < around; i++) {
    const a = (i / around) * Math.PI * 2, b = (j / rows) * Math.PI, p = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    points.push({ p, n: p });
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) {
    const a = j * around + i, b = j * around + ((i + 1) % around), c = a + around, d = b + around;
    if (j > 0) indices.push(a, b, c);
    if (j < rows - 1) indices.push(b, d, c);
  }
  return fromPoints(points, indices);
}

const common = COMMON + LOOK;

export default {
  type: 'liquid',
  label: 'Liquid',
  description: 'Flowing matter that mirrors and bends light: mercury, chrome, gold, oil, honey, jelly, glass, lava.',
  fixed: 3072, // units carry the motion of the volume and become its drops; the picture does not depend on their number
  params: {
    colors: palette('Colours', 'Colour', ['#f2f4f7', '#dfe4ec'], 'The liquid itself, from bottom to top. Marbling mixes them.'),
    swirl: amount('Marbling', 'Colour', 0, 1, 'Folds the colours into each other like paint.'),
    swirlSize: amount('Marbling size', 'Colour', 1, 4, 'Width of the folds.', { min: 0.2 }),
    metal: amount('Metal', 'Finish', 1, 1, '1 for metals: they mirror in their own colour.'),
    roughness: amount('Roughness', 'Finish', 0.03, 1, '0 is a perfect mirror, 0.4 satin.'),
    film: amount('Oil film', 'Finish', 0, 1, 'Rainbow colours of a thin layer, as on soap bubbles and oil.'),
    filmDepth: { type: 'number', min: 80, max: 1200, step: 1, default: 420, label: 'Film thickness', group: 'Finish', help: 'In nanometres. 250 gold and violet, 400 blue and green, 700 pink and mint.' },
    filmFlow: amount('Film streaks', 'Finish', 0.6, 1.5, 'How unevenly the film lies, and so how many colours show at once.'),

    clear: amount('Clear', 'Inside', 0, 1, '1: you look through it. Metal is never clear.'),
    milk: amount('Milky', 'Inside', 0, 1, 'Light spreads inside, as in jelly, wax and milk glass.'),
    density: amount('Colour depth', 'Inside', 0.7, 5, 'How quickly clear liquid takes on its colour with thickness.'),
    ior: { type: 'number', min: 1.02, max: 2.4, step: 0.01, default: 1.36, label: 'Bends light', group: 'Inside', help: 'Water 1.33, honey 1.5, crystal 2.' },
    dispersion: amount('Rainbow edges', 'Inside', 0, 1, 'Splits light into colours as it leaves.'),
    inside: { type: 'select', options: ['nothing', 'seeds', 'bubbles'], default: 'nothing', label: 'Floating inside', group: 'Inside', help: 'Things set into clear liquid.' },
    insideAmount: amount('How many', 'Inside', 0.7, 1, ''),
    insideSize: amount('Their size', 'Inside', 1, 3, '', { min: 0.3 }),
    insideColors: palette('Their colours', 'Inside', ['#ffc400', '#ff9a00'], 'Colours of the seeds.'),

    glow: amount('Heat', 'Glow', 0, 1, 'Light from inside, as in molten rock and metal.'),
    crust: amount('Crust', 'Glow', 0.8, 1, '0 glows evenly. 1 glows only in the cracks of a dark skin.'),
    react: amount('Reacts', 'Glow', 0, 2, 'Pulses, touches and growing fronts light it up.'),
    glowColors: palette('Heat colours', 'Glow', ['#3a0502', '#d92a06', '#ff8a12', '#ffe9a0'], 'From cool to hot.'),

    reflects: { type: 'select', options: ['stage', 'courtyard', 'gallery', 'open sky', 'ribbons'], default: 'stage', label: 'Mirrors', group: 'Surroundings', help: 'stage: exactly the light of the scene. The others are painted places that only the liquid sees.' },
    reflectAmount: amount('How much of it', 'Surroundings', 1, 1, 'Blends the painted place with the light of the scene.'),
    reflectColors: palette('Its colours', 'Surroundings', ['#e8431c', '#ffb01f', '#f0427e', '#2f6df0', '#b9dcff', '#0f8f94'], 'Walls and lights 1 to 3, deep sky, pale sky, and floor or shadow.'),

    melt: amount('Melt', 'Shape', 0.12, 1, 'Surface tension: rounds edges and closes gaps. Keep low for sharp letters.'),
    swell: amount('Swell', 'Shape', 0.25, 1.5, 'Slow waves that roll through the body.'),
    swellSize: amount('Swell size', 'Shape', 1, 3, 'Length of these waves.', { min: 0.3 }),
    wind: amount('Ruffle', 'Shape', 0, 1, 'Small restless ripples.'),
    spikes: amount('Spikes', 'Shape', 0, 1, 'Ferrofluid: the surface stands up in points, higher where a pulse or a hand passes.'),
    spikeCount: { type: 'number', min: 30, max: 900, step: 1, default: 320, label: 'Spike count', group: 'Shape', help: '' },

    flow: amount('Flow', 'Motion', 1, 4, 'Speed of everything that moves by itself.'),
    ripples: amount('Rings', 'Motion', 0.35, 1.5, 'Fine rings that follow a pulse, a touch or a burst.'),
    satellites: { type: 'number', min: 0, max: DROPS.satellites, step: 1, default: 0, label: 'Companions', group: 'Motion', help: 'Drops that swell out of the surface, float near it and melt back.' },
    dropSize: amount('Drop size', 'Motion', 1, 2.5, 'Size of companions, drips and of the beads it breaks into.', { min: 0.2 }),
    drips: amount('Drips', 'Motion', 0, 1, 'Drops gather underneath, stretch and fall.'),
    sticky: amount('Sticky', 'Motion', 1, 2, 'How long a thread a finger pulls before it snaps. Needs the touch field.'),
    spring: { type: 'number', min: 2, max: 40, step: 0.1, default: 11, label: 'Firmness', group: 'Motion', help: 'How strongly it returns to its shape.' },
    damping: { type: 'number', min: 0.1, max: 1.5, step: 0.01, default: 0.34, label: 'Calm', group: 'Motion', help: 'Low: it wobbles on after a push. High: thick and slow.' },
  },
  presets: {
    mercury: { label: 'Mercury', description: 'Heavy silver that mirrors a sunlit painted court.', params: { colors: ['#f4f5f8', '#eceff5'], roughness: 0.02, reflects: 'courtyard', satellites: 26, swell: 0.55 } },
    chrome: { label: 'Colour chrome', description: 'A dark hall of coral, amber and turquoise lights on liquid chrome.', params: { colors: ['#ffffff', '#f3f4f8'], roughness: 0.03, reflects: 'gallery', reflectColors: ['#ff4b3a', '#ffb52b', '#19c9c0', '#ff7fb0', '#27405f', '#12161f'], swell: 0.4, satellites: 10 } },
    gold: { label: 'Liquid gold', description: 'Warm, deep gold with drops that hang and fall.', params: { colors: ['#ffb133', '#ffcf6a'], roughness: 0.06, reflects: 'gallery', reflectColors: ['#fff0cf', '#ffc67a', '#fff7e6', '#ff8d4d', '#a85a30', '#5a2412'], swell: 0.3, drips: 0.5, satellites: 8 } },
    lava: { label: 'Lava', description: 'Black skin that breaks open over orange heat.', params: { colors: ['#1c1413', '#33211d'], metal: 0, roughness: 0.42, glow: 0.72, crust: 1, react: 1.1, swell: 0.45, flow: 0.7, damping: 0.8, melt: 0.2 } },
    oil: { label: 'Oil film', description: 'Black liquid under a skin of travelling rainbow colours.', params: { colors: ['#6b7288', '#8a8fa6'], metal: 1, roughness: 0.03, film: 1, filmDepth: 430, filmFlow: 0.95, reflects: 'open sky', reflectColors: ['#e07a4a', '#ffd9a8', '#a8486a', '#5f8fd8', '#fff1dc', '#d9824e'], swell: 0.6, satellites: 14 } },
    honey: { label: 'Honey', description: 'Thick clear amber with air bubbles, dripping.', params: { colors: ['#e88208', '#ffb21c'], metal: 0, roughness: 0.03, clear: 1, milk: 0.30, density: 0.85, reflects: 'gallery', reflectColors: ['#fff0c4', '#ffb52b', '#fff6e0', '#ffd27a', '#c8741e', '#5a2606'], ior: 1.48, inside: 'bubbles', insideAmount: 0.6, insideSize: 0.8, drips: 0.9, swell: 0.3, flow: 0.6, damping: 0.95, spring: 7, melt: 0.3, dropSize: 1.25 } },
    citrus: { label: 'Blood orange', description: 'Clear red-orange jelly with yellow seeds, from the film.', params: { colors: ['#e01f10', '#ff5a12'], metal: 0, roughness: 0.02, clear: 1, milk: 0.32, density: 0.66, ior: 1.33, reflects: 'courtyard', reflectAmount: 0.8, inside: 'seeds', insideAmount: 0.85, insideSize: 1.05, insideColors: ['#ffc814', '#ffae0a', '#ff8a1c'], swell: 0.35, damping: 0.24, spring: 13, melt: 0.2 } },
    jelly: { label: 'Mint jelly', description: 'Wobbling, softly glowing green that light sinks into.', params: { colors: ['#0fbf7a', '#8ff07a'], metal: 0, roughness: 0.08, clear: 0.92, milk: 0.75, density: 0.75, inside: 'bubbles', insideAmount: 0.45, insideSize: 0.7, ior: 1.36, swell: 0.4, damping: 0.18, spring: 12, melt: 0.3, react: 0 } },
    bubble: { label: 'Soap glass', description: 'Water-clear, with rainbow edges and a soap skin.', params: { colors: ['#e6f6ff', '#fdf3ff'], metal: 0, roughness: 0.01, clear: 1, density: 0.35, ior: 1.24, reflects: 'ribbons', reflectColors: ['#ff7a8a', '#ffe0b0', '#38b8c8', '#ffb052', '#fff4ea', '#5a2a6a'], film: 0.85, filmDepth: 520, filmFlow: 1.1, dispersion: 0.8, swell: 0.7, satellites: 22 } },
    ferro: { label: 'Ferrofluid', description: 'Black magnetic liquid standing in polished points.', params: { colors: ['#4a4d5c', '#6a6d80'], metal: 1, roughness: 0.06, spikes: 0.75, spikeCount: 330, reflects: 'gallery', reflectColors: ['#5ad1ff', '#ff5a7a', '#ffffff', '#ffc24a', '#4a6aa0', '#1a2036'], swell: 0.2, melt: 0.3 } },
    paint: { label: 'Poured paint', description: 'Glossy vermilion, cream, teal and ink folded together.', params: { colors: ['#e2321b', '#ffd9a6', '#0b7f86', '#13213f', '#ff8f1f'], swirl: 1, swirlSize: 1, metal: 0, roughness: 0.09, milk: 0.12, swell: 0.45, drips: 0.35, satellites: 6 } },
    petal: { label: 'Petal chrome', description: 'Rose metal in flowing bands of peach, wine and cream.', params: { colors: ['#ff9fa6', '#ffd0b8'], roughness: 0.05, reflects: 'ribbons', reflectColors: ['#ff6a7d', '#ffd9b0', '#8a1f4f', '#ff9a5a', '#fff2e2', '#3b0d2c'], film: 0.25, filmDepth: 300, swell: 0.55, satellites: 12 } },
    lagoon: { label: 'Lagoon glass', description: 'Deep turquoise glass, dark where it is thick.', params: { colors: ['#0a8fa8', '#59e0c8'], metal: 0, roughness: 0.02, clear: 1, milk: 0.16, density: 1.0, ior: 1.42, reflects: 'courtyard', reflectAmount: 0.85, dispersion: 0.35, inside: 'bubbles', insideAmount: 0.4, insideSize: 0.6, swell: 0.5, satellites: 14 } },
  },
  state: 3,
  update: UPDATE,
  motion: { bend: 12, bendDamping: 0.4, drag: 1, turn: 12 },
  companion: (object) => LiquidBody.make(object),
  common,
  parts: [
    { kind: 'volume', name: 'body', margin: 0.30, stride: 0.86, voxels: { low: 0.35e6, medium: 0.9e6, high: 2.2e6, ultra: 4.2e6 }, wgsl: { map: MAP, surface: BODY_SURFACE, light: LIGHT, shadowed: SHADOWED } },
    { kind: 'units', name: 'drops', pass: 'refractive', export: false, cull: 'back', reach: 1.6, lodPixels: [60, 14], shadowLod: 1, meshes: (p, { quality }) => (quality === 'low' ? [ball(24, 14), ball(14, 8), ball(8, 5)] : [ball(44, 24), ball(22, 12), ball(10, 6)]), wgsl: { common: MAP, vertex: DROP_VERTEX, surface: DROP_SURFACE, light: LIGHT } },
  ],
};
