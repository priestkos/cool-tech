// Movement that is part of a scene: values with keys on a common length of time. A saved scene carries it as `motion`, and stage.load() plays it.
//   { duration: 4, loop: true, tracks: [{ object: 0, path: 'fields.grow.progress', keys: [[0, 0], [2.5, 1, 'outCubic']] }, { path: 'camera.fov', keys: [...] }] }
// A track without `object` belongs to the stage (camera.*, post.*, env.*). A key is [seconds, value, ease on the way to it]. In a loop the last key leads back to the first.
import { clone, ease, setPath } from './core/math.js';
import { ENVIRONMENTS } from './core/environment.js';
import { lerpValue } from './core/params.js';

const typeOf = (v) => (typeof v === 'number' ? 'number' : typeof v === 'string' && /^(#|rgb)/.test(v) ? 'color' : Array.isArray(v) ? (typeof v[0] === 'string' ? 'palette' : 'vec3') : 'step');

/** The value of a track at a time, in between its keys. @param {any[][]} keys sorted by time @param {{duration?:number, loop?:boolean}} [how] */
export function valueAt(keys, t, { duration = 0, loop = false } = {}) {
  const n = keys.length;
  if (n === 1) return clone(keys[0][1]);
  let i = keys.findIndex((k) => k[0] > t), a, b, from, to;
  if (i > 0) [a, b, from, to] = [keys[i - 1], keys[i], keys[i - 1][0], keys[i][0]];
  else if (loop && duration > 0) { // round the end
    [a, b] = [keys[n - 1], keys[0]];
    [from, to] = i === 0 ? [a[0] - duration, b[0]] : [a[0], b[0] + duration];
  } else return clone(keys[i === 0 ? 0 : n - 1][1]);
  const k = to - from > 1e-6 ? (t - from) / (to - from) : 1;
  return lerpValue(typeOf(a[1]), a[1], clone(b[1]), ease(b[2] || 'inOutSine')(Math.min(1, Math.max(0, k))));
}

/** An environment with everything a preset says written out, so that single values in it can move. */
function written(env) {
  const { preset = 'studio', ...own } = typeof env === 'string' ? { preset: env } : env;
  return clone({ ...ENVIRONMENTS[preset], ...own });
}

export class Motion {
  /** @param {any} stage @param {{duration?:number, loop?:boolean, speed?:number, tracks?:{object?:number|string, path:string, keys:any[][]}[]}} data @param {any[]} [objects] what `object` numbers count, default stage.objects */
  constructor(stage, { duration = 4, loop = true, speed = 1, tracks = [] } = {}, objects = stage.objects) {
    this.stage = stage;
    this.objects = objects;
    this.duration = Math.max(0.05, duration);
    this.loop = loop;
    this.speed = speed;
    this.tracks = tracks.map((t) => ({ ...t, keys: [...t.keys].sort((a, b) => a[0] - b[0]) })).filter((t) => t.keys.length);
    this.time = 0;
    this.playing = true;
  }

  /** Called by the stage before every step. */
  advance(dt) {
    if (!this.playing) return;
    this.apply(this.time);
    this.time += dt * this.speed * (this.stage.reducedMotion ? 0.15 : 1);
    if (this.time < this.duration) return;
    if (this.loop) this.time %= this.duration;
    else [this.time, this.playing] = [this.duration, false];
  }

  /** Show the moment at `t` seconds. */
  seek(t) {
    this.time = Math.min(this.duration, Math.max(0, t));
    this.apply(this.time);
    return this;
  }

  apply(t) {
    let env = null;
    for (const track of this.tracks) {
      const value = valueAt(track.keys, t, this), path = track.path;
      if (track.object === undefined || track.object === null) {
        if (!path.startsWith('env.')) this.stage.set({ [path]: value });
        else { // the surroundings are baked as a whole, so all their changes go in together
          env ||= written(this.stage.env);
          setPath(env, path.slice(4), value);
        }
        continue;
      }
      const o = typeof track.object === 'number' ? this.objects[track.object] : this.objects.find((x) => x.name === track.object);
      if (o?.isReady && !o.disposed) o.set({ [path]: value });
    }
    if (env && JSON.stringify(env) !== JSON.stringify(this.stage.env)) this.stage.env = env;
  }

  toJSON() {
    return { duration: this.duration, loop: this.loop, ...(this.speed !== 1 ? { speed: this.speed } : {}), tracks: clone(this.tracks) };
  }
}
