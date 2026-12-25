import {
  DataTexture, HalfFloatType, LinearFilter, Mesh, PlaneGeometry, RedFormat, RenderTarget, Scene, ShaderMaterial, Vector4
} from 'three'

const vertexShader = 'varying vec2 waCoord; void main(){waCoord=uv;gl_Position=vec4(position.xy,0.,1.);}'

// Moving contacts in metres and seconds. Each source keeps its previous and
// latest host sample, so every fixed 1/60 s tick sees an interpolated body.
// The volume pushed ahead and released behind is expressed in the water
// frame: a body held still in a current still dams the flow in front of it.
export const contactLimit = 4
export const contactRate = 60
const entry = .18, exit = .3, trailLimit = 64, trailLife = 3.2
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
const smooth = x => { const t = clamp(x); return t * t * (3 - 2 * t) }

// GLSL shared by every pass that reads contacts. Uniform names are prefixed
// per pass so a single compile unit never declares a function twice.
// body = (x, z, waterline radius, immersed depth), move = (relative vx, vz,
// d depth/dt, gain). The footprint is the displaced water column.
export function contactUniforms(prefix) {
  const names = [prefix + 'Touch']
  for (let i = 0; i < contactLimit; i++) names.push(prefix + 'Body' + i, prefix + 'Move' + i)
  return names
}
export function contactGLSL(p) {
  return /* glsl */`
float ${p}Foot(vec2 d,vec4 body){
  float r=length(d)/max(.001,body.z);
  return body.w*(1.-smoothstep(.42,1.18,r));
}
// The column displaced now, minus the previous one at the departure point
// of the solver's own transport. The excess over the footprint is then
// carried exactly, including around the hull and through the stone wake.
float ${p}Source(vec2 at,vec2 departure,vec4 body,vec4 pace,vec4 last){
  if(pace.w<=.0)return .0;
  float now=${p}Foot(at-body.xy,body);
  float then=${p}Foot(departure-last.xy,vec4(body.xyz,last.z));
  return now-then;
}
// Potential flow past an immersed sphere, sliced at its symmetry plane.
// stream is the water relative to the hull; inside, water moves with it.
vec2 ${p}Around(vec2 at,vec4 body,vec4 pace){
  if(pace.w<=.0)return vec2(.0);
  vec2 d=at-body.xy;
  float r=max(length(d),.0001);
  float radius=max(.001,body.z);
  vec2 n=d/r;
  vec2 stream=-pace.xy;
  float s=radius/max(r,radius);
  vec2 outside=.5*s*s*s*(stream-3.*dot(stream,n)*n);
  float inside=1.-smoothstep(.82*radius,1.02*radius,r);
  float blockage=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  return mix(outside,pace.xy,inside)*blockage*(1.-smoothstep(3.*radius,5.*radius,r));
}
// Bernoulli head of that flow relative to the free stream, metres:
// a bulge at the bow and a drawdown on the flanks (1/2g = 0.051 s²/m).
// The flow separates in the lee: a weak base suction replaces the
// symmetric stern bulge of the ideal flow.
float ${p}Head(vec2 at,vec4 body,vec4 pace){
  if(pace.w<=.0)return .0;
  vec2 d=at-body.xy;
  float radius=max(.001,body.z);
  float r=max(length(d),radius);
  vec2 n=d/max(length(d),.0001);
  vec2 stream=-pace.xy;
  float s=radius/r;
  vec2 local=stream+.5*s*s*s*(stream-3.*dot(stream,n)*n);
  float speed2=dot(stream,stream);
  float ideal=speed2-dot(local,local);
  float lee=smoothstep(.1,.7,dot(n,stream)/max(.001,sqrt(speed2)));
  float base=-.3*speed2*s*s;
  float immersion=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  // Under the hull the angular pattern fades as r², so its Laplacian
  // stays bounded instead of growing as 1/r² towards the centre.
  float inner=min(1.,dot(d,d)/(radius*radius));
  return mix(ideal,min(ideal,base),lee)*.051*immersion*inner*(1.-smoothstep(3.*radius,5.*radius,r));
}
float ${p}Inside(vec2 at,vec4 body,vec4 pace){
  if(pace.w<=.0)return .0;
  return (1.-smoothstep(.78*body.z,1.04*body.z,length(at-body.xy)))*pace.w;
}
`
}

// RG = horizontal velocity added by the bodies in m/s, B = entrained air,
// A = foam cleared by a hull. Semi-Lagrangian transport in the base current,
// exponential decay and a little eddy viscosity. Dry cells stay zero.
export const fieldInputs = Object.fromEntries(['ctArea', 'ctMap', 'ctFlow', 'ctGrid', ...contactUniforms('ct')].map(k => [k, 'vec4']))
export const fieldImages = { ctPast: 'colour', ctField: 'map', ctWet: 'map' }
const unrolled = (p, f, args) => Array.from({ length: contactLimit }, (_, i) => f(p + 'Body' + i, p + 'Move' + i, args)).join('\n  ')
export const fieldBody = /* glsl */`
${contactGLSL('ct')}
vec4 ctAdd(vec4 s,vec2 at,vec4 body,vec4 pace,float dt){
  if(pace.w<=.0)return s;
  float radius=max(.001,body.z);
  float speed=length(pace.xy);
  vec2 d=at-body.xy;
  float r=length(d);
  vec2 n=d/max(r,.0001);
  float immersion=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  float gap=max(.0,r-radius)/radius;
  float near=exp(-gap*gap*2.78);
  float inside=1.-smoothstep(.78*radius,1.04*radius,r);
  float pull=1.-exp(-dt*6.5*near*immersion);
  vec2 drag=s.xy+(pace.xy-s.xy)*pull;
  float facing=dot(n,pace.xy/max(.001,speed));
  float shoulder=1.-facing*facing;
  float band=(r-1.06*radius)/(.34*radius);
  float shell=exp(-band*band);
  float lee=(1.-smoothstep(-.6,.1,facing))*exp(-gap*gap*.69);
  float shear=smoothstep(.07,.45,speed)*(.12*shell+.9*shoulder*shoulder*shell+.3*lee);
  float plunge=smoothstep(.03,.32,abs(pace.z))*shell;
  float air=s.z+dt*5.4*(shear+plunge)*immersion*(1.-inside);
  air*=1.-inside*immersion;
  float clear=max(s.w,inside*immersion);
  return vec4(drag,air,clear);
}
vec4 ctStep(vec2 q){
  float depth=read_ctWet(q,0.).r;
  if(depth<=0.||ctTouch.y<.5)return vec4(0.);
  vec2 at=ctArea.xy+q*ctArea.zw;
  float dt=ctTouch.x;
  vec2 fq=ctMap.xy+q*(vec2(1.)-2.*ctMap.xy);
  vec2 base=ctFlow.xy+(read_ctField(fq,0.).xy*255.-vec2(128.))*ctFlow.z;
  vec2 around=${Array.from({ length: contactLimit }, (_, i) => 'ctAround(at,ctBody' + i + ',ctMove' + i + ')').join('+')};
  vec4 here=read_ctPast(q,0.)*ctTouch.z;
  vec2 upstream=q-(base+here.xy+around)*dt/ctArea.zw;
  upstream=mix(q,upstream,smoothstep(.0,.013,read_ctWet(upstream,0.).r));
  vec2 dx=vec2(ctGrid.x,.0);
  vec2 dz=vec2(.0,ctGrid.y);
  vec4 past=read_ctPast(upstream,0.);
  vec4 ring=read_ctPast(upstream+dx,0.)+read_ctPast(upstream-dx,0.)+read_ctPast(upstream+dz,0.)+read_ctPast(upstream-dz,0.);
  past=mix(past,ring*.25,ctGrid.z)*ctTouch.z;
  vec4 s=vec4(past.xy*exp(-dt*ctGrid.w),past.z*exp(-dt*.95),past.w*exp(-dt*.62));
  ${unrolled('ct', (b, m) => 's=ctAdd(s,at,' + b + ',' + m + ',dt);')}
  float shore=smoothstep(.0,.02,depth);
  return vec4(clamp(s.xy,vec2(-2.),vec2(2.))*shore,clamp(s.z,.0,1.)*shore,clamp(s.w,.0,1.));
}
`

// Validated host state. Unknown fields are rejected rather than ignored.
function contactState(state) {
  if (!state || typeof state !== 'object') throw new TypeError('Expected a contact state or null')
  for (const key of Object.keys(state)) {
    if (!['x', 'z', 'radius', 'depth'].includes(key)) throw new TypeError('Unknown contact field: ' + key)
  }
  const { x, z, radius = .1, depth = radius * .5 } = state
  if (![x, z, radius, depth].every(Number.isFinite) || radius < .005 || radius > 2 || depth < 0 || depth > 3) {
    throw new RangeError('Expected finite x, z, radius 0.005–2 m and depth 0–3 m')
  }
  return { x, z, radius, depth }
}

/**
 * Persistent contact sources by id. Teleports and rewinds restart a source
 * as a fresh entry. sample(x,z,out,seconds) must return the undisturbed
 * current in m/s, so the hull velocity can be expressed in the water frame.
 */
export function createContacts(sample) {
  const slots = Array.from({ length: contactLimit }, () => ({ id: null }))
  const trail = Array.from({ length: trailLimit }, () => ({ time: -Infinity }))
  const flow = {}, out = { x: 0, z: 0, depth: 0 }, before = { x: 0, z: 0, depth: 0 }
  let head = 0, last = -Infinity, jumps = 0, flux = 0, lifted = 0
  const body = new Float32Array(4 * contactLimit), move = new Float32Array(4 * contactLimit)
  // Previous tick (x, z, immersed depth, 0) for the solver's own transport.
  const past = new Float32Array(4 * contactLimit)
  function find(id) { return slots.find(s => s.id === id) }
  // An idle slot carries no position, velocity or depth into any pass.
  function idle(k) { body.fill(0, k, k + 4); move.fill(0, k, k + 4); past.fill(0, k, k + 4) }
  function headAt(x, z, i) {
    const k = 4 * i
    if (!move[k + 3]) return 0
    const dx = x - body[k], dz = z - body[k + 1], radius = Math.max(.001, body[k + 2])
    const length = Math.max(Math.hypot(dx, dz), 1e-4), r = Math.max(length, radius)
    const nx = dx / length, nz = dz / length, fx = -move[k], fz = -move[k + 1], s = radius / r
    const dot = fx * nx + fz * nz, lx = fx + .5 * s ** 3 * (fx - 3 * dot * nx), lz = fz + .5 * s ** 3 * (fz - 3 * dot * nz)
    const speed2 = fx * fx + fz * fz, ideal = speed2 - lx * lx - lz * lz
    const lee = smooth((dot / Math.max(.001, Math.sqrt(speed2)) - .1) / .6), base = -.3 * speed2 * s * s
    const immersion = clamp(body[k + 3] / (.45 * radius)) * move[k + 3], inner = Math.min(1, (dx * dx + dz * dz) / (radius * radius))
    return (ideal + (Math.min(ideal, base) - ideal) * lee) * .051 * immersion * inner * (1 - smooth((r - 3 * radius) / (2 * radius)))
  }
  function position(s, t, o) {
    const span = s.time - s.ptime
    const f = span > 1e-9 ? clamp((t - s.ptime) / span) : 1
    o.x = s.px + (s.x - s.px) * f
    o.z = s.pz + (s.z - s.pz) * f
    o.depth = s.pdepth + (s.depth - s.pdepth) * f
    const gain = smooth((t - s.born) / entry) * (1 - smooth((t - s.released) / exit))
    o.depth *= gain
    o.gain = gain
    return o
  }
  function restart(s, id, v, seconds) {
    Object.assign(s, { id, x: v.x, z: v.z, px: v.x, pz: v.z, radius: v.radius, depth: v.depth, pdepth: v.depth,
      time: seconds, ptime: seconds, born: seconds, released: Infinity, travel: 0, mark: null })
  }
  return {
    body, move, past,
    set(id, state, seconds) {
      if (!Number.isFinite(seconds)) throw new RangeError('Expected finite elapsed seconds')
      if (typeof id !== 'string' && !Number.isInteger(id)) throw new TypeError('Expected a string or integer contact id')
      let s = find(id)
      if (state === null) {
        if (s && s.released === Infinity) s.released = Math.max(seconds, s.time)
        return
      }
      const v = contactState(state)
      if (!s) {
        s = slots.find(x => x.id === null)
        if (!s) throw new RangeError('At most ' + contactLimit + ' contacts can be live')
        restart(s, id, v, seconds)
        return
      }
      const dt = seconds - s.time, distance = Math.hypot(v.x - s.x, v.z - s.z)
      if (dt < -1e-9 || distance > .75 || (dt > 1e-9 && distance / dt > 8) || (dt <= 1e-9 && distance > .05)) {
        jumps++
        restart(s, id, v, seconds)
        return
      }
      if (dt > 1e-9) {
        s.px = s.x; s.pz = s.z; s.pdepth = s.depth; s.ptime = s.time
      }
      s.x = v.x; s.z = v.z; s.depth = v.depth; s.radius = v.radius; s.time = seconds
      if (s.released !== Infinity) s.released = Infinity
    },
    // Evaluate the bodies at a tick time. Pure for a given set of samples.
    state(t, dt = 1 / contactRate) {
      let live = 0
      flux = 0
      for (let i = 0; i < contactLimit; i++) {
        const s = slots[i], k = 4 * i
        if (s.id === null || t < s.born - 1e-9) { idle(k); continue }
        position(s, t, out)
        position(s, t - dt, before)
        if (out.gain <= 0 && before.gain <= 0) { idle(k); continue }
        sample(out.x, out.z, flow, t)
        const vx = t - dt < s.born ? 0 : (out.x - before.x) / dt, vz = t - dt < s.born ? 0 : (out.z - before.z) / dt
        const rx = vx - flow.x, rz = vz - flow.z
        const rate = (out.depth - before.depth) / dt
        body[k] = out.x; body[k + 1] = out.z; body[k + 2] = s.radius; body[k + 3] = out.depth
        move[k] = rx; move[k + 1] = rz; move[k + 2] = rate; move[k + 3] = Math.max(out.gain, 1e-4)
        past[k] = before.x; past[k + 1] = before.z; past[k + 2] = before.depth; past[k + 3] = 0
        // Volume swept by the frontal section plus the vertical exchange.
        flux += 2 * s.radius * out.depth * Math.hypot(rx, rz) + Math.PI * s.radius * s.radius * Math.abs(rate)
        live++
      }
      return live
    },
    // Advance one fixed tick: free finished sources and record a trail in
    // the water frame, subdivided to half a radius for long steps.
    advance(t, dt = 1 / contactRate) {
      if (t < last - 1e-9) for (const p of trail) p.time = -Infinity
      last = t
      const live = this.state(t, dt)
      for (let i = 0; i < contactLimit; i++) {
        const s = slots[i], k = 4 * i
        // Free a lifted body a few ticks late: the solver evaluates the same
        // ticks after this pass and must still see the last removal step.
        if (s.id !== null && t >= s.released + exit + 4 * dt - 1e-9) { s.id = null; lifted++; idle(k); continue }
        if (!move[k + 3]) continue
        const rx = move[k], rz = move[k + 1], speed = Math.hypot(rx, rz)
        s.travel += speed * dt
        const spacing = .5 * s.radius
        let n = 0
        while (s.travel >= spacing && n < 8) {
          s.travel -= spacing
          const back = s.travel / Math.max(speed, 1e-6)
          const p = trail[head]
          head = (head + 1) % trailLimit
          sample(body[k], body[k + 1], flow, t)
          Object.assign(p, { x: body[k] - (move[k] + flow.x) * back, z: body[k + 1] - (move[k + 1] + flow.z) * back,
            ux: flow.x, uz: flow.z, vx: rx, vz: rz, radius: s.radius,
            strength: clamp(body[k + 3] / (.45 * s.radius)) * move[k + 3], time: t - back })
          n++
        }
      }
      return live
    },
    // Analytic CPU estimate of the GPU contact field. Marked approximate.
    perturb(x, z, seconds, v) {
      let ux = 0, uz = 0, air = 0
      for (let i = 0; i < contactLimit; i++) {
        const k = 4 * i
        if (!move[k + 3]) continue
        const dx = x - body[k], dz = z - body[k + 1], radius = body[k + 2], r = Math.max(Math.hypot(dx, dz), 1e-4)
        const nx = dx / r, nz = dz / r, fx = -move[k], fz = -move[k + 1]
        const s = radius / Math.max(r, radius), reach = .5 * s * s * s, dot = fx * nx + fz * nz
        const inside = 1 - smooth((r - .82 * radius) / (.2 * radius))
        const block = clamp(body[k + 3] / (.45 * radius)) * move[k + 3] * (1 - smooth((r - 3 * radius) / (2 * radius)))
        ux += ((fx - 3 * dot * nx) * reach * (1 - inside) + move[k] * inside) * block
        uz += ((fz - 3 * dot * nz) * reach * (1 - inside) + move[k + 1] * inside) * block
      }
      for (const p of trail) {
        const age = seconds - p.time
        if (!(age > 0 && age < trailLife)) continue
        const cx = p.x + p.ux * age, cz = p.z + p.uz * age, sigma = p.radius * (1.1 + .9 * age)
        const w = p.strength * Math.exp(-age * .62 - ((x - cx) ** 2 + (z - cz) ** 2) / (sigma * sigma)) * .32 / (1 + age)
        ux += p.vx * w; uz += p.vz * w
        air = Math.max(air, w * Math.hypot(p.vx, p.vz) * 3)
      }
      v.x += ux; v.z += uz
      v.foam = Math.max(v.foam ?? 0, clamp(air))
      return v
    },
    // Equilibrium head of the hull flow for floaters, metres (same terms as
    // the GPU pressure forcing). Transient waves are not included.
    height(x, z) {
      let h = 0
      for (let i = 0; i < contactLimit; i++) {
        h += headAt(x, z, i)
      }
      return clamp(h, -.03, .03)
    },
    clear() {
      for (const s of slots) s.id = null
      for (const p of trail) p.time = -Infinity
      body.fill(0); move.fill(0); past.fill(0)
      last = -Infinity; flux = 0
    },
    get live() { return slots.some(s => s.id !== null) },
    get stats() {
      return { sources: slots.filter(s => s.id !== null).length, limit: contactLimit, flux, jumps, lifted,
        trail: trail.filter(p => p.time > last - trailLife).length }
    },
    ids() { return slots.filter(s => s.id !== null).map(s => s.id) }
  }
}

// Fixed-tick GPU map of the momentum and air left behind by contacts. The
// map shares the current-map rectangle; it idles and frees nothing per frame.
export function createContactField(native, base, wet, field, cells, contacts) {
  const { minX, minZ, maxX, maxZ, width: mw, height: mh, range } = field
  const w = maxX - minX, h = maxZ - minZ
  const width = Math.max(8, Math.round(cells * w / Math.max(w, h)))
  const height = Math.max(8, Math.round(cells * h / Math.max(w, h)))
  const dt = 1 / contactRate
  const buffers = [0, 1].map(() => new RenderTarget(width, height, { type: HalfFloatType,
    minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false }))
  for (const b of buffers) b.texture.name = 'WateryJS contact momentum and air'
  const u = { ctPast: { value: buffers[0].texture }, ctField: { value: base }, ctWet: { value: wet } }
  for (const key of Object.keys(fieldInputs)) u[key] = { value: new Vector4() }
  u.ctArea.value.set(minX, minZ, w, h)
  u.ctMap.value.set(.5 / mw, .5 / mh, 0, 0)
  // Eddy viscosity mixes 9 % with the four neighbours per tick, velocity
  // decays with a time constant near 1.6 s.
  u.ctGrid.value.set(1 / width, 1 / height, .09, .62)
  const scene = new Scene()
  const material = native ? native.createContactPass(u) : new ShaderMaterial({
    uniforms: u, depthWrite: false, depthTest: false, vertexShader,
    fragmentShader: [
      'varying vec2 waCoord;',
      ...Object.keys(fieldInputs).map(k => 'uniform vec4 ' + k + ';'),
      ...Object.keys(fieldImages).map(k => 'uniform sampler2D ' + k + '; vec4 read_' + k + '(vec2 q,float m){return textureLod(' + k + ',q,m);}'),
      fieldBody, 'void main(){gl_FragColor=ctStep(waCoord);}'
    ].join('\n')
  })
  const quad = new Mesh(new PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  if (native) quad.onBeforeRender = material.userData.sync
  scene.add(quad)
  const hold = 4.5
  let last, index = 0, steps = 0, quiet = -Infinity, running = false
  return {
    texture: buffers[0].texture,
    get running() { return running },
    advance(renderer, camera, seconds, cfg) {
      const now = Math.floor(seconds * contactRate + 1e-6)
      const reset = last === undefined || now < last || now - last > 6
      const start = reset ? now : Math.max(last + 1, now - 2)
      u.ctFlow.value.set(...cfg.current, range * cfg.flow / 127, 0)
      let ran = false
      for (let tick = start; tick <= now; tick++) {
        const t = tick / contactRate
        const live = contacts.advance(t, dt)
        if (live) quiet = t
        // A few seconds after the last body the field has decayed to
        // below half-float precision; stop the pass and report idle.
        if (!live && t - quiet > hold) { if (running) { running = false; index = 0 } last = tick; continue }
        u.ctTouch.value.set(dt, 1, reset && tick === start || !running ? 0 : 1, 0)
        for (let i = 0; i < contactLimit; i++) {
          u['ctBody' + i].value.fromArray(contacts.body, 4 * i)
          u['ctMove' + i].value.fromArray(contacts.move, 4 * i)
        }
        u.ctPast.value = buffers[index].texture
        index = 1 - index
        renderer.setRenderTarget(buffers[index])
        renderer.render(scene, camera)
        running = true
        ran = true
        last = tick; steps++
      }
      if (!ran && reset) last = now
      this.texture = buffers[index].texture
      return running
    },
    clear() { last = undefined; quiet = -Infinity; running = false; index = 0 },
    get stats() { return { width, height, steps, running, bytes: 2 * width * height * 8 } },
    dispose() { for (const b of buffers) b.dispose(); material.dispose(); quad.geometry.dispose(); wet.dispose() }
  }
}

export function wetTexture(field) {
  const wet = field.depth ? new DataTexture(field.depth, field.width, field.height, RedFormat) :
    new DataTexture(new Uint8Array([255]), 1, 1, RedFormat)
  wet.minFilter = wet.magFilter = LinearFilter
  wet.needsUpdate = true
  return wet
}
