// Puppet Theater (c) 2026 nqkane, https://github.com/nqkane. MIT License, see LICENSE.
// themes.js — a theme is the THEATRE (its wood, cloth, arch, ornament, light, tune), not the story.
// One theatre can stage many tales; a tale picks the theatre whose mood it needs, or brings its own.
//
// A theme is plain data. Make your own with makeTheme({ ...overrides }) or by spreading one of these.
//   pal        frame[3] (the proscenium wood, dark -> light), curtain[3], trim (gilt), sky[2] (backcloth bottom, top),
//              floor[2], lead (the hero hue), counter (its opposite), accent (the one loud colour), ink, cream,
//              haze (far flats drift to this), halo (the glow behind the action), wall (auditorium), string
//   edge       'pale' = raw cut edge showing (sticker-bright rim, loud and folk) | 'dark' = inked edge (richer, moodier)
//   arch       'round' | 'pointed' | 'square' | 'scallop'
//   ornament   (p, x, y, r, i) => void: the motif stamped round the frame, on the curtain and the apron
//   crest      (p, x, y, r) => void: the big emblem over the arch
//   moods      named lighting states: { amb: [colour, k], key: [colour, k], foot: k, halo: [colour, k], vig: 0..1 }
//   grade      the film look over the whole frame: { sat (canvas saturation, 0.9), shadow, light (split-tone colours),
//              amount 0..0.5 }. This is what keeps it muted and modern instead of poster-bright.
//   music      { mode, root, bpm, voice, feel } for sound.js
//   font       CSS font-family for titles and captions

import { Col, S } from './paint.js';

const star = (c) => (p, x, y, r, i = 0) => p.star(x, y, r, c, { rot: 90 + i * 17 });
const baseMoods = {
  day: { amb: ['#ffe9c9', 1.25], key: ['#fff0d2', 2.5], foot: 0.5, halo: ['#ffd9a0', 0.42], vig: 0.5 },
  dusk: { amb: ['#e79a78', 1.05], key: ['#ffb574', 2.5], foot: 0.9, halo: ['#ff9a4d', 0.6], vig: 0.62 },
  night: { amb: ['#3f4f9a', 0.85], key: ['#93aaf5', 1.45], foot: 0.3, halo: ['#6f93f0', 0.26], vig: 0.76 },
  storm: { amb: ['#465272', 0.85], key: ['#aebcd6', 1.4], foot: 0.2, halo: ['#8fa0c0', 0.2], vig: 0.8 },
  dawn: { amb: ['#f0b8b0', 1.15], key: ['#ffd9c0', 2.3], foot: 0.5, halo: ['#ffc2a6', 0.55], vig: 0.52 },
  ember: { amb: ['#b2533a', 1.0], key: ['#ff8a4a', 2.4], foot: 1.2, halo: ['#ff5a2a', 0.65], vig: 0.72 },
  eerie: { amb: ['#4a5a8a', 0.9], key: ['#c8c0f0', 1.7], foot: 0.4, halo: ['#b0a0f0', 0.4], vig: 0.8 },
  dark: { amb: ['#30304a', 0.5], key: ['#8088b0', 0.6], foot: 0.1, halo: ['#404070', 0.1], vig: 0.9 },
};

export function makeTheme(o = {}) {
  const pal = Object.assign({
    frame: ['#1d2b33', '#2c4a52', '#3f6b6e'], curtain: ['#5c1f24', '#9a3b34', '#cf6a4a'], trim: '#e0b04a',
    sky: ['#e8a24a', '#f3cf7a'], floor: ['#7a4a2c', '#b9793f'], lead: '#2f7f7a', counter: '#c8553d', accent: '#f2c14e',
    ink: '#1a1216', cream: '#f3e4c2', haze: '#f0c98f', halo: '#ffc978', wall: '#11181d', string: '#eadfc4',
  }, o.pal);
  return {
    name: o.name || 'custom', edge: o.edge || 'dark', arch: o.arch || 'round',
    ornament: o.ornament || pennant(pal.trim, pal.accent), crest: o.crest || null,
    moods: Object.assign({}, baseMoods, o.moods), mood: o.mood || 'day',
    music: Object.assign({ mode: 'major', root: 57, bpm: 96, voice: 'musicbox', feel: 'waltz' }, o.music),
    font: o.font || "'Fraunces', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif",
    curtainMotif: o.curtainMotif || null, footlights: o.footlights ?? 6, pal,
    grade: Object.assign({ sat: 0.9, shadow: '#0c3a44', light: '#ffb45e', amount: 0.3 }, o.grade),
  };
}

const acorn = (c, c2) => (p, x, y, r) => { p.poly(S.move(S.leaf(r * 1.5, r * 1.15), x - r * 0.75, y - r * 0.15), c).poly([[x - r * 0.6, y + r * 0.2], [x + r * 0.6, y + r * 0.2], [x + r * 0.5, y + r * 0.62], [x, y + r * 0.8], [x - r * 0.5, y + r * 0.62]], c2).line([[x, y + r * 0.8], [x + r * 0.2, y + r * 1.05]], r * 0.14, c2); };
const pennant = (c, c2) => (p, x, y, r, i = 0) => { p.poly([[x - r * 0.8, y + r * 0.7], [x + r * 0.8, y + r * 0.7], [x, y - r]], i % 2 ? c2 : c).line([[x - r, y + r * 0.7], [x + r, y + r * 0.7]], r * 0.16, c); };
const keyhole = (c, c2) => (p, x, y, r) => { p.poly(S.ngon(8, r, 22.5, x, y), c).circle(x, y + r * 0.22, r * 0.3, c2).poly([[x - r * 0.14, y + r * 0.2], [x + r * 0.14, y + r * 0.2], [x + r * 0.28, y - r * 0.6], [x - r * 0.28, y - r * 0.6]], c2); };
const gearOrn = (c, c2) => (p, x, y, r, i = 0) => { p.poly(S.rot(S.gear(8, r * 0.72, r), i * 11).map(([a, b]) => [a + x, b + y]), c).circle(x, y, r * 0.42, c2).circle(x, y, r * 0.16, c); };
const shell = (c, c2) => (p, x, y, r) => { p.poly(S.move(S.scallops(r * 2, r * 0.55, 5, -r * 0.7, 4), x, y), c); for (let k = -2; k <= 2; k++) p.line([[x + k * r * 0.12, y - r * 0.7], [x + k * r * 0.4, y + r * 0.35]], r * 0.07, c2, 0.8); };
const flake = (c) => (p, x, y, r, i = 0) => { for (let k = 0; k < 3; k++) { const a = ((k * 60 + i * 13) * Math.PI) / 180, dx = Math.cos(a) * r, dy = Math.sin(a) * r; p.line([[x - dx, y - dy], [x + dx, y + dy]], r * 0.2, c); } p.poly(S.ngon(6, r * 0.34, 30, x, y), c); };

export const THEMES = {
  // aubergine wood, saffron cloth, sea-blue and chalk: the travelling players' wagon. Players, tall tales, comedy, fairs.
  carnival: makeTheme({
    name: 'carnival', edge: 'dark', arch: 'round', mood: 'dusk',
    pal: { frame: ['#1c1424', '#33243f', '#574068'], curtain: ['#5a3a12', '#a8742a', '#d9a548'], trim: '#e8d6a8', sky: ['#a85f5c', '#e2ad7c'], floor: ['#3f2a26', '#7d5a48'], lead: '#2f5a86', counter: '#7a3f6a', accent: '#d9a548', ink: '#130e18', cream: '#eee0c0', haze: '#d9a58c', halo: '#f6c48a', wall: '#0c0812' },
    grade: { sat: 0.9, shadow: '#2a1440', light: '#ffc27a', amount: 0.28 },
    ornament: pennant('#e8d6a8', '#7fa0bf'), music: { mode: 'major', root: 55, bpm: 104, voice: 'organ', feel: 'waltz' },
  }),
  // spruce, birch and rowan-red in a straw-coloured mist: the forester's theatre. Folk tales, tricksters, beasts.
  woodland: makeTheme({
    name: 'woodland', edge: 'dark', arch: 'pointed', mood: 'day',
    pal: { frame: ['#0f1c18', '#1f3a30', '#3a5f4c'], curtain: ['#33261f', '#6e5140', '#a8896a'], trim: '#c2543a', sky: ['#7d9270', '#dcd3a0'], floor: ['#2a2418', '#5f5234'], lead: '#c2543a', counter: '#3a6a5a', accent: '#e3c75a', ink: '#0c1210', cream: '#ece2c4', haze: '#b9c0a0', halo: '#f0dc98', wall: '#080d0b' },
    grade: { sat: 0.9, shadow: '#14302a', light: '#ffe09a', amount: 0.28 },
    ornament: acorn('#c2543a', '#e3c75a'), music: { mode: 'dorian', root: 50, bpm: 88, voice: 'kalimba', feel: 'drone' },
  }),
  // indigo deep, coral and brass: the tide-pool theatre. Sea voyages, lighthouses, drowned cities, weather.
  abyss: makeTheme({
    name: 'abyss', edge: 'dark', arch: 'scallop', mood: 'night',
    pal: { frame: ['#0c1830', '#183050', '#2f5878'], curtain: ['#0e3038', '#1c5f66', '#479a90'], trim: '#d39a58', sky: ['#173f5c', '#69aaa8'], floor: ['#132b40', '#2a5f72'], lead: '#d06a50', counter: '#2c8a80', accent: '#e9d98a', ink: '#080e1c', cream: '#e6e8d2', haze: '#6fa5b0', halo: '#8fd6d0', wall: '#060b16' },
    grade: { sat: 0.9, shadow: '#081a44', light: '#9fe0d0', amount: 0.3 },
    ornament: shell('#e8a657', '#0f1b33'), music: { mode: 'lydian', root: 52, bpm: 72, voice: 'glass', feel: 'arp' },
  }),
  // ink-blue, bone and candle amber: the attic after dark. Ghost stories, old houses, bargains, mischief.
  midnight: makeTheme({
    name: 'midnight', edge: 'dark', arch: 'pointed', mood: 'night',
    pal: { frame: ['#10121f', '#1f2440', '#3a4168'], curtain: ['#231a2e', '#4a3558', '#7a5c86'], trim: '#e0ae5c', sky: ['#1f2748', '#566090'], floor: ['#191824', '#383648'], lead: '#d8d2c0', counter: '#5a4a8a', accent: '#e8b45a', ink: '#0a0a12', cream: '#e8e2d0', haze: '#6a70a0', halo: '#c8c0f0', wall: '#06060c' },
    grade: { sat: 0.92, shadow: '#10143a', light: '#ffd9a0', amount: 0.28 },
    ornament: keyhole('#e0ae5c', '#10121f'), music: { mode: 'harmonicMinor', root: 50, bpm: 80, voice: 'celesta', feel: 'waltz' },
  }),
  // copper, verdigris and soot: the mechanical theatre. Automata, inventors, cities, journeys by machine.
  clockwork: makeTheme({
    name: 'clockwork', edge: 'dark', arch: 'square', mood: 'day',
    pal: { frame: ['#1a1716', '#342b26', '#5c4a3c'], curtain: ['#1b3332', '#2e5d56', '#639a84'], trim: '#c98642', sky: ['#b08048', '#dcc394'], floor: ['#33271f', '#6e533c'], lead: '#bb733c', counter: '#3d8275', accent: '#e4b85e', ink: '#14100e', cream: '#e9dcc2', haze: '#cbb793', halo: '#f5c684', wall: '#0b0908' },
    grade: { sat: 0.88, shadow: '#12322f', light: '#ffc27a', amount: 0.3 },
    ornament: gearOrn('#d98c3f', '#1d1a18'), music: { mode: 'mixolydian', root: 53, bpm: 112, voice: 'musicbox', feel: 'march' },
  }),
  // ice blue, lingonberry and cream: the winter parlour. Northern tales, journeys through snow, quiet endings.
  frost: makeTheme({
    name: 'frost', edge: 'pale', arch: 'round', mood: 'dawn',
    pal: { frame: ['#172438', '#2c4256', '#557280'], curtain: ['#4a1a27', '#8a2f3e', '#bf5a66'], trim: '#e6d8b8', sky: ['#8fb6c4', '#dde8e4'], floor: ['#b9c9ce', '#e6ebe4'], lead: '#a8343f', counter: '#3f7190', accent: '#e9bb55', ink: '#111827', cream: '#efe8d8', haze: '#d3e0e6', halo: '#fdeccb', wall: '#0a1220' },
    grade: { sat: 0.9, shadow: '#122a52', light: '#ffe0c0', amount: 0.26 },
    ornament: flake('#f1e3c0'), music: { mode: 'major', root: 60, bpm: 76, voice: 'celesta', feel: 'arp' },
  }),
};

export function resolveTheme(t) {
  if (!t) return THEMES.carnival;
  if (typeof t === 'string') { if (!THEMES[t]) throw new Error(`unknown theme "${t}" (have: ${Object.keys(THEMES).join(', ')})`); return THEMES[t]; }
  if (t.pal && t.moods && t.music) return t;
  const base = t.base ? THEMES[t.base] : null;
  return makeTheme(base ? { ...base, ...t, pal: { ...base.pal, ...t.pal }, moods: { ...base.moods, ...t.moods }, music: { ...base.music, ...t.music }, grade: { ...base.grade, ...t.grade } } : t);
}
