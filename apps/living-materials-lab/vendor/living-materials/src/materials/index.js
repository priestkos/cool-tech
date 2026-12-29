// The materials. Each lives in a file of its own and is loaded when first used; _interface.md explains how to write one.
import { PALETTE_MAX } from '../core/params.js';

const LOADERS = {
  scales: () => import('./scales.js'),
  solid: () => import('./solid.js'),
  crystal: () => import('./crystal.js'),
  liquid: () => import('./liquid.js'),
  strands: () => import('./strands.js'),
  feathers: () => import('./feathers.js'),
  wings: () => import('./wings.js'),
  gem: () => import('./gem.js'),
};

const known = new Map();

/** Parameters every unit material has. A material may repeat a key to change its default or range. */
export const UNIT_PARAMS = {
  size: { type: 'number', min: 0.2, max: 4, step: 0.01, default: 1, label: 'Size', group: 'Shape', help: 'Size of one unit compared with the space it has.' },
  variation: { type: 'number', min: 0, max: 0.9, step: 0.01, default: 0.2, label: 'Size variety', group: 'Shape', help: 'How much sizes differ.' },
  groups: { type: 'number', min: 0, max: 1, step: 0.01, default: 0.4, label: 'Large and small regions', group: 'Shape', help: 'Units grow larger together in some places and stay small in others, so the eye finds something to rest on.' },
  spring: { type: 'number', min: 2, max: 40, step: 0.1, default: 14, label: 'Firmness', group: 'Motion', help: 'How strongly units are drawn to their place.' },
  damping: { type: 'number', min: 0.1, max: 1.5, step: 0.01, default: 0.55, label: 'Calm', group: 'Motion', help: 'Low: units overshoot and swing. High: they settle at once.' },
  flex: { type: 'number', min: 0, max: 3, step: 0.01, default: 1, label: 'Flexibility', group: 'Motion', help: 'How far units bend when something moves them.' },
};

/** For materials whose units stick out: the default keeps words readable and limbs slim (see lm_fit in the interface). */
export const FIT = { type: 'number', min: 0, max: 1, step: 0.01, default: 1, label: 'Respects thin shapes', group: 'Shape', help: 'Units get shorter where the form is thin, so that letters stay readable. 0: the same length everywhere.' };

/** Bring a definition into its full form and check what cannot work. */
export function define(def) {
  if (!def || !def.type) throw new Error('living-materials: a material needs a type.');
  const parts = def.parts || [{ kind: def.kind || 'units', pass: def.pass, meshes: def.meshes, wgsl: def.wgsl, reach: def.reach, lodPixels: def.lodPixels, shadowLod: def.shadowLod, cull: def.cull, stride: def.stride, margin: def.margin }];
  const units = parts.some((p) => p.kind === 'units' && !p.spare) && !def.fixed;
  for (const p of parts) {
    if (p.kind === 'units' && !p.meshes) throw new Error(`living-materials: "${def.type}" has unit parts without meshes.`);
    if (!p.wgsl?.surface) throw new Error(`living-materials: "${def.type}" has a part without a surface function.`);
  }
  const params = units ? { ...UNIT_PARAMS, ...def.params } : { ...Object.fromEntries(['spring', 'damping'].map((k) => [k, UNIT_PARAMS[k]])), ...def.params };
  for (const [k, s] of Object.entries(params)) if (s.type === 'palette' && s.default.length > PALETTE_MAX) throw new Error(`living-materials: "${def.type}.${k}" has more than ${PALETTE_MAX} colours.`);
  return { presets: {}, resourceList: [], ...def, params, parts };
}

/** Add a material of your own, or replace one. */
export function registerMaterial(def) {
  const full = define(def);
  known.set(def.type, Promise.resolve(full));
  return full;
}

export function loadMaterial(type) {
  if (!known.has(type)) {
    if (!LOADERS[type]) return Promise.reject(new Error(`living-materials: unknown material "${type}". One of ${Object.keys(LOADERS).join(', ')}, or registerMaterial().`));
    known.set(type, LOADERS[type]().then((m) => define(m.default)));
    known.get(type).catch(() => known.delete(type));
  }
  return known.get(type);
}

export const materialTypes = () => [...new Set([...Object.keys(LOADERS), ...known.keys()])];

/** Every material that can be loaded, by type. Files that are missing are left out. */
export async function loadAll() {
  const all = await Promise.allSettled(materialTypes().map(loadMaterial));
  return Object.fromEntries(all.filter((r) => r.status === 'fulfilled').map((r) => [r.value.type, r.value]));
}
