// The water a slam throws off the bow wave: bursts of fine droplets, squeezed
// out low over the sea. Each burst is a handful of soft milky clumps that left
// the crest together and drift apart; a few single drops fly ahead of them.
// Nothing here is a sheet: no surface, no film, no inner lines. Flights are
// closed-form in the time since the slam: nothing is simulated and a seek
// shows the same bursts.
import {
  DynamicDrawUsage, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, DoubleSide,
  ShaderMaterial, Vector4
} from 'three'
import { shaderPair } from './dialect.js'
import { skyHelpers } from './ocean-shader.js'
import { hash01, clamp } from './random.js'
import { fanSpeed } from './bow-wave.js'

const BURSTS = 22, CLUMPS = 308, DROPS = 60, EACH = CLUMPS + DROPS, LIFE = 2.9, FACTS = 7

export const splashVertexInputs = [['corner', 'vec3f'], ['ia', 'vec4f'], ['ib', 'vec4f'], ['ic', 'vec4f'], ['eye', 'vec4f'], ['air', 'vec4f'], ['lens', 'vec4f']]
export const splashFragmentInputs = [['uv', 'vec2f'], ['ia', 'vec4f'], ['ib', 'vec4f'], ['ic', 'vec4f'], ['world', 'vec4f'], ['eye', 'vec4f'], ['view', 'vec4f'],
  ['sun', 'vec4f'], ['light', 'vec4f'], ['horizon', 'vec4f'], ['zenith', 'vec4f'], ['lens', 'vec4f'], ['foamTex', 'tex']]
const header = (name, inputs) => `fn ${name}(${inputs.map(([n, t]) => t === 'tex' ? `TEX(${n})` : `${n}: ${t}`).join(', ')}) -> vec4f {`

// ia = launch point and time, ib = velocity and seed (from 1 on: a clump),
// ic = radius (m), streak (s), life (s), hold of the wind.
const flight = /* wgsl */`
fn splashAt(a: f32, ia: vec4f, ib: vec4f, ic: vec4f, air: vec4f) -> vec3f {
  let k: f32 = 0.35 + 1.5 * ic.w;
  let e: f32 = (1.0 - exp(-k * a)) / k;
  let p: vec3f = ia.xyz + ib.xyz * e + air.xyz * (ic.w * (a - e));
  return vec3f(p.x, p.y - 9.81 * (a - e) / k, p.z);
}
`
const vertex = `${header('splashVertex', splashVertexInputs)}
  let age: f32 = lens.x - ia.w;
  let a: f32 = max(age, 0.0);
  let on: f32 = step(0.0, age) * step(age, ic.z);
  let p: vec3f = splashAt(a, ia, ib, ic, air);
  let to: vec3f = eye.xyz - p;
  let toward: vec3f = normalize(to);
  let across: vec3f = normalize(cross(vec3f(0.0, 1.0, 0.0), toward));
  let above: vec3f = cross(toward, across);
  let pixel: f32 = length(to) / max(lens.y, 1.0);
  let step1: vec3f = splashAt(a + 0.01, ia, ib, ic, air) - p;
  let run: vec2f = vec2f(dot(step1, across), dot(step1, above)) * 100.0;
  if (ib.w >= 1.0) {
    // A clump faces the eye, is drawn out along its flight and spreads as it
    // thins out. Flying at the eye it has no such direction and stays round.
    let turn: f32 = ib.w * 37.0;
    let way: vec2f = normalize(run + vec2f(cos(turn), sin(turn)) * 1.2);
    let size: f32 = ic.x * (0.45 + 1.5 * min(a, 1.2)) * on;
    let r: vec2f = way * (corner.y * (1.0 + 0.16 * min(length(run), 6.0))) + vec2f(-way.y, way.x) * corner.x;
    return vec4f(p + (across * r.x + above * r.y) * size, 100.0);
  }
  // A drop is a short streak along its flight, as long as the shutter is open.
  let way: vec2f = run / max(length(run), 0.001);
  let wide: f32 = max(ic.x, 0.75 * pixel);
  let r: vec2f = way * (corner.y * (wide + 0.5 * ic.y * length(run))) + vec2f(-way.y, way.x) * (corner.x * wide);
  // Never thinner than a pixel and a half: the fragment fades it instead.
  return vec4f(p + (across * r.x + above * r.y) * on, ic.x / max(pixel, 0.00001));
}`
const fragment = `${header('splashShade', splashFragmentInputs)}
  let age: f32 = clamp((lens.x - ia.w) / max(ic.z, 0.001), 0.0, 1.0);
  let clump: f32 = step(1.0, ib.w);
  // Soft lumps give the clump its ragged outline, fine grain its droplets.
  let st: vec2f = uv.xy * vec2f(0.09, 0.07) + vec2f(ib.w * 7.3, ib.w * 3.7);
  let lod: f32 = clamp(log2(max(length(fwidth(st)) * 256.0, 1.0)), 0.0, 5.0);
  let lump: f32 = SAMPLE(foamTex, st, max(lod, 3.0)).z;
  let grain: f32 = SAMPLE(foamTex, st * 3.1 + vec2f(0.31, 0.17), min(lod + 1.2, 6.0)).z;
  let r: f32 = length(uv.xy);
  let body: f32 = smoothstep(0.0, 1.0, 1.0 - r) * smoothstep(0.25 + 0.2 * age, 0.75 + 0.1 * age, lump + 0.35 * (1.0 - r));
  let thick: f32 = body * (0.3 + 1.25 * smoothstep(0.3, 0.7, grain));
  let drop: f32 = (1.0 - smoothstep(0.3, 1.0, r)) * 0.9;
  var alpha: f32 = mix(drop, min(thick * 0.62, 0.85), clump);
  let gone: f32 = 1.0 - smoothstep(mix(0.6, 0.12, clump), 0.95, age);
  alpha = alpha * gone * smoothstep(0.0, 0.1, age) * clamp(world.w / 0.75, 0.0, 1.0) * lens.z;
  if (alpha < 0.004) {
    discard;
  }
  let V: vec3f = normalize(eye.xyz - world.xyz);
  let fwd: f32 = pow(max(dot(-V, sun.xyz), 0.0), 3.0);
  let amb: vec3f = (zenith.rgb * 0.62 + horizon.rgb * 0.38) * light.w;
  // Milky all through, a little greyer where it is thin; drops catch the light.
  let bright: f32 = mix(1.0, smoothstep(0.1, 0.7, thick), clump);
  var col: vec3f = amb * mix(vec3f(0.86, 0.91, 0.94), vec3f(1.2, 1.2, 1.18), bright) + light.rgb * (sun.w * (0.12 + 0.14 * bright + 0.35 * fwd));
  let dist: f32 = max(dot(world.xyz - eye.xyz, view.xyz), 0.0);
  let fd: f32 = eye.w * dist;
  col = mix(col, seaSky(normalize(vec3f(-V.x, 0.0001, -V.z)), sun, light, horizon, zenith), 1.0 - exp(-fd * fd));
  return vec4f(col, alpha);
}`

const glslType = { vec4f: 'vec4', tex: 'sampler2D' }
function glMaterial(sh, u) {
  const uniforms = {}
  for (const k of Object.keys(u)) uniforms['u_' + k] = u[k]
  const own = { corner: 'position', ia: 'iA', ib: 'iB', ic: 'iC' }, seen = { uv: 'vUv', ia: 'vA', ib: 'vB', ic: 'vC', world: 'vW' }
  const declare = (inputs, skip) => inputs.filter(([n]) => !(n in skip)).map(([n, t]) => `uniform ${glslType[t]} u_${n};`).join('\n')
  const call = (name, inputs, map) => `${name}(${inputs.map(([n]) => map[n] ?? 'u_' + n).join(', ')})`
  const pass = 'varying vec2 vUv;\nvarying vec4 vA;\nvarying vec4 vB;\nvarying vec4 vC;\nvarying vec4 vW;\n'
  return new ShaderMaterial({
    name: 'Bow splash (GLSL)', uniforms,
    vertexShader: `${declare(splashVertexInputs, own)}\nattribute vec4 iA;\nattribute vec4 iB;\nattribute vec4 iC;\n${pass}${sh.vertex.glsl}
void main() {
  vUv = position.xy; vA = iA; vB = iB; vC = iC;
  vW = ${call('splashVertex', splashVertexInputs, own)};
  gl_Position = projectionMatrix * viewMatrix * vec4(vW.xyz, 1.0);
}`,
    fragmentShader: `${declare(splashFragmentInputs, seen)}\n${pass}${sh.fragment.glsl}
void main() {
  gl_FragColor = ${call('splashShade', splashFragmentInputs, seen)};
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
  })
}

/**
 * `ocean` is a createOcean result, `bow` a createBowWave result, `wind` the
 * apparent wind [x, z] in m/s. Add `object` to the scene and call
 * `update(seconds, camera, height)` with the drawing height in pixels.
 */
export async function createBowSplash({ ocean, bow, wind = [0, 0], flow = [0, 0], strength = 1 }) {
  if (!ocean?.uniforms || !bow?.events || ![...wind, ...flow, strength].every(Number.isFinite) || strength <= 0) throw new TypeError('Expected an ocean and a bow wave')
  const v4 = (...a) => ({ value: new Vector4(...a) }), { eye, view, sun, light, horizon, zenith, foamTex } = ocean.uniforms
  const u = { eye, view, sun, light, horizon, zenith, foamTex, air: v4(wind[0], 0, wind[1], 0), lens: v4(0, 1000, 1, 0) }
  const sh = { vertex: shaderPair(vertex, flight), fragment: shaderPair(fragment, skyHelpers) }
  const material = ocean.stats.renderer === 'webgpu' ? (await import('./bow-splash-gpu.js')).splashMaterial(sh, u) : glMaterial(sh, u)
  Object.assign(material, { transparent: true, depthWrite: false, blending: NormalBlending, side: DoubleSide })

  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 2, 1, 3])
  const budget = bow.events.length * EACH
  const [ia, ib, ic] = ['iA', 'iB', 'iC'].map(n => {
    const a = new InstancedBufferAttribute(new Float32Array(budget * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute(n, a)
    return a
  })
  geometry.instanceCount = 0
  const object = new Mesh(geometry, material)
  object.name = 'Bow splash'
  object.frustumCulled = false
  object.renderOrder = 11
  object.visible = false
  const filled = bow.events.map(() => -Infinity)

  // All water of one slam: squeezed out sideways, low over the sea and swept
  // aft. How far it goes along the crest comes from the strength and the seed.
  function fill(n, e) {
    const key = Math.round(e.seed * 1e6), power = e.strength * strength, root = Math.sqrt(power), knots = e.line.length / FACTS - 1
    for (let j = 0; j < EACH; j++) {
      const r = k => hash01(key, j, k), drop = j >= CLUMPS, i = n * EACH + j, burst = j % BURSTS, of = k => hash01(key, burst, k + 60)
      // Clumps of a burst share place, throw and moment; those slow at the root
      // are small and close, so the burst tapers back to the crest.
      const at = clamp((burst + .9 * of(0)) / BURSTS + .07 * (r(2) - .5), 0, 1), lobe = fanSpeed(e, at) * strength
      const g = Math.min(knots - .001, at * knots), k = Math.floor(g), m = g - k, l = o => e.line[k * FACTS + o] * (1 - m) + e.line[k * FACTS + FACTS + o] * m
      // Weaker slams throw fewer bursts, and dry plating throws none.
      const gone = k + 2 > e.count || of(1) > (.75 + .45 * power) * Math.sqrt(l(5)) || lobe < 2
      const far = drop ? .8 + .3 * r(3) : (.18 + .82 * Math.sqrt(r(3))) * (.7 + .3 * of(3)), speed = lobe * far
      // 25 to 40 degrees above the water, drops a little more scattered.
      const rise = .46 + .24 * of(4) + (drop ? .2 : .16) * (r(4) - .5), up = speed * Math.sin(rise), out = speed * Math.cos(rise)
      const aft = .35 + (.8 + 2.6 * at + 1.6 * (of(5) - .5) + 1.4 * (r(5) - .5)) / (Math.hypot(flow[0], flow[1]) || 1)
      // One interval late: by then both launch points beside it are known.
      const born = l(6) + e.line[k * FACTS + FACTS + 6] - e.line[k * FACTS + 6] + .12 * of(6) + .08 * r(6)
      ia.array.set([l(0) + .5 * (r(8) - .5), l(1) - .15, l(2) + .5 * (r(9) - .5), born], i * 4)
      ib.array.set([l(3) * out + flow[0] * aft, up, l(4) * out + flow[1] * aft, r(10) * .98 + (drop ? 0 : 1)], i * 4)
      ic.array.set(drop ? [.01 + .02 * r(11) ** 2, .028, gone ? 0 : .7 + .5 * r(13), .16 + .14 * r(14)]
        : [(.13 + .25 * r(11) ** 1.5) * (.6 + .4 * root), 0, gone ? 0 : .7 + .6 * r(13), .1 + .25 * r(14) * far], i * 4)
    }
    filled[n] = e.start + e.count
  }

  function update(seconds, camera, height = 1080) {
    if (!Number.isFinite(seconds)) throw new RangeError('Invalid splash time')
    let last = 0, touched = false
    bow.events.forEach((e, n) => {
      const age = seconds - e.start
      if (!(age >= -.02 && age < LIFE)) return
      if (filled[n] !== e.start + e.count) { fill(n, e); touched = true }
      last = n + 1
    })
    geometry.instanceCount = last * EACH
    object.visible = last > 0
    if (touched) ia.needsUpdate = ib.needsUpdate = ic.needsUpdate = true
    u.lens.value.set(seconds, .5 * height * (camera?.projectionMatrix.elements[5] ?? 2), .95 * clamp(strength, .5, 1), 0)
  }
  function dispose() { object.removeFromParent(); geometry.dispose(); material.dispose() }
  return { object, update, dispose }
}
