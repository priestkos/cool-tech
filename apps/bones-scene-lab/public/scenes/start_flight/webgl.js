



const words = 2048 // of four numbers in a row of a data texture, as engine/wgsl reads them
const translator = async url => {
  const load = async how => { const r = await fetch(url, how); return (await (r.headers.get('content-type') === 'application/wasm' ? WebAssembly.instantiateStreaming(r, {}) : WebAssembly.instantiate(await r.arrayBuffer(), {}))).instance.exports }

  let e = await load(); if (!e.motes_new) { e = await load({ cache: 'reload' }).catch(() => e); if (!e.motes_new) console.warn('[bones] wgsl.wasm is of an older build than this page: no particles are drawn. Upload all files of the build together') }
  const enc = new TextEncoder(), dec = new TextDecoder(); e.__wasm_call_ctors?.()
  const translate = (code, entry) => { const s = enc.encode(entry + '\n' + code), at = e.blood_alloc(s.length, 16) >>> 0; new Uint8Array(e.memory.buffer, at, s.length).set(s)
    const h = e.wgsl_run(at, s.length), n = Number(e.wgsl_len(h)), to = e.blood_alloc(n, 16) >>> 0; e.wgsl_take(h, to, n); const t = dec.decode(new Uint8Array(e.memory.buffer, to, n)); e.blood_free(at, s.length, 16); e.blood_free(to, n, 16)
    const [head, ...rest] = t.split('\n'); if (head !== 'ok') { const [, line, why] = /^no (\d+) ([^]*)$/.exec(t); throw Error(`${entry}, line ${line}: ${why}\n${code.split('\n')[line - 1]?.trim().slice(0, 200) ?? ''}`) }
    return { glsl: t.slice(t.indexOf('#version')), binds: rest.slice(0, rest.indexOf('')).map(l => l.split(' ')) } }
  if (e.motes_new) translate.aside = mover(e)
  return translate
}


export const mover = e => { const movers = new Map(); let room = 0, size = 0
  return (words, bytes) => { let h = movers.get(words[2]); if (h === undefined) movers.set(words[2], h = e.motes_new()); if (bytes > size) { if (size) e.blood_free(room, size, 16); room = e.blood_alloc(size = bytes, 16) >>> 0 }
    const n = words.length, at = e.blood_alloc(n * 4, 16) >>> 0; new Uint32Array(e.memory.buffer, at, n).set(words); const k = e.motes_do(h, at, n, room, bytes / 4) >>> 0; e.blood_free(at, n * 4, 16); return new Uint8Array(e.memory.buffer, room, k * 4) } }

const translating = translator(new URL('./wgsl.wasm' + new URL(import.meta.url).search, import.meta.url)); translating.catch(() => {})


const quiet = (gl, G) => {
  const real = n => gl[n].bind(gl)
  for (const n of ['useProgram', 'depthMask', 'frontFace', 'cullFace', 'depthFunc']) { const f = real(n); let was; gl[n] = x => { if (x !== was) f(was = x) } }
  for (const n of ['colorMask', 'blendEquationSeparate', 'blendFuncSeparate', 'polygonOffset', 'viewport', 'scissor', 'depthRange']) { const f = real(n); let p, q, r, s; gl[n] = (a, b, c, d) => { if (a !== p || b !== q || c !== r || d !== s) f(p = a, q = b, r = c, s = d) } }
  const seat = real('bindSampler'), seats = []; gl.bindSampler = (i, x) => { if (seats[i] !== x) seat(i, seats[i] = x) }
  const on = real('enable'), off = real('disable'), is = new Map(); gl.enable = k => { if (is.get(k) !== true) { is.set(k, true); on(k) } }; gl.disable = k => { if (is.get(k) !== false) { is.set(k, false); off(k) } }
  const buffer = real('bindBuffer'), range = real('bindBufferRange'), held = new Map(), parts = []
  gl.bindBuffer = (t, b) => { if (held.get(t) !== b) { held.set(t, b); buffer(t, b) } }

  const array = real('bindVertexArray'); let arrays; gl.bindVertexArray = v => { if (arrays !== v) { array(arrays = v); held.delete(G.ELEMENT_ARRAY_BUFFER) } }
  gl.bindBufferRange = (t, i, b, o, n) => { const p = parts[i] ??= {}; if (p.b === b && p.o === o && p.n === n) return; p.b = b; p.o = o; p.n = n; held.set(t, b); range(t, i, b, o, n) }

  const move = real('activeTexture'), tie = real('bindTexture'), places = []; let want = G.TEXTURE0, at = want; const go = () => { if (at !== want) move(at = want) }
  gl.activeTexture = u => { want = u }; gl.bindTexture = (k, t) => { const m = places[want - G.TEXTURE0] ??= new Map(); if (m.get(k) !== t) { m.set(k, t); go(); tie(k, t) } }
  for (const n of ['texParameteri', 'texStorage2D', 'texStorage3D', 'texSubImage2D', 'texSubImage3D', 'compressedTexSubImage2D', 'compressedTexSubImage3D', 'copyTexSubImage2D']) { const f = real(n); gl[n] = (...a) => { go(); f(...a) } }
}


export const SLOW = 5
export const pace = gl => { const G = WebGL2RenderingContext, p = gl.createProgram(), made = [[G.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }'], [G.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform highp sampler2D t; uniform int n; out vec4 o;
void main() { vec4 c = vec4(0); for (int i = 0; i < n; i++) { vec4 q = textureLod(t, gl_FragCoord.xy / 64.0 + c.xy * 0.37 + float(i) * 0.0137, 0.0); vec3 v = normalize(q.xyz + 0.1 - c.zxy * 0.3); float d = max(dot(v, normalize(vec3(1, 2, 3) + c.xyz)), 0.0);
  if (d > 0.3) c = c * 0.8 + vec4(v * pow(d, 1.0 + 30.0 * q.w), exp2(-d * 4.0)) * 0.2; else c = c.yzwx * 0.9 + 0.05 * sin(q); } o = c; }`]].map(([k, text]) => { const s = gl.createShader(k); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s })
  gl.linkProgram(p); gl.useProgram(p); const u = gl.getUniformLocation(p, 'n'), picture = (w, bytes) => { const t = gl.createTexture(); gl.bindTexture(G.TEXTURE_2D, t); gl.texStorage2D(G.TEXTURE_2D, 1, G.RGBA8, w, w); if (bytes) gl.texSubImage2D(G.TEXTURE_2D, 0, 0, 0, w, w, G.RGBA, G.UNSIGNED_BYTE, bytes); return t }
  const to = picture(256), from = picture(64, new Uint8Array(16384).map((_, i) => i * 73)), f = gl.createFramebuffer(); gl.bindFramebuffer(G.FRAMEBUFFER, f); gl.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, to, 0); gl.viewport(0, 0, 256, 256)
  gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_MIN_FILTER, G.LINEAR); gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_S, G.REPEAT); gl.texParameteri(G.TEXTURE_2D, G.TEXTURE_WRAP_T, G.REPEAT)
  const once = n => { gl.uniform1i(u, n); const t = performance.now(); gl.drawArrays(G.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, G.RGBA, G.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t }


  once(1); let way = Infinity, all = Infinity, best = Infinity; for (let i = 0; i < 4 && best >= SLOW; i++) { all = Math.min(all, once(64)); way = Math.min(way, once(1), once(1), once(1)); best = all - way }
  gl.bindFramebuffer(G.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(to); gl.deleteTexture(from); gl.useProgram(null); gl.deleteProgram(p); for (const s of made) gl.deleteShader(s); return best }
export async function open(canvas, plainly = false, timed = false) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
  if (!gl) throw Error('there is no WebGL2'); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('WebGL2 is there but cannot draw into pictures of fractions')
  const translate = await translating, G = WebGL2RenderingContext
  const software = plainly || pace(gl) >= SLOW; quiet(gl, G); const wide = !!gl.getExtension('OES_texture_float_linear'), aniso = gl.getExtension('EXT_texture_filter_anisotropic')

  const F = { r8unorm: [G.R8, G.RED, G.UNSIGNED_BYTE, 1, 's'], rg8unorm: [G.RG8, G.RG, G.UNSIGNED_BYTE, 2, 's'], rgba8unorm: [G.RGBA8, G.RGBA, G.UNSIGNED_BYTE, 4, 's'], 'rgba8unorm-srgb': [G.SRGB8_ALPHA8, G.RGBA, G.UNSIGNED_BYTE, 4, 's'], bgra8unorm: [G.RGBA8, G.RGBA, G.UNSIGNED_BYTE, 4, 's'], 'bgra8unorm-srgb': [G.SRGB8_ALPHA8, G.RGBA, G.UNSIGNED_BYTE, 4, 's'], rgba8snorm: [G.RGBA8_SNORM, G.RGBA, G.BYTE, 4, 's'],
    r16float: [G.R16F, G.RED, G.HALF_FLOAT, 2, 's'], rg16float: [G.RG16F, G.RG, G.HALF_FLOAT, 4, 's'], rgba16float: [G.RGBA16F, G.RGBA, G.HALF_FLOAT, 8, 's'], r32float: [G.R32F, G.RED, G.FLOAT, 4, wide ? 's' : 't'], rg32float: [G.RG32F, G.RG, G.FLOAT, 8, wide ? 's' : 't'], rgba32float: [G.RGBA32F, G.RGBA, G.FLOAT, 16, wide ? 's' : 't'],
    r32uint: [G.R32UI, G.RED_INTEGER, G.UNSIGNED_INT, 4, 't'], rg32uint: [G.RG32UI, G.RG_INTEGER, G.UNSIGNED_INT, 8, 't'], rgba32uint: [G.RGBA32UI, G.RGBA_INTEGER, G.UNSIGNED_INT, 16, 't'], r8uint: [G.R8UI, G.RED_INTEGER, G.UNSIGNED_BYTE, 1, 't'], rgba8uint: [G.RGBA8UI, G.RGBA_INTEGER, G.UNSIGNED_BYTE, 4, 't'], r16uint: [G.R16UI, G.RED_INTEGER, G.UNSIGNED_SHORT, 2, 't'], rg16uint: [G.RG16UI, G.RG_INTEGER, G.UNSIGNED_SHORT, 4, 't'], r32sint: [G.R32I, G.RED_INTEGER, G.INT, 4, 't'],
    rg11b10ufloat: [G.R11F_G11F_B10F, G.RGB, G.UNSIGNED_INT_10F_11F_11F_REV, 4, 's'], rgb10a2unorm: [G.RGB10_A2, G.RGBA, G.UNSIGNED_INT_2_10_10_10_REV, 4, 's'],
    depth32float: [G.DEPTH_COMPONENT32F, G.DEPTH_COMPONENT, G.FLOAT, 4, 'd'], depth24plus: [G.DEPTH_COMPONENT24, G.DEPTH_COMPONENT, G.UNSIGNED_INT, 4, 'd'], depth16unorm: [G.DEPTH_COMPONENT16, G.DEPTH_COMPONENT, G.UNSIGNED_SHORT, 2, 'd'] }

  const kinds = [], blocks = (kind, names, list) => { const has = names.map(n => gl.getExtension(n)); if (has.every(Boolean)) { kinds.push(kind); for (const [n, code, size, side = 4] of list) F[n] = [has.map(x => x[code]).find(Boolean), 0, 0, size, 's', side] } }
  blocks('bc', ['EXT_texture_compression_bptc', 'EXT_texture_compression_rgtc', 'WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb'], [['bc7-rgba-unorm', 'COMPRESSED_RGBA_BPTC_UNORM_EXT', 16], ['bc7-rgba-unorm-srgb', 'COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT', 16], ['bc6h-rgb-ufloat', 'COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT', 16],
    ['bc4-r-unorm', 'COMPRESSED_RED_RGTC1_EXT', 8], ['bc5-rg-unorm', 'COMPRESSED_RED_GREEN_RGTC2_EXT', 16], ['bc1-rgba-unorm', 'COMPRESSED_RGBA_S3TC_DXT1_EXT', 8], ['bc1-rgba-unorm-srgb', 'COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT', 8], ['bc3-rgba-unorm', 'COMPRESSED_RGBA_S3TC_DXT5_EXT', 16], ['bc3-rgba-unorm-srgb', 'COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT', 16]])
  blocks('astc', ['WEBGL_compressed_texture_astc'], [4, 6, 8].flatMap(k => [[`astc-${k}x${k}-unorm`, `COMPRESSED_RGBA_ASTC_${k}x${k}_KHR`, 16, k], [`astc-${k}x${k}-unorm-srgb`, `COMPRESSED_SRGB8_ALPHA8_ASTC_${k}x${k}_KHR`, 16, k]]))
  blocks('etc2', ['WEBGL_compressed_texture_etc'], [['etc2-rgb8unorm', 'COMPRESSED_RGB8_ETC2', 8], ['etc2-rgb8unorm-srgb', 'COMPRESSED_SRGB8_ETC2', 8], ['etc2-rgba8unorm', 'COMPRESSED_RGBA8_ETC2_EAC', 16], ['etc2-rgba8unorm-srgb', 'COMPRESSED_SRGB8_ALPHA8_ETC2_EAC', 16], ['eac-r11unorm', 'COMPRESSED_R11_EAC', 8], ['eac-rg11unorm', 'COMPRESSED_RG11_EAC', 16]])
  const V = { float32: [1, G.FLOAT], float32x2: [2, G.FLOAT], float32x3: [3, G.FLOAT], float32x4: [4, G.FLOAT], uint32: [1, G.UNSIGNED_INT], uint32x2: [2, G.UNSIGNED_INT], uint32x3: [3, G.UNSIGNED_INT], uint32x4: [4, G.UNSIGNED_INT], sint32: [1, G.INT], unorm8x4: [4, G.UNSIGNED_BYTE, true], snorm8x4: [4, G.BYTE, true], uint8x4: [4, G.UNSIGNED_BYTE], uint16x2: [2, G.UNSIGNED_SHORT], uint16x4: [4, G.UNSIGNED_SHORT], unorm16x2: [2, G.UNSIGNED_SHORT, true], unorm16x4: [4, G.UNSIGNED_SHORT, true], snorm16x2: [2, G.SHORT, true], snorm16x4: [4, G.SHORT, true], float16x2: [2, G.HALF_FLOAT], float16x4: [4, G.HALF_FLOAT] }
  const CMP = { never: G.NEVER, less: G.LESS, equal: G.EQUAL, 'less-equal': G.LEQUAL, greater: G.GREATER, 'not-equal': G.NOTEQUAL, 'greater-equal': G.GEQUAL, always: G.ALWAYS }, WRAP = { 'clamp-to-edge': G.CLAMP_TO_EDGE, repeat: G.REPEAT, 'mirror-repeat': G.MIRRORED_REPEAT }
  const FACTOR = { zero: G.ZERO, one: G.ONE, src: G.SRC_COLOR, 'one-minus-src': G.ONE_MINUS_SRC_COLOR, 'src-alpha': G.SRC_ALPHA, 'one-minus-src-alpha': G.ONE_MINUS_SRC_ALPHA, dst: G.DST_COLOR, 'dst-alpha': G.DST_ALPHA }, EQ = { add: G.FUNC_ADD, min: G.MIN, max: G.MAX }
  const TOPO = { 'triangle-list': G.TRIANGLES, 'triangle-strip': G.TRIANGLE_STRIP, 'line-list': G.LINES, 'line-strip': G.LINE_STRIP, 'point-list': G.POINTS }
  const KIND = Object.fromEntries([['SAMPLER_2D', 'TEXTURE_2D'], ['SAMPLER_2D_SHADOW', 'TEXTURE_2D'], ['UNSIGNED_INT_SAMPLER_2D', 'TEXTURE_2D'], ['INT_SAMPLER_2D', 'TEXTURE_2D'], ['SAMPLER_2D_ARRAY', 'TEXTURE_2D_ARRAY'], ['SAMPLER_2D_ARRAY_SHADOW', 'TEXTURE_2D_ARRAY'], ['UNSIGNED_INT_SAMPLER_2D_ARRAY', 'TEXTURE_2D_ARRAY'], ['SAMPLER_CUBE', 'TEXTURE_CUBE_MAP'], ['SAMPLER_CUBE_SHADOW', 'TEXTURE_CUBE_MAP'], ['SAMPLER_3D', 'TEXTURE_3D'], ['UNSIGNED_INT_SAMPLER_3D', 'TEXTURE_3D']].map(([a, b]) => [G[a], G[b]]))
  const heard = [], fail = m => { for (const f of heard) f({ error: { message: m } }) }
  let lost; const gone = new Promise(r => { lost = r }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost({ message: 'WebGL lost its context' }) })
  gl.pixelStorei(G.UNPACK_ALIGNMENT, 1); gl.pixelStorei(G.PACK_ALIGNMENT, 1); gl.disable(G.DITHER)
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao)

  const own = b => typeof SharedArrayBuffer !== 'undefined' && b.buffer instanceof SharedArrayBuffer ? b.slice() : b




  const clock = timed && !software ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null; let ticking = null
  const loose = e => { if (!--e.held && e.q) { gl.deleteQuery(e.q); e.q = null } }
  const tick = w => { if (!clock || !w || ticking) return; ticking = { w, q: gl.createQuery(), at: performance.now(), held: 1, ns: -1 }; gl.beginQuery(clock.TIME_ELAPSED_EXT, ticking.q) }
  const tock = () => { const e = ticking; if (!e) return; ticking = null; gl.endQuery(clock.TIME_ELAPSED_EXT); const now = e.w.querySet.now, i = e.w.beginningOfPassWriteIndex; if (now[i]) loose(now[i]); now[i] = e }
  const clocks = async b => { const c = b.clocks; if (!c) return; b.clocks = null; const l = c.all.sort((p, q) => p.at - q.at), waits = () => l.some(e => e.q && e.ns < 0 && !gl.getQueryParameter(e.q, G.QUERY_RESULT_AVAILABLE))
    for (let n = 0; n < 500 && !gl.isContextLost() && waits(); n++) await new Promise(r => setTimeout(r, 2))
    const torn = gl.isContextLost() || gl.getParameter(clock.GPU_DISJOINT_EXT), t = new BigUint64Array(b.m.buffer, c.at, c.n); let end = 0
    for (const e of l) { if (e.ns < 0 && e.q && !torn && gl.getQueryParameter(e.q, G.QUERY_RESULT_AVAILABLE)) e.ns = gl.getQueryParameter(e.q, G.QUERY_RESULT)
      const i = e.w.beginningOfPassWriteIndex - c.first, a = Math.max(Math.round(e.at * 1e6), end + 1); if (e.ns >= 0 && i >= 0 && e.w.endOfPassWriteIndex - c.first < c.n) { t[i] = BigInt(a); t[e.w.endOfPassWriteIndex - c.first] = BigInt(end = a + e.ns) } loose(e) } }

  const buffer = ({ size, usage }) => { const b = { size, usage, m: new Uint8Array(size + 255 & ~255), ways: {}, destroy() { for (const k of b.waits) gl.deleteBuffer(k.p); b.waits = []; for (const w of Object.values(b.ways)) w.t ? gl.deleteTexture(w.t) : gl.deleteBuffer(w.b); b.ways = {}; for (const s of b.seats) { gl.deleteVertexArray(s.v); s.v = null; for (const o of [s.ib, ...s.b]) o.seats.delete(s) } }, seats: new Set(), waits: [], mapAsync: () => clocks(b), getMappedRange: () => near(b).m.slice(0, size).buffer, unmap() {} }

    if ((usage & 0x180) === 0x180) lack('how much is drawn is worked out by a compute shader, and WebGL2 has none'); return b }



  let reader; const look = b => { gl.bindFramebuffer(G.FRAMEBUFFER, reader ??= gl.createFramebuffer()); gl.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0, G.TEXTURE_2D, b.ways.data.t, 0); gl.readBuffer(G.COLOR_ATTACHMENT0) }
  const take = (w, to) => gl.readPixels((w[0] >> 4) % words, (w[0] >> 4) / words | 0, w[1] / 16, 1, G.RGBA_INTEGER, G.UNSIGNED_INT, to)
  const ahead = (a, x, b, y, n) => { const w = a.far, ways = Object.entries(b.ways); if (!w || a === b || x < w[0] || x + n > w[0] + w[1] || ways.some(([k, v]) => v.t || +k === G.ELEMENT_ARRAY_BUFFER)) return false
    let k = b.waits.find(k => k.y === y && k.n === n && k.size === w[1]); if (!k) { over(b, y, y + n); b.waits.push(k = { p: gl.createBuffer(), size: w[1], y, n }) } gl.bindBuffer(G.PIXEL_PACK_BUFFER, k.p); if (!k.made) { k.made = true; gl.bufferData(G.PIXEL_PACK_BUFFER, w[1], G.DYNAMIC_COPY) }
    k.x = x - w[0]; look(a); take(w, 0); gl.bindBuffer(G.PIXEL_PACK_BUFFER, null)
    gl.bindBuffer(G.COPY_READ_BUFFER, k.p); for (const [, v] of ways) { gl.bindBuffer(G.COPY_WRITE_BUFFER, v.b); gl.copyBufferSubData(G.COPY_READ_BUFFER, G.COPY_WRITE_BUFFER, k.x, y, n) } gl.bindBuffer(G.COPY_READ_BUFFER, null); gl.bindBuffer(G.COPY_WRITE_BUFFER, null); b.owed = a.owed; return true }
  const near = b => { for (const k of b.waits.splice(0)) { const got = new Uint8Array(k.n); gl.bindBuffer(G.PIXEL_PACK_BUFFER, k.p); gl.getBufferSubData(G.PIXEL_PACK_BUFFER, k.x, got); gl.bindBuffer(G.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(k.p); b.m.set(got, k.y) }
    const w = b.far; if (w) { b.far = null; const p = new Uint32Array(w[1] / 4); look(b); take(w, p); b.m.set(new Uint8Array(p.buffer), w[0]) } return b }

  const over = (b, lo, hi) => { if (b.waits.some(k => k.y < hi && lo < k.y + k.n && (k.y < lo || k.y + k.n > hi))) near(b); b.waits = b.waits.filter(k => k.y >= hi || k.y + k.n <= lo || gl.deleteBuffer(k.p)) }
  const touch = (b, from, to) => { for (const w of Object.values(b.ways)) { w.lo = Math.min(w.lo, from); w.hi = Math.max(w.hi, to) } }

  const up = (b, target) => { if (b.far) near(b); let w = b.ways[target]; if (!w) { near(b); w = b.ways[target] = { b: gl.createBuffer(), lo: 0, hi: b.m.length }; gl.bindBuffer(target, w.b); gl.bufferData(target, b.m.length, G.DYNAMIC_DRAW) }
    if (w.hi > w.lo) { gl.bindBuffer(target, w.b); let at = w.lo; for (const k of [...b.waits.sort((p, q) => p.y - q.y), { y: w.hi, n: 0 }]) { const to = Math.min(k.y, w.hi); if (to > at) gl.bufferSubData(target, at, b.m, at, to - at); at = Math.max(at, k.y + k.n) } w.lo = b.m.length; w.hi = 0 } return w.b }
  const data = b => { const row = words * 16; let w = b.ways.data; if (!w) { const h = Math.ceil(b.m.length / row); if (h > gl.getParameter(G.MAX_TEXTURE_SIZE)) throw Error('a storage buffer is too large for WebGL2'); b.m = grown(b.m, h * row); w = b.ways.data = { t: gl.createTexture(), lo: 0, hi: b.m.length }; gl.bindTexture(G.TEXTURE_2D, w.t); gl.texStorage2D(G.TEXTURE_2D, 1, G.RGBA32UI, words, h) } else gl.bindTexture(G.TEXTURE_2D, w.t)
    if (w.hi > w.lo) { const y = w.lo / row | 0, n = Math.ceil(w.hi / row) - y, x = n > 1 ? 0 : w.lo % row >> 4, wide = n > 1 ? words : Math.ceil((w.hi - y * row) / 16) - x; gl.texSubImage2D(G.TEXTURE_2D, 0, x, y, wide, n, G.RGBA_INTEGER, G.UNSIGNED_INT, new Uint32Array(b.m.buffer, y * row + x * 16, n * wide * 4)); w.lo = b.m.length; w.hi = 0 } }
  const grown = (m, n) => { if (m.length >= n) return m; const o = new Uint8Array(n); o.set(m); return o }

  let ids = 0; const frames = new Map(), whole = new Set(); let asked = 0, due = 32

  const MANY = !software && [G.RGBA16F, G.RGBA8, G.DEPTH_COMPONENT32F].every(f => (gl.getInternalformatParameter(G.RENDERBUFFER, f, G.SAMPLES)?.[0] ?? 0) >= 4) ? 4 : 0
  const texture = d => { const [w, h = 1, n = 1] = d.size, f = F[d.format]; if (!f) throw Error(`WebGL2 has no textures of ${d.format}`)
    const t = { id: ++ids, w, h, n, f, format: d.format, mips: d.mipLevelCount || 1, solid: d.dimension === '3d', cube: false, list: n > 1, many: d.sampleCount > 1 ? MANY : 0, sampleCount: d.sampleCount || 1, v: 0, twins: {}, t: null, createView: (v = {}) => { if (v.dimension === 'cube' && !t.t) t.cube = true; if (v.dimension === '2d-array' && !t.t) t.list = true; return { id: ++ids, t, dimension: v.dimension, mip: v.baseMipLevel || 0, mips: v.mipLevelCount || t.mips - (v.baseMipLevel || 0), layer: v.baseArrayLayer || 0 } }, destroy() { if (t.t) gl.deleteTexture(t.t); t.t = null; t.kept = null; if (t.rb) gl.deleteRenderbuffer(t.rb); t.rb = null; for (const x of Object.values(t.twins)) x.destroy(); t.twins = {}; for (const [k, x] of frames) if (x.of.includes(t.id)) { gl.deleteFramebuffer(x.f); x.f = null; frames.delete(k) } } }; return t }

  const bind = t => { t.kind ??= t.solid ? G.TEXTURE_3D : t.cube ? G.TEXTURE_CUBE_MAP : t.list ? G.TEXTURE_2D_ARRAY : G.TEXTURE_2D; const flat = t.kind === G.TEXTURE_2D
    if (t.t) gl.bindTexture(t.kind, t.t); else { t.t = gl.createTexture(); gl.bindTexture(t.kind, t.t); if (flat || t.cube) gl.texStorage2D(t.kind, t.mips, t.f[0], t.w, t.h); else gl.texStorage3D(t.kind, t.mips, t.f[0], t.w, t.h, t.n); t.lo = 0; t.hi = t.mips - 1 } return t.kind }
  const measured = (at, { t, mip }) => { const w = Math.max(1, t.w >> mip), h = Math.max(1, t.h >> mip), n = t.solid ? Math.max(1, t.n >> mip) : t.n, all = (n * 65536 + h) * 65536 + w; if (at && at.was !== all) { at.was = all; gl.uniform3ui(at, w, h, n) } }
  const range = (t, lo, hi) => { if (t.lo !== lo) gl.texParameteri(t.kind, G.TEXTURE_BASE_LEVEL, t.lo = lo); if (t.hi !== hi) gl.texParameteri(t.kind, G.TEXTURE_MAX_LEVEL, t.hi = hi) }
  const turned = b => { const o = b.slice(); for (let i = 0; i + 3 < o.length; i += 4) { const r = o[i]; o[i] = o[i + 2]; o[i + 2] = r } return o }

  const lay = (t, mip, layer, b) => { t.v++; (t.kept ??= new Map()).set(mip + ' ' + layer, b); gl.activeTexture(G.TEXTURE0); const kind = bind(t), w = Math.max(t.w >> mip, 1), h = Math.max(t.h >> mip, 1); gl.bindBuffer(G.PIXEL_UNPACK_BUFFER, null)
    if (kind === G.TEXTURE_2D_ARRAY) gl.compressedTexSubImage3D(kind, mip, 0, 0, layer, w, h, 1, t.f[0], b); else gl.compressedTexSubImage2D(kind === G.TEXTURE_CUBE_MAP ? G.TEXTURE_CUBE_MAP_POSITIVE_X + layer : kind, mip, 0, 0, w, h, t.f[0], b) }
  const writeTexture = ({ texture: t, mipLevel = 0, origin: [x, y, z] = [0, 0, 0] }, bytes, { bytesPerRow, rowsPerImage }, [w, h, n = 1]) => { if (t.f[5]) { const one = bytesPerRow * rowsPerImage; for (let k = 0; k < n; k++) lay(t, mipLevel, z + k, bytes.slice(k * one, (k + 1) * one)); return } t.v++; const [, format, type, size] = t.f; let b = own(bytes); if (t.format.startsWith('bgra')) b = turned(b); gl.activeTexture(G.TEXTURE0); const kind = bind(t); gl.bindBuffer(G.PIXEL_UNPACK_BUFFER, null); gl.pixelStorei(G.UNPACK_ROW_LENGTH, bytesPerRow / size)
    const A = { [G.UNSIGNED_BYTE]: Uint8Array, [G.BYTE]: Int8Array, [G.UNSIGNED_SHORT]: Uint16Array, [G.HALF_FLOAT]: Uint16Array, [G.FLOAT]: Float32Array, [G.INT]: Int32Array }[type] ?? Uint32Array; if (b.byteOffset % A.BYTES_PER_ELEMENT) b = b.slice()
    for (let k = 0; k < n; k++) { const at = k * bytesPerRow * rowsPerImage, p = new A(b.buffer, b.byteOffset + at, Math.min(b.length - at, bytesPerRow * h) / A.BYTES_PER_ELEMENT | 0); if (kind === G.TEXTURE_2D) gl.texSubImage2D(kind, mipLevel, x, y, w, h, format, type, p); else if (kind === G.TEXTURE_CUBE_MAP) gl.texSubImage2D(G.TEXTURE_CUBE_MAP_POSITIVE_X + z + k, mipLevel, x, y, w, h, format, type, p); else gl.texSubImage3D(kind, mipLevel, x, y, z + k, w, h, 1, format, type, p) }
    gl.pixelStorei(G.UNPACK_ROW_LENGTH, 0) }


  const copyExternalImageToTexture = ({ source }, { texture: t }, [w, h]) => { if (!(source instanceof ImageBitmap)) throw TypeError('only a bitmap'); t.v++; gl.activeTexture(G.TEXTURE0); const kind = bind(t); gl.bindBuffer(G.PIXEL_UNPACK_BUFFER, null); gl.texSubImage2D(kind, 0, 0, 0, w, h, G.RGBA, G.UNSIGNED_BYTE, source) }

  const attach = (place, v) => { const t = v.t; if (t.many) { if (!t.rb) { gl.bindRenderbuffer(G.RENDERBUFFER, t.rb = gl.createRenderbuffer()); gl.renderbufferStorageMultisample(G.RENDERBUFFER, t.many, t.f[0], t.w, t.h) } gl.framebufferRenderbuffer(G.FRAMEBUFFER, place, G.RENDERBUFFER, t.rb); return } gl.activeTexture(G.TEXTURE0); const kind = bind(t); if (kind === G.TEXTURE_2D) gl.framebufferTexture2D(G.FRAMEBUFFER, place, kind, t.t, v.mip); else if (kind === G.TEXTURE_CUBE_MAP) gl.framebufferTexture2D(G.FRAMEBUFFER, place, G.TEXTURE_CUBE_MAP_POSITIVE_X + v.layer, t.t, v.mip); else gl.framebufferTextureLayer(G.FRAMEBUFFER, place, t.t, v.mip, v.layer) }

  const frame = (colors, depth) => { const one = colors.length < 2 && (colors[0] ?? depth), other = colors[0] && depth, known = one && one.frames?.get(other); if (known?.f) { gl.bindFramebuffer(G.FRAMEBUFFER, known.f); return known.f }
    const all = [...colors, depth], key = all.map(v => v ? `${v.t.id}.${v.mip}.${v.layer}` : '-').join(); let x = frames.get(key)
    if (!x) { x = { f: gl.createFramebuffer(), of: all.filter(Boolean).map(v => v.t.id) }; frames.set(key, x); gl.bindFramebuffer(G.FRAMEBUFFER, x.f); colors.forEach((v, i) => attach(G.COLOR_ATTACHMENT0 + i, v)); if (depth) attach(G.DEPTH_ATTACHMENT, depth); gl.drawBuffers(colors.length ? colors.map((_, i) => G.COLOR_ATTACHMENT0 + i) : [G.NONE])

      x.what = all.filter(Boolean).map(v => v.t.format + (v.t.many ? ' in samples' : '')).join(', '); if (!whole.has(x.what)) { whole.add(x.what); due = Math.min(due, asked) } }
    if (one) (one.frames ??= new Map()).set(other, x); gl.bindFramebuffer(G.FRAMEBUFFER, x.f); return x.f }

  const blit = (from, to, [x0, y0, x1, y1], [u0, v0, u1, v1], depth) => { gl.bindFramebuffer(G.READ_FRAMEBUFFER, from); gl.bindFramebuffer(G.DRAW_FRAMEBUFFER, to); if (!to) gl.drawBuffers([G.BACK]); gl.disable(G.SCISSOR_TEST); gl.blitFramebuffer(x0, y0, x1, y1, u0, v0, u1, v1, depth ? G.DEPTH_BUFFER_BIT : G.COLOR_BUFFER_BIT, G.NEAREST) }
  const only = v => v.t.f[4] === 'd' ? frame([], v) : frame([v], null)

  const fit = (v, kind, back) => { const t = v.t; if (!t.many && ((t.t ? t.kind : bind(t)) === kind || (kind === G.TEXTURE_CUBE_MAP && t.cube)) && !(v.layer && kind === G.TEXTURE_2D)) return v
    const key = [v.mip, v.mips, v.layer, kind].join(); let x = t.twins[key]; if (!x) { x = t.twins[key] = texture({ size: [Math.max(1, t.w >> v.mip), Math.max(1, t.h >> v.mip), 1], format: t.format, mipLevelCount: v.mips }); x.kind = kind; x.v = -1 }
    if (kind !== G.TEXTURE_2D && kind !== G.TEXTURE_2D_ARRAY || kind === G.TEXTURE_2D_ARRAY && t.n > 1) throw { owed: `a texture of ${t.w} x ${t.h} x ${t.n} ${t.format} is read as another kind, which is not translated` }
    if (x.v !== t.v) { x.v = t.v; for (let m = 0; m < v.mips; m++) { const w = Math.max(1, x.w >> m), h = Math.max(1, x.h >> m), from = only({ t, mip: v.mip + m, layer: v.layer }), to = only({ t: x, mip: m, layer: 0 }); blit(from, to, [0, 0, w, h], [0, 0, w, h], t.f[4] === 'd') } back() }
    return { t: x, mip: 0, mips: v.mips, layer: 0 } }


  const sampler = d => { const s = gl.createSampler(), smooth = d.magFilter === 'linear', p = (k, v) => gl.samplerParameteri(s, k, v); p(G.TEXTURE_WRAP_S, WRAP[d.addressModeU]); p(G.TEXTURE_WRAP_T, WRAP[d.addressModeV]); p(G.TEXTURE_WRAP_R, WRAP[d.addressModeW]); p(G.TEXTURE_MAG_FILTER, smooth ? G.LINEAR : G.NEAREST)
    p(G.TEXTURE_MIN_FILTER, d.minFilter === 'linear' ? d.mipmapFilter === 'linear' && !software ? G.LINEAR_MIPMAP_LINEAR : G.LINEAR_MIPMAP_NEAREST : d.mipmapFilter === 'linear' ? G.NEAREST_MIPMAP_LINEAR : G.NEAREST_MIPMAP_NEAREST); gl.samplerParameterf(s, G.TEXTURE_MIN_LOD, d.lodMinClamp ?? 0); gl.samplerParameterf(s, G.TEXTURE_MAX_LOD, d.lodMaxClamp ?? 32)
    if (d.compare) { p(G.TEXTURE_COMPARE_MODE, G.COMPARE_REF_TO_TEXTURE); p(G.TEXTURE_COMPARE_FUNC, CMP[d.compare]) } if (aniso && !software && !d.compare && d.maxAnisotropy > 1) gl.samplerParameterf(s, aniso.TEXTURE_MAX_ANISOTROPY_EXT, d.maxAnisotropy); return { s, compare: d.compare } }
  const texel = sampler({ addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge', addressModeW: 'clamp-to-edge', magFilter: 'nearest', minFilter: 'nearest', mipmapFilter: 'nearest' })


  const compile = (kind, glsl, name) => { const s = gl.createShader(kind); gl.shaderSource(s, glsl); gl.compileShader(s); return s }
  const WHOLE = '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }'


  const multi = gl.getExtension('WEBGL_multi_draw'), RUN = 64, run = { n: 0, counts: new Int32Array(RUN), from: new Int32Array(RUN), many: new Int32Array(RUN), first: new Uint32Array(RUN) }
  const insNl = (s, ins) => { const i = s.indexOf('\n'); return i < 0 ? s : s.slice(0, i) + ins + s.slice(i + 1) }; const numbered = s => multi && s.includes('uint u_first;') ? insNl(s, '\n#extension GL_ANGLE_multi_draw : require\n').replace('uint u_first;', `uint u_first[${RUN}];`).replaceAll('+ u_first)', '+ u_first[gl_DrawID])') : s

  const link = (vs, fs, name) => { const p = gl.createProgram(), a = compile(G.VERTEX_SHADER, numbered(vs.glsl)), b = compile(G.FRAGMENT_SHADER, fs.glsl); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b, vs, fs, name } }


  const TEXTURES = /uniform \w+ (\w*sampler\w+) (\w+);/g, meet = q => { const { p, a, b, vs, fs, name, again } = q.made ?? {}; if (!p || again || !gl.getProgramParameter(p, G.LINK_STATUS)) return false
    const all = [...(vs.glsl + fs.glsl).matchAll(TEXTURES)], seen = new Set(all.map(m => m[2]).filter(n => gl.getUniformLocation(p, n))), hidden = new Set(all.filter(m => !seen.has(m[2])).map(m => m[1])); if (hidden.size < 2) return false
    const shared = x => { let has = x.glsl; return { ...x, glsl: x.glsl.replace(TEXTURES, (own, kind, n) => { const m = !seen.has(n) && all.find(m => m[1] === kind && seen.has(m[2])); if (!m) return own; const more = has.includes(m[0]) ? '' : m[0]; has += more; return `${more}\n#define ${n} ${m[2]}\n` }) } }
    gl.deleteProgram(p); gl.deleteShader(a); gl.deleteShader(b); q.made = { ...link(shared(vs), shared(fs), name), again: true }; return true }

  const piled = w => PILE && w.binds.some(l => l[0] === 'layers') ? { ...w, glsl: insNl(w.glsl, '\n#define LAYERS\n') } : w, PILE = Math.min(gl.getParameter(G.MAX_DRAW_BUFFERS), gl.getParameter(G.MAX_COLOR_ATTACHMENTS)) >= 8


  const card = gl.getExtension('WEBGL_debug_renderer_info'), HLSL = /Direct3D/.test(card && gl.getParameter(card.UNMASKED_RENDERER_WEBGL)) || /[?&]BONES_HLSL=1/.test(globalThis.location?.search), same = new Map()
  const uncounted = w => HLSL ? { ...w, glsl: w.glsl.replace(/\bfor \((u?int) (\w+) = ([^;]+);/g, 'for ($1 $2 = ($3) + $1(u_0);').replace('\nprecision', '\nuniform highp int u_0;\nprecision') } : w

  const ROOM = PILE ? (() => { const f = gl.createFramebuffer(), all = Array.from({ length: 8 }, (_, i) => G.COLOR_ATTACHMENT0 + i), on = (i, t) => gl.framebufferTexture2D(G.FRAMEBUFFER, all[i], G.TEXTURE_2D, t, 0); const made = []; let n = 8; gl.bindFramebuffer(G.FRAMEBUFFER, f)
    for (let i = 0; i < 8; i++) { const t = gl.createTexture(); made.push(t); gl.bindTexture(G.TEXTURE_2D, t); gl.texStorage2D(G.TEXTURE_2D, 1, G.RGBA16F, 1, 1); on(i, t) } gl.drawBuffers(all)
    while (n > 1 && gl.checkFramebufferStatus(G.FRAMEBUFFER) !== G.FRAMEBUFFER_COMPLETE) { for (let i = n >> 1; i < n; i++) on(i, null); n >>= 1; gl.drawBuffers(all.slice(0, n)) }
    gl.bindFramebuffer(G.FRAMEBUFFER, null); gl.bindTexture(G.TEXTURE_2D, null); gl.deleteFramebuffer(f); for (const t of made) gl.deleteTexture(t); return n * 8 })() : 64
  let warmed = Promise.resolve(), zeros; const warm = q => { const go = program(q), many = go?.paints.length * go?.layers; if (!(many > 1)) return
    const f = gl.createFramebuffer(), all = []; gl.bindFramebuffer(G.FRAMEBUFFER, f); gl.activeTexture(G.TEXTURE0)
    for (let i = 0; i < many; i++) { const t = gl.createTexture(), k = go.kinds[i % go.paints.length]; all.push(t); gl.bindTexture(G.TEXTURE_2D, t); gl.texStorage2D(G.TEXTURE_2D, 1, k === 'u' ? G.RGBA8UI : k === 'i' ? G.RGBA8I : G.RGBA8, 1, 1); gl.framebufferTexture2D(G.FRAMEBUFFER, G.COLOR_ATTACHMENT0 + i, G.TEXTURE_2D, t, 0) }
    gl.drawBuffers(all.map((_, i) => G.COLOR_ATTACHMENT0 + i)); go.units.forEach((u, i) => { gl.activeTexture(G.TEXTURE1 + i); gl.bindTexture(u.data ? G.TEXTURE_2D : u.kind, null) })
    if (!zeros) { zeros = gl.createBuffer(); gl.bindBuffer(G.UNIFORM_BUFFER, zeros); gl.bufferData(G.UNIFORM_BUFFER, 65536, G.STATIC_DRAW) } go.blocks.forEach((b, i) => gl.bindBufferRange(G.UNIFORM_BUFFER, i, zeros, 0, b[2]))
    gl.useProgram(go.p); gl.viewport(0, 0, 1, 1); for (const k of [G.SCISSOR_TEST, G.BLEND, G.DEPTH_TEST, G.CULL_FACE]) gl.disable(k); gl.colorMask(true, true, true, true); gl.drawArrays(G.TRIANGLES, 0, 3)
    gl.bindFramebuffer(G.FRAMEBUFFER, null); gl.deleteFramebuffer(f); for (const t of all) gl.deleteTexture(t); return done() }
  const side = gl.getExtension('KHR_parallel_shader_compile'), begin = q => { const d = q.d; if (q.twin) return q
    try { const work = d.compute && uncounted(piled(translate(d.compute.module.code, d.compute.entryPoint))), vs = work ? { glsl: WHOLE, binds: [] } : q.ahead?.[0] ?? translate(d.vertex.module.code, d.vertex.entryPoint), fs = work || q.ahead?.[1] || (d.fragment ? translate(d.fragment.module.code, d.fragment.entryPoint) : { glsl: '#version 300 es\nvoid main() {}', binds: [] }), name = d.compute?.entryPoint ?? `${d.vertex.entryPoint} ${d.fragment?.entryPoint ?? ''}`
      if (HLSL) { const k = vs.glsl + fs.glsl, first = same.get(k); if (first) { q.twin = first; return q } same.set(k, q) }
      q.made = link(vs, fs, name) } catch (e) { q.why = e.message; q.go = null } return q }

  const gap = new MessageChannel, turns = []; gap.port1.onmessage = () => turns.shift()(); const turn = () => new Promise(r => { turns.push(r); gap.port2.postMessage(0) })
  let lane = turn(), linking = 0; const calmly = q => { const { compute, vertex: v, fragment: f } = q.d, due = () => q.go === undefined && !q.made && !q.twin; linking++
    lane = lane.then(async () => { if (!compute && due()) try { const l = [translate(v.module.code, v.entryPoint)]; await turn(); if (f && due()) l.push(translate(f.module.code, f.entryPoint)); q.ahead = l; await turn() } catch { } if (due()) begin(q); q.ahead = null; await turn() })

    return lane.then(() => made(q)).then(() => meet(q) && made(q)).then(turn).then(() => HLSL && (warmed = warmed.then(() => compute && warm(q)).catch(() => {}))).then(() => { linking--; program(q); return q }) }
  const made = async q => { if (q.twin) q = q.twin; while (side && q.made && !gl.isContextLost() && !gl.getProgramParameter(q.made.p, side.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 4)); return q }

  const many = s => { const t = [...new Set(s.binds.filter(l => l[0] === 'texture' || l[0] === 'data').map(l => l.at(-1)))]; return t.length > gl.getParameter(G.MAX_TEXTURE_IMAGE_UNITS) ? ` It reads ${t.length}: ${t.join(', ')}` : '' }

  const begins = d => { const s = d.fragment ?? d.compute ?? d.vertex; return '\nIt begins with: ' + (s.module.code.split('\n').find(l => new RegExp(`\\bfn ${s.entryPoint}\\(`).test(l)) ?? s.entryPoint).trim().slice(0, 300) }

  const lays = new Map(), inputsOf = q => { q.attrs = []; q.d.vertex.buffers?.forEach((l, k) => { for (const { shaderLocation: i, format, offset } of l.attributes) if (i in q.go.inputs) { const [n, type, norm = false] = V[format], whole = q.go.inputs[i], inst = +(l.stepMode === 'instance'), stride = l.arrayStride; q.attrs.push({ k, i, n, type, norm, whole, stride, offset, inst, sig: n | whole << 3 | norm << 4 | (type & 15) << 5 | inst << 9 | stride << 10 }) } })
    const key = q.attrs.map(a => [a.k, a.i, a.sig, a.offset].join()).join(' '), has = lays.get(key); if (has) q.attrs = has; else { lays.set(key, q.attrs); q.attrs.of = [...new Set(q.attrs.map(a => a.k))]; q.attrs.steps = q.attrs.some(a => a.inst) } }
  const program = q => { if (q.go !== undefined) return q.go; if (!q.made) begin(q); if (q.twin) { if (q.go = program(q.twin)) inputsOf(q); else q.why = q.twin.why; return q.go } if (!q.made) return null; meet(q); q.go = null
    try { const { p, a, b, vs, fs, name } = q.made; q.made = null
      if (!gl.getProgramParameter(p, G.LINK_STATUS)) throw Error(`${name} does not run in WebGL2: ${[gl.getShaderInfoLog(a), gl.getShaderInfoLog(b), gl.getProgramInfoLog(p)].filter(Boolean).join('\n').slice(0, 1500)}${many(fs)}${begins(q.d)}`)
      gl.deleteShader(a); gl.deleteShader(b); gl.useProgram(p); const go = { p, inputs: {}, blocks: [], units: [], first: null, was: 0, paints: [], sizes: [], told: [], less: [], kinds: [...fs.glsl.matchAll(/out (\w)\w* p_/g)].map(m => m[1]), z: gl.getUniformLocation(p, 'u_z'), n: gl.getUniformLocation(p, 'u_n'), layers: 1 }, seen = new Set(), kinds = {}
      for (let i = gl.getProgramParameter(p, G.ACTIVE_UNIFORMS); i--;) { const u = gl.getActiveUniform(p, i); kinds[u.name] = KIND[u.type] }
      for (const l of [...vs.binds, ...fs.binds]) { const name = l.at(-1); if (seen.has(l.join())) continue; seen.add(l.join())
        if (l[0] === 'input') go.inputs[l[1]] = l[2] === 'i'; else if (l[0] === 'first') go.first = gl.getUniformLocation(p, 'u_first'); else if (l[0] === 'paint') go.paints[+l[3]] = [+l[1], +l[2]]; else if (l[0] === 'levels' || l[0] === 'length' || l[0] === 'wide') { const at = gl.getUniformLocation(p, name); if (at) go.told.push([+l[1], +l[2], at, ...(l[0] === 'wide' ? [-1] : l.slice(3, -1).map(Number))]) } else if (l[0] === 'less') go.less.push([+l[1], +l[2]]); else if (l[0] === 'work') go.work = l.slice(1).map(Number); else if (l[0] === 'layers') go.layers = go.n ? +l[1] : 1; else if (l[0] === 'size') go.sizes.push([+l[1], +l[2], gl.getUniformLocation(p, name)])
        else if (l[0] === 'uniform') { const i = gl.getUniformBlockIndex(p, name); if (i !== G.INVALID_INDEX) { gl.uniformBlockBinding(p, i, go.blocks.length); go.blocks.push([+l[1], +l[2], gl.getActiveUniformBlockParameter(p, i, G.UNIFORM_BLOCK_DATA_SIZE)]) } }
        else { const at = gl.getUniformLocation(p, name); if (at) { gl.uniform1i(at, go.units.length + 1); go.units.push(l[0] === 'data' ? { data: [+l[1], +l[2]] } : { kind: kinds[name], of: [+l[1], +l[2]], by: l[3] === '-' ? null : [+l[3], +l[4]] }) } } }
      go.reads = [...go.told, ...go.less, ...go.blocks, ...go.units.flatMap(u => [u.data ?? u.of, u.by ?? []])].reduce((m, [g]) => g === undefined ? m : m | 1 << g, 0); q.go = go; inputsOf(q) } catch (e) { q.go = null; q.why = e.message }
    return q.go }
  let told = false; const lack = why => { if (told) return; told = true; fail(why); device.lacks?.(why) }



  const seated = v => ({ v, inputs: Array.from({ length: 16 }, () => ({})), steps: [], lit: 0 }), common = seated(vao)
  const place = (s, attrs, verts, base, first) => { let used = 0
    for (const a of attrs) { const v = verts[a.k], i = a.i, p = s.inputs[i]; if (!v) throw Error('a vertex buffer is missing'); const b = up(v.b, G.ARRAY_BUFFER), from = v.o + a.stride * (a.inst ? first : base) + a.offset; used |= 1 << i
      if (p.b !== b || p.from !== from || p.sig !== a.sig) { p.b = b; p.from = from; p.sig = a.sig; gl.bindBuffer(G.ARRAY_BUFFER, b); if (a.whole) gl.vertexAttribIPointer(i, a.n, a.type, a.stride, from); else gl.vertexAttribPointer(i, a.n, a.type, a.norm, a.stride, from) }
      if (s.steps[i] !== a.inst) gl.vertexAttribDivisor(i, s.steps[i] = a.inst) }
    for (let i = 0, x = used ^ s.lit; x >> i; i++) if (x >> i & 1) used >> i & 1 ? gl.enableVertexAttribArray(i) : gl.disableVertexAttribArray(i); s.lit = used }

  const SEATS = 512, seat = (attrs, verts, base, first, ib) => { const shared = () => { gl.bindVertexArray(vao); place(common, attrs, verts, base, first); if (ib) gl.bindBuffer(G.ELEMENT_ARRAY_BUFFER, up(ib, G.ELEMENT_ARRAY_BUFFER)) }; if (!ib || attrs.steps) return shared()
    const all = ib.meshes ??= new Map(), l = all.get(base) ?? all.set(base, []).get(base); let s
    for (const x of l) { if (x.attrs !== attrs || !x.v) continue; let same = true; for (let i = 0; i < attrs.of.length; i++) { const v = verts[attrs.of[i]]; if (x.b[i] !== v?.b || x.o[i] !== v.o) { same = false; break } } if (same) { s = x; break } }
    if (s) { gl.bindVertexArray(s.v); for (const b of s.b) up(b, G.ARRAY_BUFFER); up(ib, G.ELEMENT_ARRAY_BUFFER); return }
    if (ib.seats.size >= SEATS) return shared()
    s = Object.assign(seated(gl.createVertexArray()), { attrs, ib, b: attrs.of.map(k => verts[k]?.b), o: attrs.of.map(k => verts[k]?.o) }); gl.bindVertexArray(s.v); place(s, attrs, verts, base, 0); gl.bindBuffer(G.ELEMENT_ARRAY_BUFFER, up(ib, G.ELEMENT_ARRAY_BUFFER))
    for (let i = l.length; i--;) if (!l[i].v) l.splice(i, 1); l.push(s); for (const b of [ib, ...s.b]) b.seats.add(s) }
  const pass = d => {
    const colors = d.colorAttachments.map(a => a.view), z = d.depthStencilAttachment, all = [...colors, z?.view].filter(Boolean), t = all[0].t, W = Math.max(1, t.w >> all[0].mip), H = Math.max(1, t.h >> all[0].mip)

    let on = null, go = null, index = null, piped = true, grouped = 0, fed = true, kb = 0, kf = 0, kx = null; const groups = [], offsets = [], verts = [], views = []; for (const v of all) v.t.v++
    let mine = frame(colors, z?.view); gl.viewport(0, 0, W, H); gl.disable(G.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.depthRange(0, 1)
    d.colorAttachments.forEach((a, i) => { if (a.loadOp === 'clear') a.view.t.f[4] === 't' && /uint/.test(a.view.t.format) ? gl.clearBufferuiv(G.COLOR, i, a.clearValue) : gl.clearBufferfv(G.COLOR, i, a.clearValue) }); if (z?.depthLoadOp === 'clear') gl.clearBufferfv(G.DEPTH, 0, [z.depthClearValue])
    const owes = x => { if (x?.owed) throw { owed: `${on.name} reads what a compute shader writes, and WebGL2 has none: ${x.owed}` } }, found = ([g, n]) => { const e = groups[g]?.at.get(n); if (!e) throw Error(`nothing is bound at group ${g}, binding ${n} for ${on.name}`); owes(e.buffer ?? e.view?.t); return e }
    const back = () => { gl.bindFramebuffer(G.FRAMEBUFFER, mine); gl.activeTexture(G.TEXTURE0) }
    const ready = (base, first, ib) => { if (!on) return false; if (piped) go = program(on); if (!go) { lack(on.why); return false }
      if (piped) { const D = on.d; gl.useProgram(go.p); const s = D.depthStencil, c = D.primitive.cullMode, b = D.fragment?.targets[0]?.blend, m = D.fragment?.targets[0]?.writeMask ?? 15
        if (c === 'none') gl.disable(G.CULL_FACE); else { gl.enable(G.CULL_FACE); gl.cullFace(c === 'front' ? G.FRONT : G.BACK) } gl.frontFace(D.primitive.frontFace === 'cw' ? G.CCW : G.CW)
        if (s && z) { gl.enable(G.DEPTH_TEST); gl.depthFunc(CMP[s.depthCompare]); gl.depthMask(s.depthWriteEnabled) } else gl.disable(G.DEPTH_TEST); if (s?.depthBias || s?.depthBiasSlopeScale) { gl.enable(G.POLYGON_OFFSET_FILL); gl.polygonOffset(s.depthBiasSlopeScale, s.depthBias) } else gl.disable(G.POLYGON_OFFSET_FILL)
        gl.colorMask(!!(m & 1), !!(m & 2), !!(m & 4), !!(m & 8)); if (D.multisample?.alphaToCoverageEnabled && MANY) gl.enable(G.SAMPLE_ALPHA_TO_COVERAGE); else gl.disable(G.SAMPLE_ALPHA_TO_COVERAGE); if (b) { gl.enable(G.BLEND); gl.blendEquationSeparate(EQ[b.color.operation], EQ[b.alpha.operation]); gl.blendFuncSeparate(FACTOR[b.color.srcFactor], FACTOR[b.color.dstFactor], FACTOR[b.alpha.srcFactor], FACTOR[b.alpha.dstFactor]) } else gl.disable(G.BLEND) }

      const m = piped ? -1 : grouped, anew = u => m >> u[0] & 1; if (m) {
        for (const u of go.less) if (anew(u) && !found(u).sampler.compare?.startsWith('less')) throw { owed: `${on.name} compares depths in another way than less, which is not translated` }
        for (const u of go.told) if (anew(u)) { const [, , at, before, stride] = u, e = found(u); if (before < 0) { measured(at, e.view); continue } const x = e.view ? e.view.mips : Math.floor((e.buffer.size - e.offset - before) / stride); if (u.was !== x) gl.uniform1ui(at, u.was = x) }
        go.blocks.forEach((u, i) => { if (!anew(u)) return; const e = found(u), size = u[2], at = e.offset + (offsets[u[0]]?.[e.turn] ?? 0), b = up(e.buffer, G.UNIFORM_BUFFER); if (at + size > e.buffer.m.length) throw Error(`a uniform buffer is shorter than the ${size} bytes a shader reads`); gl.bindBufferRange(G.UNIFORM_BUFFER, i, b, at, size) })
        gl.activeTexture(G.TEXTURE0); go.units.forEach((u, k) => { if (u.of && anew(u.of)) views[k] = fit(found(u.of).view, u.kind, back) })
        go.units.forEach((u, k) => { const i = k + 1; if (!anew(u.data ?? u.of) && !(u.by && anew(u.by))) return; gl.activeTexture(G.TEXTURE0 + i); if (u.data) { const e = found(u.data); if (e.offset) throw { owed: 'a storage buffer is bound from its middle, which is not translated' }; data(e.buffer); gl.bindSampler(i, texel.s); return }
          const v = views[k], x = v.t; bind(x); const s = u.by ? found(u.by).sampler : texel; range(x, v.mip, v.mip + (s.compare ? 1 : v.mips) - 1); gl.bindSampler(i, x.f[4] === 's' || s.compare ? s.s : texel.s) }) }
      if (piped || fed || kx !== ib || kb !== base || kf !== first && on.attrs.steps) { kx = ib; kb = base; kf = first; seat(on.attrs, verts, base, first, ib) } piped = fed = false; grouped = 0; return true }
    const from1 = first => { if (go.first && go.was !== first) gl.uniform1ui(go.first, go.was = first) }

    const send = () => { const n = run.n, { counts, from, many, first } = run; if (!n) return; run.n = 0; const how = TOPO[on.d.primitive.topology]
      if (n > 1 && multi) { if (go.first) { gl.uniform1uiv(go.first, first, 0, n); go.was = first[0] } multi.multiDrawElementsInstancedWEBGL(how, counts, 0, run.type, from, 0, many, 0, n) }
      else for (let i = 0; i < n; i++) { from1(first[i]); gl.drawElementsInstanced(how, counts[i], run.type, from[i], many[i]) } }
    const draw = (n, many, v, first, z, layers) => { send(); if (n && many && ready(0, first, null)) { from1(first); if (z !== undefined) { const at = ([g, k]) => groups[g].at.get(k).view; gl.uniform1ui(go.z, z); if (go.n) gl.uniform1ui(go.n, layers); for (const [g, k, u] of go.sizes) measured(u, at([g, k])) } gl.drawArraysInstanced(TOPO[on.d.primitive.topology], v, n, many) } }
    const indexed = (n, many, from, base, first) => { if (!n || !many) return; const big = index.f === 'uint32', type = big ? G.UNSIGNED_INT : G.UNSIGNED_SHORT
      if (piped || fed || !go || grouped & go.reads || kx !== index.b || kb !== base || kf !== first && on.attrs.steps || run.type !== type || run.n === RUN) { send(); if (!ready(base, first, index.b)) return; run.type = type }
      const i = run.n++; run.counts[i] = n; run.from[i] = index.o + from * (big ? 4 : 2); run.many[i] = many; run.first[i] = first }
    const args = (b, o, n) => { near(b); if (b.owed) throw { owed: `how much is drawn is worked out by a compute shader, and WebGL2 has none: ${b.owed}` }; return [...new Uint32Array(b.m.buffer, o, n)] }

    return { setPipeline: q => { if (on !== q) { send(); on = q; piped = true } }, setBindGroup: (i, g, o) => { if (groups[i] !== g || o?.length || offsets[i]?.length) { groups[i] = g; offsets[i] = o; grouped |= 1 << i } }, setVertexBuffer: (i, b, o = 0) => { const v = verts[i]; if (v?.b !== b || v.o !== o) { verts[i] = { b, o }; fed = true } }, setIndexBuffer: (b, f, o = 0) => { index = { b, f, o } },
      setViewport: (x, y, w, h, lo, hi) => { send(); gl.viewport(x, y, w, h); gl.depthRange(lo, hi) }, setScissorRect: (x, y, w, h) => { send(); gl.enable(G.SCISSOR_TEST); gl.scissor(x, y, w, h) }, draw, drawIndexed: indexed, drawIndirect: (b, o) => draw(...args(b, o, 4)), drawIndexedIndirect: (b, o) => indexed(...args(b, o, 5)),

      onto: to => { send(); for (const v of to) v.t.v++; mine = frame(to, null) },


      end: () => { send(); const loose = d.colorAttachments.flatMap((a, i) => a.storeOp === 'discard' && !a.resolveTarget ? [G.COLOR_ATTACHMENT0 + i] : []); if (z?.depthStoreOp === 'discard') loose.push(G.DEPTH_ATTACHMENT); if (loose.length) gl.invalidateFramebuffer(G.FRAMEBUFFER, loose); gl.disable(G.SCISSOR_TEST); gl.depthMask(true); gl.colorMask(true, true, true, true); for (const a of d.colorAttachments) if (a.resolveTarget) { const v = a.resolveTarget, w = Math.max(1, v.t.w >> v.mip), h = Math.max(1, v.t.h >> v.mip), from = only(a.view); blit(from, only(v), [0, 0, w, h], [0, 0, w, h]) } } } }
  const encoder = () => { const list = []

    const rec = names => { const q = []; return [Object.fromEntries(names.map(n => [n, (...a) => { q.push([n, a]) }])), q] }
    return { beginRenderPass: d => { const [P, q] = rec(['setPipeline', 'setBindGroup', 'setVertexBuffer', 'setIndexBuffer', 'setViewport', 'setScissorRect', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect', 'end']); list.push(() => { tick(d.timestampWrites); const p = pass(d); try { for (const [n, a] of q) p[n](...a) } catch (e) { if (e.owed) lack(e.owed); else fail(e.message); p.end() } tock() }); return P },

      beginComputePass: d => { let q; const groups = [], offsets = []; list.push(() => tick(d?.timestampWrites)); const work = (x, y, z) => { const now = q, at = [...groups], off = [...offsets], owe = why => { for (const g of at) if (g) for (const [k, e] of g.at) if (g.writes(k)) (e.buffer ?? e.view?.t ?? {}).owed = why }
          list.push(() => { const go = x !== undefined && program(now); if (!go) return owe(now.why ?? `${now.name} is told how often it runs by the graphics card`)
            const to = go.paints.map(([g, n]) => at[g].at.get(n).view), v = to[0], deep = v.t.solid ? Math.max(1, v.t.n >> v.mip) : v.t.n - v.layer, W = Math.max(1, v.t.w >> v.mip), H = Math.max(1, v.t.h >> v.mip)
            const all = Math.min(z * go.work[2], deep), most = Math.max(1, Math.min(go.layers, ROOM / to.reduce((n, v) => n + v.t.f[3], 0) | 0))
            try { let p; for (let k = 0; k < all; k += most) { const n = Math.min(most, all - k), layer = Array.from({ length: n }, (_, j) => to.map(v => (v.layers ??= [])[k + j] ??= { t: v.t, mip: v.mip, layer: v.layer + k + j })).flat()
                if (p) p.onto(layer); else { p = pass({ colorAttachments: layer.map(view => ({ view, loadOp: 'load' })) }); p.setViewport(0, 0, W, H, 0, 1); p.setScissorRect(0, 0, Math.min(W, x * go.work[0]), Math.min(H, y * go.work[1])); at.forEach((g, i) => g && p.setBindGroup(i, g, off[i])); p.setPipeline(now) } p.draw(3, 1, 0, 0, k, n) } p?.end(); for (const v of to) v.t.owed = undefined } catch (e) { if (!e.owed) throw e; owe(e.owed) } }) }
        return { setPipeline: p => { q = p }, setBindGroup: (i, g, o) => { groups[i] = g; offsets[i] = o }, end() { list.push(tock) }, dispatchWorkgroups: (x, y = 1, z = 1) => work(x, y, z), dispatchWorkgroupsIndirect: () => work() } },
      copyBufferToBuffer: (a, x, b, y, n) => list.push(() => { if (ahead(a, x, b, y, n)) return; near(a); over(b, y, y + n); b.m.set(a.m.subarray(x, x + n), y); touch(b, y, y + n); b.owed = a.owed; if (a.clocks) { b.clocks?.all.forEach(loose); b.clocks = { ...a.clocks, at: a.clocks.at - x + y }; a.clocks = null } }),
      resolveQuerySet: (set, first, n, b, at) => list.push(() => { b.clocks?.all.forEach(loose); b.clocks = { all: set.now.filter(e => e && (e.held++, true)), first, n, at } }), clearBuffer: (b, o = 0, n = b.size - o) => list.push(() => { over(b, o, o + n); b.m.fill(0, o, o + n); touch(b, o, o + n) }),
      copyBufferToTexture: ({ buffer: b, offset: o, ...l }, to, size) => list.push(() => { writeTexture(to, near(b).m.subarray(o), l, size); to.texture.owed = b.owed }),
      copyTextureToBuffer: ({ texture: t, mipLevel: mip = 0, origin: [x, y, z] = [0, 0, 0] }, { buffer: b, offset: o = 0, bytesPerRow: row }, [w, h]) => list.push(() => { const [, format, type, size] = t.f; if (t.format === 'rgba32uint' && h === 1 && !(o & 15) && !(b.usage & 1) && (o >> 4) % words + w <= words) { if (b.far?.join() !== [o, w * 16].join()) near(b); only({ t, mip, layer: z }); gl.activeTexture(G.TEXTURE0); data(b); gl.copyTexSubImage2D(G.TEXTURE_2D, 0, (o >> 4) % words, (o >> 4) / words | 0, x, y, w, h); b.far = [o, w * 16]; b.owed = t.owed; return } only({ t, mip, layer: z }); gl.readBuffer(G.COLOR_ATTACHMENT0); gl.pixelStorei(G.PACK_ROW_LENGTH, row / size); const A = type === G.UNSIGNED_BYTE ? Uint8Array : type === G.FLOAT ? Float32Array : type === G.HALF_FLOAT ? Uint16Array : Uint32Array, p = new A(((h - 1) * row + w * size) / A.BYTES_PER_ELEMENT); gl.readPixels(x, y, w, h, format, type, p); gl.pixelStorei(G.PACK_ROW_LENGTH, 0); let u = new Uint8Array(p.buffer); if (t.format.startsWith('bgra')) u = turned(u); over(b, o, o + u.length); b.m.set(u, o); touch(b, o, o + u.length); b.owed = t.owed }),
      copyTextureToTexture: (a, b, [w, h, n = 1]) => list.push(() => { const [x, y, z] = a.origin ?? [0, 0, 0]; if (a.texture.f[5]) { const m = a.mipLevel || 0, q = b.origin?.[2] ?? 0; for (let k = 0; k < n; k++) { const kept = a.texture.kept?.get(m + ' ' + (z + k)); if (kept) lay(b.texture, b.mipLevel || 0, q + k, kept) } return } b.texture.owed = a.texture.owed; b.texture.v++; if (b.texture === screen) return blit(only({ t: a.texture, mip: 0, layer: 0 }), null, [0, 0, w, h], [0, h, w, 0]); const [u, v, q] = b.origin ?? [0, 0, 0]; for (let k = 0; k < n; k++) { const from = only({ t: a.texture, mip: a.mipLevel || 0, layer: z + k }), to = only({ t: b.texture, mip: b.mipLevel || 0, layer: q + k }); blit(from, to, [x, y, x + w, y + h], [u, v, u + w, v + h], a.texture.f[4] === 'd') } }),
      finish: () => list } }
  const screen = {}


  const NAMES = { [G.INVALID_ENUM]: 'a wrong name', [G.INVALID_VALUE]: 'a wrong value', [G.INVALID_OPERATION]: 'a wrong step', [G.INVALID_FRAMEBUFFER_OPERATION]: 'a wrong target', [G.OUT_OF_MEMORY]: 'no memory left' }
  const doubt = () => { due = asked + 32; for (let e, i = 0; i < 4 && (e = gl.getError()); i++) { if (e === G.CONTEXT_LOST_WEBGL) continue; let bad = ''; if (e === G.INVALID_FRAMEBUFFER_OPERATION) { for (const x of frames.values()) { gl.bindFramebuffer(G.FRAMEBUFFER, x.f); const s = gl.checkFramebufferStatus(G.FRAMEBUFFER); if (s !== G.FRAMEBUFFER_COMPLETE && !bad) bad = `, ${x.what} (${s})` } gl.bindFramebuffer(G.FRAMEBUFFER, null) } fail('WebGL2: ' + (NAMES[e] ?? e) + bad) } }
  let asking = false; const calm = at => done().then(() => linking || gl.isContextLost() ? 0 : asked === at || asked >= due + 600 ? doubt() : calm(asked))
  const submit = lists => { for (const l of lists) for (const f of l) try { f() } catch (e) { fail(e.message) } asked++; if (asked > due && asked < 4000 && !linking && !asking) { asking = true; calm(asked).then(() => { asking = false }) } }

  const done = () => { const s = gl.fenceSync(G.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return new Promise(r => { const ask = () => { const k = s && gl.clientWaitSync(s, 0, 0); if (!s || k !== G.TIMEOUT_EXPIRED) { gl.deleteSync(s); r() } else setTimeout(ask, 2) }; ask() }) }
  const most = gl.getParameter(G.MAX_TEXTURE_SIZE), pipe = d => ({ d: d.compute ? { ...d, primitive: { topology: 'triangle-list', cullMode: 'none' }, vertex: {} } : d, name: d.compute?.entryPoint ?? `${d.vertex.entryPoint} ${d.fragment?.entryPoint ?? ''}`, getBindGroupLayout: () => ({}) })
  const device = { webgl: gl, side: !!side, software, aside: translate.aside, lost: gone, lacks: null, features: new Set([...(wide ? ['float32-filterable'] : []), ...(clock ? ['timestamp-query'] : []), ...kinds.map(k => 'texture-compression-' + k)]), createQuerySet: d => ({ count: d.count, now: [] }), addEventListener: (_, f) => heard.push(f),
    limits: { maxTextureDimension2D: Math.min(most, 8192), maxStorageBuffersPerShaderStage: 8, maxStorageBufferBindingSize: Math.min(most, 8192) * words * 16 / 4, minUniformBufferOffsetAlignment: 256, maxComputeInvocationsPerWorkgroup: 0, maxStorageTexturesPerShaderStage: 0, maxSampledTexturesPerShaderStage: gl.getParameter(G.MAX_TEXTURE_IMAGE_UNITS), maxColorAttachments: gl.getParameter(G.MAX_DRAW_BUFFERS) },
    context: { configure() {}, getCurrentTexture: () => screen },
    createBuffer: buffer, createTexture: texture, createSampler: d => ({ sampler: sampler(d) }), createShaderModule: ({ code: own }, code = own.replace(/@diagnostic\([^)]*\)/g, '')) => ({ code: software ? code.replace('const SOFTWARE = false;', 'const SOFTWARE = true;') : code, getCompilationInfo: async () => ({ messages: [] }) }), pushErrorScope() {}, popErrorScope: async () => null,
    createBindGroupLayout: ({ entries }) => ({ entries }), createPipelineLayout: d => d, createRenderPipeline: pipe, createRenderPipelineAsync: d => calmly(pipe(d)), createComputePipeline: pipe, createComputePipelineAsync: d => calmly(pipe(d)),

    createBindGroup: ({ layout, entries }) => { const moving = (layout.entries ?? []).filter(e => e.buffer?.hasDynamicOffset).map(e => e.binding).sort((a, b) => a - b); return { writes: k => { const e = layout.entries?.find(e => e.binding === k); return !e || e.buffer?.type === 'storage' || !!e.storageTexture }, at: new Map(entries.map(({ binding, resource: r }) => [binding, r.buffer ? { buffer: r.buffer, offset: r.offset || 0, turn: moving.indexOf(binding) } : r.sampler ? r : { view: r }])) } },
    createCommandEncoder: encoder, queue: { submit, writeTexture, copyExternalImageToTexture, onSubmittedWorkDone: done, writeBuffer: (b, o, bytes, from = 0, n = bytes.byteLength - from) => { b.owed = undefined; if (b.waits.length) over(b, o, o + n); b.m.set(new Uint8Array(bytes.buffer, bytes.byteOffset + from, n), o); touch(b, o, o + n) } } }
  return device
}
