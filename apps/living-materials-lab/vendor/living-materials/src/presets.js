// Presets by name, across all materials. They are plain JSON: { type, preset } is a material spec, ready for stage.add.
import { loadAll } from './materials/index.js';

let all = null;

export const presets = {
  /** Every preset of every material: { name: { type, preset, label, description, params } }. Where two materials share a name, the other one is listed as 'scales/peacock'. */
  async all() {
    if (!all) {
      all = loadAll().then((materials) => {
        const list = {};
        for (const m of Object.values(materials)) {
          for (const [name, p] of Object.entries(m.presets)) {
            if (list[name]) list[`${list[name].type}/${name}`] = list[name];
            list[name] = { type: m.type, preset: name, label: p.label || name, description: p.description || '', params: p.params };
          }
        }
        return list;
      });
    }
    return all;
  },

  /** The material spec for a preset name such as 'amethyst', or null. 'scales/peacock' names the material too, which settles names that two materials share. */
  async find(name) {
    const list = await presets.all(), [type, own] = String(name).split('/'), p = list[name] || (own && list[own]?.type === type ? list[own] : null);
    return p ? { type: p.type, preset: p.preset } : null;
  },
};
