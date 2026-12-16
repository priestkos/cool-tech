// The op registry — trimmed for Daedala Sim Lab pack scenes (see UPSTREAM.md).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { definePlugin } from '../plugins/define.js';
import { PluginSet, setCoreSet, opSource } from '../plugins/set.js';
import sources from './sources.js';
import modify from './modify.js';
import instance from './instance.js';
import check from './check.js';
import gpu from './gpu.js';
import fields from './fields.js';
import curves from './curves.js';
import rigid from './rigid.js';
import generate from './generate.js';
import trees from './trees.js';
import paths from './paths.js';
import erode from './erode.js';
import exportOps from './export.js';
import fracture from './fracture.js';
import facade from './facade.js';
import cloth from './cloth.js';
import conifer from './conifer.js';
import leaf from './leaf.js';
import stone from './stone.js';
import tectonicsOps from './tectonics.js';
import streampowerOps from './streampower.js';
import hydrologyOps from './hydrology.js';
import ecoscatterOps from './ecoscatter.js';
import occlusion from './occlusion.js';
import impostor from './impostor.js';
import vat from './vat.js';
import booleanOps from './boolean.js';
import bevelOps from './bevel.js';
import remeshOps from './remesh.js';

export const registry = new Map();
for (const op of [
  ...sources,
  ...modify,
  ...instance,
  ...check,
  ...gpu,
  ...fields,
  ...curves,
  ...rigid,
  ...generate,
  ...trees,
  ...paths,
  ...erode,
  ...exportOps,
  ...fracture,
  ...facade,
  ...cloth,
  ...conifer,
  ...leaf,
  ...stone,
  ...tectonicsOps,
  ...streampowerOps,
  ...hydrologyOps,
  ...ecoscatterOps,
  ...occlusion,
  ...impostor,
  ...vat,
  ...booleanOps,
  ...bevelOps,
  ...remeshOps,
]) {
  if (registry.has(op.name)) throw new Error(`duplicate op ${op.name}`);
  registry.set(op.name, op);
}

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const pageModules = kind => Object.fromEntries(Object.entries(pkg.exports ?? {}).filter(([k]) => k.startsWith(`./${kind}/`)).map(([k, v]) => [k.slice(kind.length + 3), v]));
export const corePlugin = definePlugin({ name: 'core', version: pkg.version, description: "Daedala's own ops and page modules", ops: [...registry.values()], solvers: pageModules('solvers'), nodes: pageModules('nodes') }, { core: true });
export const coreSet = setCoreSet(new PluginSet().add(corePlugin, { kind: 'core', root: fileURLToPath(new URL('../..', import.meta.url)), source: { type: 'core', label: 'core' }, resolve: p => fileURLToPath(new URL(`../../${p}`, import.meta.url)) }));

export function describeOp(op) {
  const settings = {};
  for (const [k, v] of Object.entries(op.settings ?? {})) {
    settings[k] = { type: v.type, ...(v.values ? { values: v.values } : {}), ...(v.default !== undefined && typeof v.default !== 'function' ? { default: v.default } : {}), ...(v.required ? { required: true } : {}), ...(v.min !== undefined ? { min: v.min } : {}), ...(v.max !== undefined ? { max: v.max } : {}), ...(v.doc ? { doc: v.doc } : {}) };
  }
  const inputs = op.inputs ?? { min: 0, max: 0 };
  return {
    name: op.name, version: op.version, category: op.category, summary: op.summary,
    inputs: { min: inputs.min, max: inputs.max === Infinity ? 'any' : inputs.max, ...(inputs.doc ? { doc: inputs.doc } : {}) },
    settings, reads: op.reads ?? [], writes: op.writes ?? [], example: op.example, pitfalls: op.pitfalls ?? [],
    ...(op.sideEffect ? { alwaysRuns: true } : {}),
    source: sourceOf(op),
  };
}

export function sourceOf(op) {
  const s = opSource(op);
  if (!s || s.kind === 'core') return { plugin: 'core', version: pkg.version };
  return { plugin: s.plugin, version: s.version, kind: s.kind, name: s.qualified };
}