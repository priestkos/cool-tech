


const GLASS = globalThis.navigator?.userAgentData ? 'premultiplied' : 'opaque'
const FMT = [undefined, 'r8unorm', 'rg8unorm', 'rgba8unorm', 'rgba8unorm-srgb', 'bgra8unorm', 'bgra8unorm-srgb', 'r16float', 'rg16float', 'rgba16float', 'r32float', 'rg32float', 'rgba32float', 'r32uint', 'rg32uint', 'rgba32uint', 'r8uint', 'rgba8uint', 'rg11b10ufloat', 'rgb10a2unorm', 'depth32float', 'depth24plus', 'depth16unorm', 'depth24plus-stencil8', 'r16uint', 'r32sint', 'rgba8snorm', 'rg16uint']
for (const [i, f] of ['bc1-rgba-unorm', 'bc1-rgba-unorm-srgb', 'bc3-rgba-unorm', 'bc3-rgba-unorm-srgb', 'bc4-r-unorm', 'bc5-rg-unorm', 'bc7-rgba-unorm', 'bc7-rgba-unorm-srgb', 'bc6h-rgb-ufloat', 'astc-4x4-unorm', 'astc-4x4-unorm-srgb', 'astc-6x6-unorm', 'astc-6x6-unorm-srgb', 'astc-8x8-unorm', 'astc-8x8-unorm-srgb', 'etc2-rgb8unorm', 'etc2-rgb8unorm-srgb', 'etc2-rgba8unorm', 'etc2-rgba8unorm-srgb', 'eac-r11unorm', 'eac-rg11unorm'].entries()) FMT[40 + i] = f
const VF = [undefined, 'float32', 'float32x2', 'float32x3', 'float32x4', 'uint32', 'uint32x2', 'uint32x3', 'uint32x4', 'unorm8x4', 'snorm8x4', 'uint8x4', 'uint16x2', 'uint16x4', 'unorm16x2', 'unorm16x4', 'snorm16x2', 'snorm16x4', 'float16x2', 'float16x4', 'sint32']
const CMP = [undefined, 'never', 'less', 'equal', 'less-equal', 'greater', 'not-equal', 'greater-equal', 'always']
const VD = [undefined, '1d', '2d', '2d-array', 'cube', 'cube-array', '3d'], WRAP = ['clamp-to-edge', 'repeat', 'mirror-repeat'], LN = ['nearest', 'linear']
const bl = (c, a) => ({ color: { operation: c[0], srcFactor: c[1], dstFactor: c[2] }, alpha: { operation: a[0], srcFactor: a[1], dstFactor: a[2] } })
const BLEND = [undefined, bl(['add', 'src-alpha', 'one-minus-src-alpha'], ['add', 'one', 'one-minus-src-alpha']), bl(['add', 'one', 'one-minus-src-alpha'], ['add', 'one', 'one-minus-src-alpha']), bl(['add', 'one', 'one'], ['add', 'one', 'one']), bl(['add', 'dst', 'zero'], ['add', 'dst-alpha', 'zero']), bl(['min', 'one', 'one'], ['min', 'one', 'one']), bl(['max', 'one', 'one'], ['max', 'one', 'one']), bl(['add', 'zero', 'one-minus-src'], ['add', 'zero', 'one-minus-src-alpha']), bl(['add', 'dst-alpha', 'one-minus-src-alpha'], ['add', 'zero', 'one']), bl(['add', 'dst-alpha', 'one'], ['add', 'zero', 'one']), bl(['add', 'one', 'one-minus-src-alpha'], ['add', 'zero', 'one-minus-src-alpha'])]
const HID = { Enter: 40, Escape: 41, Backspace: 42, Tab: 43, Space: 44, Minus: 45, Equal: 46, BracketLeft: 47, BracketRight: 48, Backslash: 49, Semicolon: 51, Quote: 52, Backquote: 53, Comma: 54, Period: 55, Slash: 56, CapsLock: 57, PrintScreen: 70, ScrollLock: 71, Pause: 72, Insert: 73, Home: 74, PageUp: 75, Delete: 76, End: 77, PageDown: 78, ArrowRight: 79, ArrowLeft: 80, ArrowDown: 81, ArrowUp: 82, NumLock: 83, NumpadDivide: 84, NumpadMultiply: 85, NumpadSubtract: 86, NumpadAdd: 87, NumpadEnter: 88, NumpadDecimal: 99, IntlBackslash: 100, ContextMenu: 101, NumpadEqual: 103, ControlLeft: 224, ShiftLeft: 225, AltLeft: 226, MetaLeft: 227, ControlRight: 228, ShiftRight: 229, AltRight: 230, MetaRight: 231 }
for (let i = 0; i < 26; i++) HID['Key' + String.fromCharCode(65 + i)] = 4 + i
for (let i = 0; i < 10; i++) HID['Digit' + i] = i ? 29 + i : 39
for (let i = 0; i < 10; i++) HID['Numpad' + i] = i ? 88 + i : 98
for (let i = 1; i <= 12; i++) HID['F' + i] = 57 + i


const cvt = new DataView(new ArrayBuffer(4)), F = u => (cvt.setUint32(0, u), cvt.getFloat32(0)), U = f => (cvt.setFloat32(0, f), cvt.getUint32(0))

const needs = (adapter, mode) => {
  const want = ['timestamp-query', 'float32-filterable', 'rg11b10ufloat-renderable', 'indirect-first-instance', 'texture-compression-bc', 'bgra8unorm-storage', 'texture-compression-astc', 'texture-compression-etc2'].filter(f => mode !== 'low' && adapter.features.has(f))
  const L = adapter.limits, requiredLimits = {}
  for (const k of ['maxTextureDimension2D', 'maxStorageBuffersPerShaderStage', 'maxStorageBufferBindingSize', 'maxBufferSize', 'maxStorageTexturesPerShaderStage', 'maxSampledTexturesPerShaderStage', 'maxComputeInvocationsPerWorkgroup', 'maxComputeWorkgroupSizeX', 'maxComputeWorkgroupSizeY', 'maxComputeWorkgroupStorageSize', 'maxColorAttachmentBytesPerSample', 'maxBindGroupsPlusVertexBuffers', 'maxVertexAttributes', 'maxInterStageShaderVariables']) if (mode !== 'low' && L[k] !== undefined) requiredLimits[k] = L[k]
  return { requiredFeatures: want, requiredLimits }
}



const byHand = () => { try { const gl = (globalThis.OffscreenCanvas ? new OffscreenCanvas(1, 1) : document.createElement('canvas')).getContext('webgl2'), of = k => String(gl.getParameter(k)); let n = of(gl.RENDERER); if (/^WebKit/.test(n)) { const e = gl.getExtension('WEBGL_debug_renderer_info'); if (e) n = of(e.UNMASKED_RENDERER_WEBGL) } gl.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|softpipe|basic render/i.test(n) } catch { return false } }



const aide = async (mode, prime) => { const f = document.createElement('iframe'); let D; f.style.display = 'none'; const go = () => { D?.destroy(); f.remove() }
  try { document.body.append(f); const a = await within(f.contentWindow.navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), 4000); D = prime(await within(a.requestDevice(needs(a, mode)), 4000), a); D.addEventListener('uncapturederror', e => e.preventDefault()); return { D, go } } catch (e) { go(); throw e } }

const BARE = 99

const NO_CARD = "[bones] This browser has no graphics card, as headless browsers mostly start: the processor draws, and Bones makes the picture smaller and plainer by itself. Players have WebGPU, so leave the game as it is. To test what they see: `tools/bones screenshot GAME --web`, or in a script of your own `launch()` from tools/browser.mjs (on a Mac also Playwright's chromium.launch({ channel: 'chromium' }))"
const within = (what, ms = 40000) => Promise.race([what, new Promise((_, no) => setTimeout(no, ms, Error('the graphics card does not answer')))])
const FONTS = ["bones-heavy.ttf","bones-serif.ttf","future.ttf"]

const PACKED = false

const FIRST = 'd87ce8b08580'

const AIDES = 3

const THREADS = true
const NO_LINK = 'This page has no tool link. Rebuild with BONES_AGENT=1 tools/build-web.sh start_flight'



const NAMED = ''
const FREE = 'gpu LANG_CODE BONES_GPU BONES_SIZE BONES_QUALITY BONES_LIGHT BONES_STYLE BONES_WORKER BONES_THREADS BONES_PROFILE BONES_OVERLAY BONES_KEPT BONES_BUNDLES BONES_WHOLE BONES_EARLY BONES_ONE_SAMPLE BONES_LEAN BONES_GRAFTS BONES_INVITE BONES_ANSWER BONES_NET BONES_ROOM'
export const addressed = (at = location, meta = document.querySelectorAll('meta[name=bones-set]')) => { const q = new URLSearchParams(at.search)
  if (NO_LINK) { if (q.has('BONES_LINK')) { console.warn(NO_LINK); q.delete('BONES_LINK') }
    const own = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(at.hostname), free = `${FREE} ${NAMED}`.split(' '), not = [...new Set(q.keys())].filter(k => !free.includes(k)); if (!own) for (const k of not) q.delete(k)
    const said = not.filter(k => /^[A-Z][A-Z0-9_]*$/.test(k)); if (said.length) console.info(`[bones] ${said.join(', ')} in the address ${own ? 'would count for no player: only on this machine' : 'does not count: anybody can write a link'}. A game names what a link may say (web_settings in its package.blood), and a page says the rest itself (<meta name="bones-set">)`) }
  for (const m of meta) { const [, k, v] = /^\s*(\w+)\s*=\s*(.*?)\s*$/s.exec(m.content) ?? []; if (k) q.set(k, v); else console.warn(`[bones] <meta name="bones-set" content="${m.content}"> should look like NAME=value`) }
  return q }


const FULL = 'bones~full '; let solo = false; try { solo = !!sessionStorage[FULL + location.pathname] } catch { }
export const helpers = (ask = addressed()) => { if (!THREADS || solo || !globalThis.crossOriginIsolated || typeof Worker === 'undefined') return 0; const n = +(ask.get('BONES_THREADS') || NaN)

  return Number.isInteger(n) ? Math.min(15, Math.max(0, n - 1)) : Math.max(0, Math.min(3, (navigator.hardwareConcurrency || 1) - 2)) }




const FILL = 'AGFzbQEAAAABBAFgAAACBwEAAAIDAQIDAgEABwQBAAAACg8BDQBBgIAEQQBBAfwLAAs='
const HELPER = `const run=async({mod,memory,stack,tls})=>{if(!(mod instanceof WebAssembly.Module))mod=await WebAssembly.compile(mod);const env={memory,bones_now:()=>performance.now()};for(const i of WebAssembly.Module.imports(mod))env[i.name]??=()=>{throw Error(i.name+' in a helper')}
const X=(await WebAssembly.instantiate(mod,{env})).exports;X.__stack_pointer.value=stack;X.__wasm_init_tls(tls);try{X.bones_help()}catch(e){X.bones_broken();throw e}};onmessage=e=>e.data?run(e.data).catch(e=>{postMessage(e+' '+(e.stack||''));throw e}):look();
const small=new WebAssembly.Memory({initial:1,maximum:2,shared:true}),fill=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob('${FILL}'),c=>c.charCodeAt(0))),{'':{'':small}}).exports[''],look=()=>{let ok=true;try{fill()}catch{ok=false}postMessage(ok)};postMessage(small)`


const GATE = 'AGFzbQEAAAABGwRgAABgAn9/AX9gBH9/f38Bf2AFf39/f38BfwIfBgABcAAAAAFhAAEAAWIAAQABYwABAAFkAAIAAWUAAwMGBQEBAQIDBgYBfwFBAAsHGgYBYQAGAWIABwFjAAgBZAAJAWUACgJvbgMAClsFDwAgACABEAEjAARAEAALCw8AIAAgARACIwAEQBAACwsPACAAIAEQAyMABEAQAAsLEwAgACABIAIgAxAEIwAEQBAACwsVACAAIAEgAiADIAQQBSMABEAQAAsL'
const apple = () => navigator.vendor === 'Apple Computer, Inc.'

const handheld = () => !!(navigator.userAgentData?.mobile || apple() && navigator.maxTouchPoints)

const mac = () => apple() && /^Mac/.test(navigator.platform) && !navigator.maxTouchPoints

const BUILD = new URL(import.meta.url).search


const WASM = 'application/wasm', compiled = async (url, got) => { const r = await got, type = (r.headers.get('content-type') ?? '').trim().toLowerCase(); if (!r.ok || type.startsWith('text/html')) throw Error(`The server has no file ${url.replace(/^.*\/|\?.*$/g, '')}.`)
  return WebAssembly.compileStreaming(type === WASM ? r : new Response(r.body, { headers: { 'content-type': WASM } })) }


const lend = whole => { for (let maximum = whole || handheld() ? 16384 : 65536; maximum >= (whole ? 4096 : 1024); maximum /= 2) try { return new WebAssembly.Memory({ initial: whole ? maximum : 512, maximum, shared: true }) } catch { } throw Error('This browser has no memory for the game.') }

const begin = async (mod, env, whole) => { const needs = WebAssembly.Module.imports(mod), lent = needs.some(i => i.kind === 'memory'), memory = lent ? lend(whole) : null; for (const i of needs) if (!env[i.name] && i.name !== 'memory' && i.name !== 'bones_now') throw Error('The game imports an unknown host function: ' + i.name)
  const X = (await WebAssembly.instantiate(mod, { env: { ...env, memory, bones_now: () => performance.now() } })).exports; X.__wasm_call_ctors?.(); return { X, memory: memory ?? X.memory, lent } }

export const threaded = async (url, env, step = () => {}, page = { compile: url => compiled(url, fetch(url)) }) => {
  const n = helpers(page.params); if (!n) return
  let fixed = false; const crew = [], wait = ms => new Promise(r => setTimeout(r, ms)), end = () => { for (const w of crew) w.terminate() }
  try {
    const src = URL.createObjectURL(new Blob([HELPER], { type: 'text/javascript' })); for (let i = 0; i < n; i++) crew.push(new Worker(src))

    const first = Promise.any(crew.map((w, i) => new Promise((r, no) => { w.onmessage = ({ data }) => { if (typeof data === 'string') console.error('[bones] a helper stopped: ' + data); else if (data?.grow) { data.grow(1); w.postMessage(0) } else if (typeof data === 'boolean') { step('helper ' + (i + 1)); r(data) } }; w.onerror = e => { e.preventDefault(); no() } }))).catch(() => { throw Error('no helper can start') }).then(ok => { if (!ok && !(fixed = mac())) throw Error('threads here lose the size of shared memory') })
    const file = page.compile(url), load = file.then(m => { step('game file'); return m }), [mod] = await Promise.all([load, Promise.race([first, load.then(() => wait(500)).then(() => { throw Error('no helper started in time') })])]); URL.revokeObjectURL(src)
    const { X, memory, lent } = await begin(mod, await env, fixed); if (!lent) throw Error('the game is not linked for more')
    const own = await file.copy, size = 1 << 20; delete file.copy; for (const w of crew) { const stack = X.blood_alloc(size, 16) >>> 0, tls = X.blood_alloc(X.__tls_size.value, X.__tls_align.value) >>> 0; if (!stack || !tls) break; w.postMessage({ mod: own ?? mod, memory, stack: stack + size, tls }) }

    for (const t = performance.now(); X.bones_helpers() < n && performance.now() - t < 100;) await wait(2)
    step('helpers at work: ' + X.bones_helpers() + ',')
    return { X, memory, lent, end, fixed }
  } catch (e) { end(); console.info('[bones] on one thread: ' + (e.message || e)) }
}



const RING = 32768 // frames of sound that the ring holds, a power of two: four times what the mixer ever keeps ahead
const capped = (v, cap) => { const k = cap / Math.min(...v); return cap && k < 1 ? v.map(x => x * k) : v }

const gather = (l, e) => { const m = l.length, p = l[m - 2]; if (p?.[0] === 3 && l[m - 1][0] === 4) { if (e[0] === 3) { l[m - 2] = e; return } if (e[0] === 4) { const q = l[m - 1]; for (const i of [2, 3]) q[i] = U(F(q[i]) + F(e[i])); return } } l.push(e) }
const CARD = /^1 ([\w+/-]{4,256}) ([\w+/-]{22,256}) ([0-9a-f]{64})$/ // the first line of what one side of a direct line tells the other



const ROLES = { heading: 'heading', button: 'button', switch: 'switch', tab: 'tab', row: 'option', meter: 'meter', picture: 'img', dialog: 'dialog' }, HOLDS = { tab: 'tablist', row: 'listbox' }, WORDS = { field: 'text', secret: 'password' }
export const reader = (canvas, ev, { finger, field, wake }) => {
  const put = (role, css = '') => { const e = document.createElement('div'); if (role) e.setAttribute('role', role); e.style.cssText = css; return e }, attr = (e, k, v) => { if (v === null) e.removeAttribute(k); else if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v) }
  const root = put('', 'position:absolute;overflow:hidden;contain:strict;opacity:0;pointer-events:none;user-select:none;-webkit-user-select:none;white-space:nowrap'), spots = 'position:absolute;margin:0;padding:0;border:0;overflow:hidden;'

  const news = ['polite', 'assertive'].map(how => { const e = put(how === 'polite' ? 'status' : 'alert', spots + 'width:1px;height:1px'); e.setAttribute('aria-live', how); root.append(e); return { e, words: [], t: 0 } }), body = put('', 'position:absolute;inset:0'); root.append(body)
  if (!canvas.hasAttribute('role')) canvas.setAttribute('role', 'application'); if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-label', document.title || 'Game'); canvas.after(root)
  let parts = new Map(), W = 1, H = 1, known = false, at = 0, mine = null, wrote = 0; const sent = new Map()
  const send = (p, what, v = 0) => { if (!known) { known = true; ev(19); canvas.tabIndex = -1; canvas.style.outline = 'none'; for (const q of parts.values()) reach(q) } wake(); if (p) ev(19, p.id, what, v) }

  const reach = p => { if (known && finger() && p.acts) p.e.style.pointerEvents = 'auto' }
  const focus = e => { mine = e; e.focus({ preventScroll: true }) }, whose = e => { for (; e && e !== root; e = e.parentNode) if (e.bones) return e.bones }
  root.addEventListener('focusin', e => { const p = whose(e.target); if (!p || e.target === mine) return; mine = null; if (p.acts) sent.set(p.id, performance.now()); send(p.acts && p, 1) })
  root.addEventListener('click', e => { const p = whose(e.target); if (!p) return; sent.clear(); if (p.range) return send(p, 1); if (p.acts) return send(p, 2)
    send(); const [x, y] = [p.x + p.w / 2, p.y + p.h / 2]; ev(3, 0, x, y); ev(5, 1, x, y); ev(6, 1, x, y) })
  root.addEventListener('input', e => { const p = whose(e.target); if (!p) return

    if (p.range) { const v = +e.target.value, d = v - p.at; return send(p, 3, p.role === 'slider' && Math.abs(d) < p.of * 1.6 ? Math.min(1, Math.max(0, p.at + Math.sign(d) * p.of)) : v) }
    if (e.isComposing) return; wrote = performance.now(); send(p, 4); const t = [...e.target.value].slice(0, 1000); if (!t.length) { ev(1, 42); ev(2, 42) } for (const c of t) ev(14, c.codePointAt(0)) }); root.addEventListener('compositionend', e => e.target.dispatchEvent(new Event('input', { bubbles: true })))

  root.addEventListener('keydown', e => { if (WORDS[whose(e.target)?.role] && !['Tab', 'Enter', 'Escape', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.stopPropagation(); else if (e.key === 'Enter' && !e.code) { ev(1, 40); ev(2, 40) } })
  const make = (id, role) => { const range = role === 'slider' || role === 'choice', words = WORDS[role], e = range || words ? document.createElement('input') : put(ROLES[role] ?? '', spots); if (range) e.type = 'range'; if (words) { e.type = words; e.autocomplete = 'off'; e.spellcheck = false }
    e.style.cssText = spots + (words ? 'user-select:text;-webkit-user-select:text' : ''); const p = { id, role, range, words, e, acts: !['text', 'heading', 'meter', 'picture', 'dialog'].includes(role) }; e.bones = p; if (p.acts || role === 'dialog') e.tabIndex = -1; if (role === 'heading') e.setAttribute('aria-level', 2); reach(p); return p }
  const fill = (p, flags, box, name, words) => { const { e, role } = p, on = flags.includes('+'); [p.x, p.y, p.w, p.h] = box.map(Number)
    if (role === 'dialog') { e.style.inset = 0; return attr(e, 'aria-label', name) } for (const [k, v, all] of [['left', p.x, W], ['top', p.y, H], ['width', p.w, W], ['height', p.h, H]]) e.style[k] = v / all * 100 + '%'
    attr(e, 'aria-disabled', flags.includes('-') ? true : null)
    if (p.range) { attr(e, 'min', 0); attr(e, 'max', role === 'slider' ? 1 : Math.max(p.of - 1, 0)); attr(e, 'step', role === 'slider' ? p.of || 0.05 : 1); e.value = p.at; attr(e, 'aria-label', name); return attr(e, 'aria-valuetext', words || null) }
    if (p.words) { attr(e, 'aria-label', name); if (role === 'field' && e.value !== words && !(document.activeElement === e && performance.now() - wrote < 1000)) e.value = words; return }
    if (role === 'meter') { attr(e, 'aria-label', name); attr(e, 'aria-valuemin', 0); attr(e, 'aria-valuemax', 1); attr(e, 'aria-valuenow', p.at); return attr(e, 'aria-valuetext', words || null) }
    if (role === 'picture') return attr(e, 'aria-label', name); if (role === 'switch') attr(e, 'aria-checked', on); if (HOLDS[role]) attr(e, 'aria-selected', on); if (role === 'button') attr(e, 'aria-pressed', on || null)
    const t = words && name ? name + ', ' + words : name || words; if (e.textContent !== t) e.textContent = t }
  const show = lines => { const [, w, h, lang] = lines[0]; const all = w !== W || h !== H; W = w; H = h; attr(root, 'lang', lang || null); for (const [k, v] of [['left', canvas.offsetLeft], ['top', canvas.offsetTop], ['width', canvas.offsetWidth], ['height', canvas.offsetHeight]]) if (root.style[k] !== v + 'px') root.style[k] = v + 'px'
    const now = new Map(), next = new Map(), was = document.activeElement, inside = root.contains(was); let to = 0, dialog = null

    const add = (into, e) => { const n = next.has(into) ? next.get(into) : into.firstChild; if (n === e) next.set(into, e.nextSibling); else { into.insertBefore(e, n); next.set(into, n) } }; let hold = null
    for (const l of lines.slice(1)) { const [role, id, flags, x, y, pw, ph, v, of, name, words] = l; let key = id; while (now.has(key)) key += '~'
      let p = parts.get(key); if (p?.role !== role) p = make(+id, role); now.set(key, p); const text = l.join('\t'); if (all || p.text !== text) { p.text = text; p.at = +v; p.of = +of; fill(p, flags, [x, y, pw, ph], name, words) }
      if (role === 'dialog') { dialog = p; add(body, p.e); continue } const into = dialog?.e ?? body
      if (!HOLDS[role]) { hold = null; add(into, p.e) } else { if (hold?.role !== role) { const e = p.e.parentNode?.holds === role && !next.has(p.e.parentNode) ? p.e.parentNode : put(HOLDS[role]); e.holds = role; hold = { role, e }; add(into, e) } add(hold.e, p.e) }
      if (flags.includes('*')) to = p }
    const lost = inside && ![...now.values()].some(p => p.e === was), fresh = dialog && !parts.has(String(dialog.id)); parts = now; // In play the keys are the game's: a reader that finds the canvas in focus lets them through.
    if (known && ![...now.values()].some(p => p.acts) && (lost || was === document.body)) canvas.focus({ preventScroll: true })
    for (const into of [body, dialog?.e, ...body.querySelectorAll('[role=tablist],[role=listbox]')]) if (into) for (let e = next.has(into) ? next.get(into) : into.firstChild; e;) { const n = e.nextSibling; e.remove(); e = n }

    const a = document.activeElement, free = document.hasFocus() && (!a || a === document.body || a === canvas || root.contains(a) || known && a === field()), id = to ? to.id : 0; if (to?.words) field()?.setAttribute('aria-label', lines.find(l => +l[1] === id)[9] || 'Text')
    if (id !== at || lost && id) { at = id; const t = sent.get(id); sent.delete(id); if (!id) mine = null; else if (free && !(t > performance.now() - 1000 && !lost) && (known || !to.words) && a !== to.e) focus(to.e) }
    if (fresh && !id && free) focus(dialog.e) }
  const say = (now, t) => { const n = news[now]; n.words.push(t); clearTimeout(n.t); n.e.textContent = ''; n.t = setTimeout(() => { n.e.textContent = n.words.splice(0).join('. '); n.t = setTimeout(() => { n.e.textContent = '' }, 8000) }, 100) }
  return { tell: t => { const lines = t.split('\n').filter(l => l).map(l => l.split('\t')), list = lines.filter(l => l[0] !== 'say'); if (list.length) show(list); for (const l of lines) if (l[0] === 'say') say(+l[1], l[2]) }, writes: () => !!WORDS[whose(document.activeElement)?.role] }
}
const face = canvas => {
  const params = addressed(), on = {}, events = []; let W = 1, H = 1, widest = 8192, started = false


  const said = n => document.querySelector(`meta[name=bones-${n}]`)?.content, relay = said('relay'), code = relay && /^#([A-Za-z0-9-]{4,24})$/.exec(location.hash)?.[1], home = { BONES_PAGE: said('page') || location.origin + location.pathname }
  if (handheld()) home.BONES_HANDHELD = '1' // no word of an address: how the quality climbs there, see `Quality.highest`

  try { if (handheld() && localStorage.getItem(`bones:${location.pathname}:quality`) === null) home.BONES_LIGHT = '1' } catch { }
  try { if (sessionStorage[LOST + location.pathname]) home.BONES_LIGHT = matchMedia('(pointer: coarse)').matches ? '0' : '1' } catch { } // see `anew`

  if (/\.[^.]*[a-z][^.]*$/i.test(location.hostname) && !/\.(local|localhost|ts\.net)$/i.test(location.hostname)) home.BONES_FOLLOW = '0'
  if (relay) { home.BONES_RELAY = new URL(relay, location.origin + location.pathname).href.replace(/^http/, 'ws'); try { home.BONES_TOKEN = sessionStorage.bones ??= String(crypto.getRandomValues(new BigUint64Array(1))[0]) } catch { } }

  if (relay) home.BONES_SHARE = home.BONES_PAGE + '#'; else if (params.get('BONES_RELAY')) home.BONES_SHARE = home.BONES_PAGE + '?' + new URLSearchParams({ BONES_RELAY: params.get('BONES_RELAY'), BONES_NET: 'meet', BONES_ROOM: '' })
  if (code) { home.BONES_ROOM = code; home.BONES_NET = 'meet' } if (relay) addEventListener('hashchange', () => location.reload())



  const speakers = Promise.race([navigator.mediaDevices?.enumerateDevices?.().catch(() => {}), new Promise(r => setTimeout(r, 2000))])
  const size = /^([1-9]\d*)x([1-9]\d*)$/.exec(params.get('BONES_SIZE') || ''), most = v => Math.min(widest, Math.max(1, Math.round(v)))
  if (params.has('BONES_SIZE') && !size) console.warn('[bones] BONES_SIZE should look like 1280x720')

  const ev = (k, c = 0, x = 0, y = 0) => { const e = [k, c, U(x), U(y), 0, performance.now() >>> 0]; if (started) events.push(e); else gather(events, e) }



  canvas.style.background = '#000' // what shows through where a picture's alpha is below 1, see GLASS
  let exact = null; const smooth = canvas.style.imageRendering, near = (a, css) => Math.abs(a - css * (devicePixelRatio || 1)) <= (devicePixelRatio || 1) / 2 + 1
  if (!size) { try { new ResizeObserver(([e]) => { const b = e.devicePixelContentBoxSize[0]; exact = [b.inlineSize, b.blockSize]; on.size?.() }).observe(canvas, { box: 'device-pixel-content-box' }) } catch { new ResizeObserver(() => on.size?.()).observe(canvas) }
    const finer = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { finer(); on.size?.() }, { once: true }); finer(); }
  const box = () => {
    const c = [canvas.clientWidth, canvas.clientHeight], d = devicePixelRatio || 1; if (size) return [+size[1], +size[2]]
    const told = exact && near(exact[0], c[0]) && near(exact[1], c[1]), s = told || getComputedStyle(canvas), v = told ? exact : [s.width, s.height].map((v, i) => Math.ceil((Math.abs(parseFloat(v) - c[i]) < 0.51 ? parseFloat(v) : c[i]) * d - 0.5))
    const how = told || capped(v, cap) !== v || most(v[0]) < v[0] || most(v[1]) < v[1] ? smooth : 'pixelated'; if (canvas.style.imageRendering !== how) canvas.style.imageRendering = how; return v }
  let cap = 0; const room = () => { const [w, h] = (size ? box() : capped(box(), cap)).map(most); W = w; H = h; return [w, h] }


  let edges = null; const root = document.documentElement, reach = () => { const [l, t, r, b] = getComputedStyle(root).getPropertyValue('--bones-edges').split(' ').map(v => parseFloat(v) || 0), c = canvas.getBoundingClientRect(); if (size || !c.width || !c.height || !edges && !(l + t + r + b)) return
    edges = [(l - c.left) / c.width, (t - c.top) / c.height, (c.right - innerWidth + r) / c.width, (c.bottom - innerHeight + b) / c.height].map(v => Math.max(0, v)) }
  root.style.setProperty('--bones-edges', ['left', 'top', 'right', 'bottom'].map(s => `env(safe-area-inset-${s},0px)`).join(' ')); reach(); addEventListener('resize', () => { reach(); on.size?.() })




  let AC; const sound = () => { const src = `registerProcessor('bones',class extends AudioWorkletProcessor{constructor(){super();this.q=[];this.o=this.n=this.a=0;const from=p=>{this.to=p;p.onmessage=({ports:[p],data:d})=>{if(p)from(p);else if(Array.isArray(d))[this.c,this.r]=d;else this.q.push(d)};p.postMessage(0)};from(this.port)}process(_,[c]){let n=0;if(this.r){const w=Atomics.load(this.c,1);for(;n<c[0].length&&this.a!==w;n++){const k=(this.a&${RING-1})*2;c[0][n]=this.r[k];(c[1]||c[0])[n]=this.r[k+1];this.a=this.a+1|0}}for(;n<c[0].length&&this.q.length;n++){const b=this.q[0];c[0][n]=b[this.o++];(c[1]||c[0])[n]=b[this.o++];if(this.o>=b.length){this.q.shift();this.o=0}}if(this.c)Atomics.add(this.c,0,n);else if((this.n+=n)>=512||this.n&&!this.q.length){this.to.postMessage(this.n);this.n=0}return true}})`
    speakers.then(() => { AC = new AudioContext({ sampleRate: 48000 }); return AC.audioWorklet.addModule(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))) }).then(() => { const node = new AudioWorkletNode(AC, 'bones', { outputChannelCount: [2] }), tell = () => on.heard?.(AC.state === 'running'); AC.onstatechange = tell; AC.onerror = () => on.heard?.(false); on.sound?.(node.port); tell(); node.connect(AC.destination) }) }

  const wake = () => { if (AC && AC.state !== 'running') AC.resume().catch(() => {}) }; addEventListener('pointerup', wake, true)




  let copy = null; const clip = t => { copy = null; navigator.clipboard?.writeText(t).catch(() => { copy = [t, performance.now()] }) }, again = () => { if (copy && performance.now() - copy[1] < 5000) clip(copy[0]); copy = null }
  for (const n of ['keydown', 'keyup', 'pointerdown', 'pointerup']) addEventListener(n, again, true)
  let wanted = false, finger = matchMedia('(pointer: coarse)').matches || handheld(); const grab = () => { if (wanted && !finger && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}) }

  let locked = false, told = -1e9; const recent = () => performance.now() - told < 300
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && wanted && document.hasFocus() && !recent()) { told = performance.now(); ev(1, 41); ev(2, 41) } })


  const peer = (calls, stun, say) => { let c; try { c = new RTCPeerConnection({ iceServers: stun ? [{ urls: stun }] : [] }) } catch { return null }
      const s = { c, calls, places: 0, theirs: [], send: b => s.w.send(b), load: () => s.w.bufferedAmount, close: () => { s.w.close(); c.close() } }; s.w = c.createDataChannel('bones', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }); s.w.binaryType = 'arraybuffer'
      s.w.onopen = () => { s.open = true; say('state', 1) }; const over = () => { s.open = true; say('state', 2) }; s.w.onclose = s.w.onerror = over; // Whoever answers a letter that people carry waits minutes for the other side. Until it stands a line that "failed" is tried again; whoever asked for it gives it up.
      c.onconnectionstatechange = () => { if (c.connectionState === 'closed' || c.connectionState === 'failed' && s.open) over(); else if (c.connectionState === 'failed') setTimeout(() => { for (const l of s.theirs) s.try?.(l) }, 1000) }
      s.w.onmessage = e => { if (typeof e.data !== 'string') say('data', new Uint8Array(e.data)) }
      c.onicecandidate = e => { const [, , proto, , ip, port, , typ] = (e.candidate?.candidate ?? '').split(' '); if (/^udp$/i.test(proto) && /^(host|srflx)$/.test(typ) && s.places++ < 12) say('place', `${typ[0]} ${ip} ${port}`) }
      s.mine = () => c.setLocalDescription().then(() => { const t = c.localDescription.sdp, f = k => RegExp(`^a=${k}(.*)$`, 'm').exec(t)[1].trim(); say('card', `1 ${f('ice-ufrag:')} ${f('ice-pwd:')} ${f('fingerprint:sha-256 ').replaceAll(':', '').toLowerCase()}`) })
      s.after = calls ? s.mine().catch(over) : Promise.resolve(); s.over = over
      s.meet = t => { const [head, ...places] = t.split('\n'), m = CARD.exec(head)
      const line = l => { const [, k, ip, port] = /^([hs]) ([\w.:-]{1,64}) (\d{1,5})$/.exec(l) ?? []; return k && `candidate:${k === 'h' ? 1 : 2} 1 udp ${k === 'h' ? 2130706431 : 1694498815} ${ip} ${port} typ ${k === 'h' ? 'host' : 'srflx raddr 0.0.0.0 rport 0'}` }
      const add = places.filter(l => !s.theirs.includes(l) && line(l)).slice(0, 12), first = !s.met; s.met = true; s.theirs.push(...add)
      const sdp = ['v=0', 'o=- 1 1 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=mid:0', `a=ice-ufrag:${m[1]}`, `a=ice-pwd:${m[2]}`,
        `a=fingerprint:sha-256 ${m[3].toUpperCase().match(/../g).join(':')}`, `a=setup:${s.calls ? 'active' : 'actpass'}`, 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n')
      if (first) s.after = s.after.then(() => s.c.setRemoteDescription({ type: s.calls ? 'answer' : 'offer', sdp })).then(() => s.calls || s.mine()).catch(s.over)
      s.try = l => s.after = s.after.then(() => s.c.addIceCandidate({ candidate: line(l), sdpMid: '0' })).catch(() => {}); add.forEach(s.try) }; return s }
  const at = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height] }

  if (finger) ev(13)
  const start = () => { started = true; light() }



  let typing = null, asked = false, spot = [0, 0, 1, 20], composing = false; const place = () => { for (const [k, v] of [['left', spot[0]], ['top', spot[1]], ['width', Math.max(spot[2], 1)], ['height', spot[3]]]) typing.style[k] = v + 'px'; typing.style.fontSize = Math.max(spot[3] * .7, 8) + 'px' }
  const compose = (s, at) => { const c = [...s]; ev(17, c.length, Math.min(at ?? c.length, c.length), 0); for (const x of c) ev(18, x.codePointAt(0)) }, say = s => { for (const c of s.replace(/\r\n?|\n/g, ' ')) ev(14, c.codePointAt(0)) }
  const SPACES = ' '.repeat(40), key = k => { ev(1, k); ev(2, k) }, raise = () => { typing.value = SPACES; typing.blur(); typing.focus() }
  const keyboard = on => {
    asked = !!on; if (asked && heard?.writes()) return; if (!asked) return typing && document.activeElement === typing && (typing.blur(), canvas.focus({ preventScroll: true }))
    if (!typing) { typing = document.createElement('input'); for (const a of ['autocomplete', 'autocorrect', 'autocapitalize', 'spellcheck']) typing.setAttribute(a, a === 'spellcheck' ? 'false' : 'off'); typing.setAttribute('aria-label', 'Text'); typing.enterKeyHint = 'done'

      typing.style.cssText = 'position:absolute;left:0;width:100%;height:32px;border:0;padding:0;font-size:16px;opacity:0;pointer-events:none;-webkit-user-select:text;user-select:text'; canvas.after(typing); let was = SPACES
      typing.addEventListener('focus', () => { was = typing.value }); typing.addEventListener('blur', () => { scrollTo(0, 0); if (composing) { composing = false; compose('') } })
      typing.addEventListener('compositionstart', () => { if (!finger) composing = true }); typing.addEventListener('compositionupdate', e => { if (composing) compose(e.data) })
      typing.addEventListener('compositionend', e => { if (!composing) return; composing = false; compose(''); say(e.data); setTimeout(() => { typing.value = was = SPACES }) })
      typing.addEventListener('paste', e => { e.preventDefault(); say((e.clipboardData?.getData('text') ?? '').slice(0, 4000)) })
      typing.addEventListener('input', e => { wake(); if (!finger && (composing || e.isComposing || typing.value === was)) return; const old = [...was], now = [...typing.value]; let k = 0; while (k < old.length && old[k] === now[k]) k++; for (let i = k; i < old.length; i++) key(42); for (const c of now.slice(k)) ev(14, c.codePointAt(0)); was = typing.value
        if (now.length < 8) was = typing.value = SPACES }) }
    if (finger) { typing.style.top = tapped + 'px'; raise() } else { place(); typing.value = SPACES; typing.focus({ preventScroll: true }) } }
  let tapped = 0; canvas.addEventListener('click', e => { tapped = Math.max(e.clientY - 16, 0); if (asked && finger) { typing.style.top = tapped + 'px'; raise() } })


  const mac = /^Mac/.test(navigator.platform) && !navigator.maxTouchPoints, downs = new Set() // an iPad says it is a Mac

  addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && e.code === 'KeyP' && on.watch?.()) e.stopImmediatePropagation() }, true) // measurements: perf.js
  addEventListener('keydown', e => { if (composing || e.isComposing && !finger || e.keyCode === 229 && !finger) return wake(); if (typing && e.target === typing && finger) { if (e.key === 'Enter') { key(40); typing.blur() } if (e.key === 'Enter' || e.key.length === 1 || e.key === 'Backspace' || e.key === 'Unidentified' || e.isComposing) return wake() } wake(); finger = false; const k = HID[e.code]; if (e.repeat) { if (mac && k && k < 224 && !e.metaKey && !downs.has(k)) { downs.add(k); ev(1, k) } return } if (k === 41 && wanted) { if (recent()) return; told = performance.now() } if (k) { ev(1, k); if (e.metaKey && k < 224) ev(2, k); else downs.add(k); if (k >= 40 && k < 83 && !e.metaKey) e.preventDefault() } if ([...e.key].length === 1 && (!e.ctrlKey || e.getModifierState?.('AltGraph')) && !e.metaKey) { ev(14, e.key.codePointAt(0)); if (e.target === typing) e.preventDefault() } else if (typing && e.target === typing && (e.ctrlKey || e.metaKey) && (/^[acxzy]$/i.test(e.key) || e.key > '~' && /^Key[ACXZY]$/.test(e.code))) e.preventDefault() })

  addEventListener('keydown', e => { if (e.code !== 'Escape' && !e.repeat) grab() })

  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); for (const f of e.dataTransfer?.files ?? []) if (f.size < 64 << 20) f.arrayBuffer().then(b => { on.drop?.('dropped/' + f.name, new Uint8Array(b)) }) })
  addEventListener('keyup', e => { if (typing && e.target === typing && finger) return; const k = HID[e.code]; if (!k) return; ev(2, k); downs.delete(k); if (mac && (k === 227 || k === 231)) for (const d of downs) if (d < 224) { ev(2, d); downs.delete(d) } }); addEventListener('blur', () => { held = 0; first = right = false; downs.clear(); on.blur?.(); told = performance.now(); if (started) ev(10); else loosen() })

  const loosen = () => { for (const [down, up] of [[1, 2], [5, 6], [11, 13]]) for (const c of new Set(events.filter(e => e[0] === down).map(e => e[1]))) { const l = events.filter(e => (e[0] === down || e[0] === up) && e[1] === c).pop(); if (l[0] === down) ev(up, c, F(l[2]), F(l[3])) } }



  let held = 0, first = false, right = false; const press = (e, x, y, now = e.buttons) => { if (first !== !!(now & 1)) { first = !first; right = first && mac && e.ctrlKey && !wanted } if (right) now = now & ~1 | 2; for (const [bit, code] of [[1, 1], [4, 2], [2, 3], [8, 4], [16, 5]]) if ((now ^ held) & bit) ev(now & bit ? 5 : 6, code, x, y); held = now }

  let raw = false; const early = () => { if ('onpointerrawupdate' in canvas) { raw = true; canvas.addEventListener('pointerrawupdate', moved) } }
  const moved = e => { const [x, y] = at(e); if (e.pointerType === 'touch') return ev(12, e.pointerId, x, y); finger = false; ev(3, 0, x, y); ev(4, 0, e.movementX, e.movementY); press(e, x, y) }
  canvas.addEventListener('pointermove', e => { if (!raw || !e.isTrusted) moved(e); /* a page's own thumbs send only these */ else if (e.pointerType !== 'touch') press(e, ...at(e)) })
  canvas.addEventListener('pointerdown', e => { wake(); finger = e.pointerType === 'touch'; if (!finger) grab(); else if (locked) { told = performance.now(); document.exitPointerLock(); return } const [x, y] = at(e); if (finger) ev(11, e.pointerId, x, y); else press(e, x, y)

    try { canvas.setPointerCapture?.(e.pointerId) } catch {} })
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { const [x, y] = at(e); if (e.pointerType === 'touch') ev(13, e.pointerId, x, y); else press(e, x, y, n === 'pointerup' ? e.buttons : 0) })

  let spread = 1; const pinch = e => { e.preventDefault(); if (e.type === 'gesturechange' && e.scale > 0) ev(7, 1, 0, Math.log(e.scale / spread) * 10); spread = e.scale || 1 }; if (mac) for (const n of ['gesturestart', 'gesturechange', 'gestureend']) canvas.addEventListener(n, pinch, { passive: false })


  const turn = (d, e, lines) => mac && d && (lines || !(e.deltaX && e.deltaY) && (d % 40 === 0 || Math.abs(d * devicePixelRatio - Math.round(d * devicePixelRatio)) > 1e-4)) ? Math.sign(d) : d / 100
  canvas.addEventListener('wheel', e => { const lines = mac && e.deltaMode; if (mac && e.ctrlKey && !downs.has(224) && !downs.has(228)) ev(7, 1, 0, -e.deltaY / 10); else ev(7, 0, turn(e.deltaX, e, lines), -turn(e.deltaY, e, lines)); e.preventDefault() }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault())
  document.addEventListener('visibilitychange', () => on.hidden?.()); addEventListener('focus', () => on.focus?.())

  let left = false; addEventListener('pagehide', () => { left = !!on.leave?.() }); addEventListener('pageshow', e => { if (e.persisted && left) location.reload() })


  const framing = () => { if (top === self) return ''; try { parent.document; return null } catch { const u = navigator.userAgentData; return u?.brands.some(b => b.brand === 'Chromium' && +b.version >= (u.mobile ? 146 : 137)) ? '?framed' : null } }
  const isolate = () => { if (!THREADS || globalThis.crossOriginIsolated) return; const how = framing(); if (how === null) return
    try { const sw = navigator.serviceWorker; sw?.getRegistration().then(r => r || sw.register('./isolate.js' + how)).catch(() => {}) } catch { } }

  let pulse = null, padded = false; const pads = () => padded ? Array.from(navigator.getGamepads?.() ?? []) : []; addEventListener('gamepadconnected', () => { padded = true; on.pad?.() }); try { padded = !!navigator.getGamepads?.().some(g => g) } catch { }
  let heard = null; const tell = t => (heard ??= reader(canvas, ev, { finger: () => finger, field: () => typing, wake })).tell(t)
  const own = k => 'bones:' + location.pathname + ':' + k




  const made = new Map(), compile = url => { let m = made.get(url); if (!m) { const early = globalThis.bonesGame; let got; if (early?.url === url) { delete globalThis.bonesGame; got = early.got } else got = fetch(url); m = compiled(url, !apple() || !helpers(params) ? got : got.then(r => { m.copy = r.clone().arrayBuffer().catch(() => {}); return r })); m.catch(() => made.delete(url)); made.set(url, m) } return m }

  let lit = false, over = false; const light = async () => { if (lit || over || document.hidden) return; lit = true; try { const l = await navigator.wakeLock.request('screen'); if (over) l.release(); else l.onrelease = () => { lit = false }; dark = () => l.release() } catch { lit = false } }; let dark = () => {}
  document.addEventListener('visibilitychange', light); addEventListener('pointerup', light, { once: true }) // a browser may want a touch before it
  return { on, events, home, params, own, room, edges: () => edges, light, dark: () => { over = true; dark() }, early, start, sound, peer, keyboard, tell, isolate, base: document.baseURI, origin: performance.timeOrigin, hidden: () => document.hidden, limit: n => { widest = n }, cap: n => { cap = n }, title: t => { document.title = t },
    capture: on => { wanted = on; if (on) grab(); else document.exitPointerLock?.() }, pads,
    typing_at: (x, y, w, h) => { const r = canvas.getBoundingClientRect(); spot = [x * r.width / W, y * r.height / H, w * r.width / W, h * r.height / H]; if (typing && !finger) place() },

    beat: go => { if (go === !!pulse) return; if (!go) { pulse.terminate(); pulse = null; return } const u = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })); pulse = new Worker(u); pulse.onmessage = () => { URL.revokeObjectURL(u); on.beat?.() } },
    stow: clerk(), clip, save: (name, bytes) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes])); a.download = name; a.click() },
    kept: k => localStorage.getItem(own(k)), keep: (k, t) => localStorage.setItem(own(k), t), fetch: (url, how) => fetch(url, how), compile }
}





const LOST = 'bones~lost ', anew = (q, k = 'bones~anew ', why = 'the GPU went away before the first picture', again = Infinity) => { try { k += location.pathname; if (['BONES_HEADLESS', 'BONES_FRAMES', 'BONES_LINK', 'BONES_SCRIPT'].some(k => q.has(k)) || Date.now() - sessionStorage[k] < again) return false; sessionStorage[k] = Date.now(); if (!sessionStorage[k]) return false } catch { return false }
  console.warn(`[bones] ${why}: the page loads itself once more`); location.reload(); return true }

export async function boot(wasmUrl, canvas, told = m => console.error(m), ready = null) { const stopped = (m, lost) => { if (!(lost === 'start' ? anew(page.params) : lost && anew(page.params, LOST, 'the GPU went away', 600000))) { page.dark(); told(m) } }, page = face(canvas); page.told = (...a) => ready?.(...a); page.compile(wasmUrl); const state = await hire(wasmUrl, canvas, stopped, page) ?? await play(wasmUrl, canvas, stopped, page); if (NO_LINK) state.noLink = NO_LINK; return state }





const drawsAside = params => !!navigator.userAgentData || params.get('BONES_WORKER') === '1'
const hire = async (wasmUrl, canvas, stopped, page) => {
  const { params, on, events } = page; if (params.get('BONES_WORKER') === '0' || params.get('gpu') === 'software' || params.get('BONES_GPU') === 'none' || !(navigator.gpu && params.get('gpu') !== 'webgl2' || drawsAside(params)) || !canvas.transferControlToOffscreen || typeof Worker === 'undefined') return


  if (params.get('BONES_WORKER') !== '1' && apple()) { console.info("[bones] on the page's own thread: this browser draws more evenly there"); return }


  const begun = globalThis.bonesHand, src = begun?.src ?? URL.createObjectURL(new Blob([`const q=[];onmessage=e=>q.push(e);import(${JSON.stringify(import.meta.url)}).then(m=>{m.serve();q.forEach(e=>onmessage(e))}).catch(e=>postMessage(['cannot',String(e)]))`], { type: 'text/javascript' })), does = {}, lines = new Map(), asked = [], heard = []; let w, bell, listen, size = page.room(); const post = (m, give = []) => w.postMessage(m, give)

  const last = globalThis.crossOriginIsolated ? new SharedArrayBuffer(1 << 18) : null
  try {
    delete globalThis.bonesHand; w = begun?.w ?? new Worker(src, { type: 'module' }); const ready = new Promise((yes, no) => { does.ready = yes; does.cannot = (why, tried) => { page.tried = tried; no(Error(why)) }; w.onerror = e => { e.preventDefault(); no(Error(e.message || 'a worker cannot start')) }; bell = setTimeout(no, 5000, Error('the worker does not answer')); does.here = () => { clearTimeout(bell); bell = setTimeout(no, 5000, Error('the worker stopped while it made its helpers')) }; does.crewed = () => { clearTimeout(bell); bell = setTimeout(no, 50000, Error('the worker does not get ready')) } }); ready.then(() => clearTimeout(bell), () => {})
    does.said = (how, words) => console[how](...words) // the page says what the game writes: who listens to the page over the browser's debugging protocol hears no worker

    const hear = d => { if (does[d[0]]) does[d[0]](...d.slice(1)); else heard.push(d) }; listen = () => { for (const d of heard.splice(0)) does[d[0]](...d.slice(1)) }; w.onmessage = ({ data }) => { if (data) heard.length && !['fetch', 'compile', 'ready', 'cannot', 'said'].includes(data[0]) ? heard.push(data) : hear(data) }; for (const e of begun?.q ?? []) if (e.type === 'error') w.onerror(e); else w.onmessage(e)
    const reply = (id, f) => f().then(v => post(['reply', id, v], v.bytes ? [v.bytes] : []), e => post(['reply', id, null, String(e?.message ?? e)]))
    does.fetch = (id, url, how) => reply(id, async () => { const r = await page.fetch(url, how); return { ok: r.ok, bytes: r.ok ? await r.arrayBuffer() : null } }); does.cap = n => { page.cap(n); post(['room', size = page.room()]) }; does.compile = (id, url) => reply(id, async () => page.compile(url))

    addEventListener('storage', e => { const p = page.own(''); if (e.key?.startsWith(p)) post(['other', e.key.slice(p.length), e.newValue]) })
    const kept = []; try { const p = page.own(''); for (const k of Object.keys(localStorage)) if (k.startsWith(p)) kept.push([k.slice(p.length), localStorage.getItem(k)]) } catch { }
    on.hidden = () => post(['hidden', page.hidden()]) // from now on: a worker gets no frames while nobody sees the page
    post(['work', { size, url: wasmUrl, search: params.toString(), home: page.home, base: page.base, kept, hidden: page.hidden(), last, solo, began: performance.timeOrigin, perf: import.meta.resolve?.('./perf.js' + BUILD) }] /* a page's import map does not hold in a worker */); page.limit(await ready)
  } catch (e) { clearTimeout(bell); w?.terminate(); for (const [what, , k, t] of heard) if (what === 'keep' && k === '~early') try { page.keep(k, t) } catch { } /* the page begins in the plain way */ console.info("[bones] on the page's own thread: " + (e?.message || e)); return } finally { URL.revokeObjectURL(src) }
  const state = { frames: 0, count: 0, stood: false, stands: () => state.stood, veil: 0, cover: () => state.veil, said: '', waits: false, crew: 1, talks: false, worker: true, link: null, errors: () => state.count, text: () => state.said, busy: () => state.waits, threads: () => state.crew, picture: () => new Promise(r => { asked.push(r); post(['picture']) }) }

  const measure = async () => { on.watch = null; let n = 0, got = { v: 1, info: {}, load: [], slots: {}, frames: [], long: [] }; const looks = new Map(), look = (what, x) => new Promise(r => { looks.set(++n, r); post(['look', n, what, x]) })
    let files = () => []; const info = i => ({ ...i, dpr: devicePixelRatio }), whole = p => ({ ...p, info: info(p.info), load: [...files(), ...p.load] }); does.seen = (id, v) => { looks.get(id)(v); looks.delete(id) }
    state.perf = () => { const p = got; got = { ...p, frames: [], long: [] }; return whole(p) }
    const first = new Promise(r => { does.perf = p => { got = { ...p, frames: [...got.frames, ...p.frames].slice(-18000), long: [...got.long, ...p.long].slice(-1000) }; r() } })
    const m = await import('./perf.js' + BUILD); files = m.files; await first; if (params.get('BONES_OVERLAY') !== '0') await m.panel({ recent: n => look('recent', n), info: async () => info(await look('info')), all: async () => whole(await look('all')), errors: state.errors, slots: look('slots') }) }
  const line = (id, act, x) => { const l = lines.get(id); if (!l) return; try { l[act](x) } catch { } if (act === 'send') post(['line', id, 'sent', x.length, l.load()]); if (act === 'close') lines.delete(id) }
  const keep = (k, t, n) => { try { page.keep(k, t) } catch { let was; try { was = page.kept(k) } catch { } post(['full', n, was]) } }
  let broke = false; Object.assign(does, { stopped: (...a) => { broke = true; stopped(...a) }, line, news: (frames, count, said, waits, crew, talks, stood, veil) => { Object.assign(state, { frames, count, waits, crew, talks, stood, veil }); if (said !== null) state.said = said }, keep: (n, k, t) => { keep(k, t, n); post(['kept', n]) }, picture: p => asked.shift()(p), link: t => state.link.send(t),
    peer: (id, calls, stun) => { const say = (...a) => post(['line', id, ...a]), l = page.peer(calls, stun, say); if (!l) return say('state', 2); lines.set(id, l)
      l.w.bufferedAmountLowThreshold = 1 << 14; l.w.onbufferedamountlow = () => say('sent', 0, l.load()) }, // a game that found the line full sends nothing, so nothing else would tell it
    shake: (i, kind, how) => { try { const g = page.pads().find(g => g?.index === i), p = kind ? g?.vibrationActuator?.playEffect(kind, how) : g?.hapticActuators?.[0]?.pulse(...how); p?.catch?.(() => {}) } catch { } } })
  for (const k of ['start', 'sound', 'keyboard', 'tell', 'isolate', 'title', 'capture', 'typing_at', 'clip', 'save', 'stow', 'beat', 'told']) does[k] = page[k]

  let batch = null; page.early(); const before = events.splice(0); events.push = e => { if (!batch) { batch = []; queueMicrotask(() => { post(['events', batch]); batch = null }) } batch.push(e) }; for (const e of before) events.push(e)
  on.blur = () => post(['on', 'blur']); on.focus = () => post(['on', 'focus']); on.beat = () => post(['on', 'beat']); on.heard = yes => post(['on', 'heard', yes]); on.drop = (name, b) => post(['on', 'drop', name, b], [b.buffer])
  on.sound = p => { const c = new MessageChannel(); p.postMessage(null, [c.port1]); post(['on', 'sound', c.port2], [c.port2]) } // straight from the worker to the sound, past this thread
  const plain = v => v && [...v], pad = g => g && { index: g.index, id: g.id, connected: g.connected, mapping: g.mapping, axes: [...g.axes], buttons: g.buttons.map(b => ({ value: b.value })), pose: g.pose && { angularVelocity: plain(g.pose.angularVelocity), linearAcceleration: plain(g.pose.linearAcceleration) },
    shakes: g.vibrationActuator?.playEffect ? [...g.vibrationActuator.effects ?? []] : null, pulses: !!g.hapticActuators?.[0]?.pulse }
  let pads = '', asking = 0; let rim = null; const sized = () => { const r = page.room(), e = page.edges(); if (r[0] !== size[0] || r[1] !== size[1]) post(['room', size = r]); if (String(e) !== String(rim)) post(['edges', rim = e]) }
  const watch = () => { let l = []; try { l = page.pads().map(pad) } catch { } const t = l.some(g => g) ? JSON.stringify(l) : ''; if (t !== pads) { pads = t; post(['pads', l]) } asking = t && requestAnimationFrame(watch) } // while there is a gamepad



  on.leave = () => { post(['leave']); const t = performance.now(); if (!last) { if (state.talks && !broke) try { if (page.kept('telemetry_run')) page.keep('telemetry_run', '') } catch { } while (state.talks && performance.now() - t < 100) { } return state.talks }
    const s = new Int32Array(last, 0, 2); while (Atomics.load(s, 0) < 4 && performance.now() - t < 160) { } const talked = !!(Atomics.exchange(s, 0, 0) & 2), all = new Uint8Array(last, 8).slice(0, s[1]); s[1] = 0
    for (let i = 0; i < all.length;) { const [n, id, k] = new Uint32Array(all.buffer, i, 3), b = all.slice(i + 12, i + 12 + n); i += 12 + n + 3 & ~3; if (id) line(id, 'send', b); else { const t = new TextDecoder().decode(b); keep(t.slice(0, k), t.slice(k)) } } return talked || state.talks }
  if (params.has('BONES_LINK')) { const l = { hold: false, fast: false }; state.link = { in: { push: t => post(['link', 'in', t]) }, send: () => {}, get hold() { return l.hold }, set hold(v) { post(['link', 'hold', l.hold = v]) }, get fast() { return l.fast }, set fast(v) { post(['link', 'fast', l.fast = v]) } } }
  listen(); const off = canvas.transferControlToOffscreen(); await new Promise((yes, no) => { does.begun = yes; does.failed = m => no(Error(m)); w.onerror = e => { e.preventDefault(); no(Error(e.message)) }; post(['canvas', off, size, page.hidden(), rim = page.edges()], [off]); on.size = sized; on.pad = () => { if (!asking) watch() }; sized(); on.pad() }); w.onerror = null
  on.watch = () => { measure().catch(e => console.warn('[bones] no measurements: ' + (e.message || e))); post(['on', 'watch']); return true }; if (params.get('BONES_PROFILE') === '1') on.watch(); return state
}

export const serve = () => {
  const calls = new Map(), lines = new Map(), owed = new Map(), on = {}, events = [], post = (m, give = []) => postMessage(m, give); let n = 0, room, edges = null, hidden, pads = [], kept, full = Infinity, staged = false, words = null, state, was = []
  for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = (...a) => post(['said', k, a.map(x => typeof x === 'object' && x ? String(x.stack ?? x) : x)])
  const ask = (name, ...a) => new Promise((yes, no) => { calls.set(++n, [yes, no]); post([name, n, ...a]) })
  const frame = new Promise(r => requestAnimationFrame(() => r(true)))
  const page = { on, events, hidden: () => hidden, room: () => room, edges: () => edges, pads: () => pads, limit: () => {}, compile: url => ask('compile', url), fetch: async (url, how) => { const r = await ask('fetch', url, how && { redirect: how.redirect }); return { ok: r.ok, arrayBuffer: async () => r.bytes } },
    kept: k => kept.get(k) ?? null, keep: (k, t) => { const more = t.length - (kept.get(k)?.length ?? 0); if (more >= full) throw Error('the browser keeps no more'); if (more < 0) full -= more; kept.set(k, t); owed.set(++n, [k, t]); post(['keep', n, k, t]) },
    peer: (calls, stun, say) => { const id = ++n; let going = 0, load = 0; lines.set(id, (k, v, l) => { if (k === 'sent') { going -= v; load = l } else say(k, v) }); post(['peer', id, calls, stun])
      return { send: b => { if (words) return words(id, 0, b); going += b.length; post(['line', id, 'send', b], [b.buffer]) }, load: () => going + load, meet: t => post(['line', id, 'meet', t]), close: () => { lines.delete(id); post(['line', id, 'close']) } } },

    stage: async D => { const c = new OffscreenCanvas(1, 1).getContext(D ? 'webgpu' : 'webgl2'); let most; if (D) { if (!c) throw Error('no WebGPU on an OffscreenCanvas'); c.configure({ device: D, format: 'bgra8unorm', alphaMode: GLASS }); c.unconfigure(); most = D.limits.maxTextureDimension2D }
      else { if (!c || !drawsAside(page.params) || page.tried === BARE || byHand()) throw Error('a worker has no graphics card here'); most = Math.min(c.getParameter(c.MAX_TEXTURE_SIZE), 8192); c.getExtension('WEBGL_lose_context')?.loseContext() }
      if (!hidden && !await Promise.race([frame, new Promise(r => setTimeout(r, 2500))]) && !hidden) throw Error('a worker gets no frames here')
      return new Promise(r => { does.canvas = (c, size, h, e) => { room = size; edges = e; hidden = h; staged = true; r(c) }; post(['ready', most]) }) },
    news: () => { if (!page.state) return; const s = page.state; const now = [s.frames, s.errors(), s.text(), s.busy(), s.threads(), !!on.talks?.(), s.stands(), s.cover()]; if (now.every((v, i) => v === was[i])) return; post(['news', now[0], now[1], now[2] === was[2] ? null : now[2], now[3], now[4], now[5], now[6], now[7]]); was = now } }
  for (const k of ['crewed', 'start', 'sound', 'keyboard', 'tell', 'isolate', 'title', 'capture', 'typing_at', 'clip', 'save', 'beat', 'told']) page[k] = (...a) => post([k, ...a])
  page.stow = job => post(['stow', job], job.put.map(p => p[1]))

  page.source = s => { does.look = (id, what, x) => post(['seen', id, typeof s[what] === 'function' ? s[what](x) : s[what]]); setInterval(() => { const p = page.state?.perf?.(); if (p) post(['perf', p]) }, 250) }
  page.cap = n => { post(['cap', n]); if (!page.params.has('BONES_SIZE')) room = capped(room, n).map(Math.round) } // grows when the page answers
  const does = { reply: (id, v, why) => { const [yes, no] = calls.get(id); calls.delete(id); if (v === null) no(Error(why)); else yes(v) }, on: (name, ...a) => on[name]?.(...a), hidden: h => { hidden = h; on.hidden?.() }, room: r => { room = r }, edges: e => { edges = e }, kept: n => { owed.delete(n) }, // So many letters more were too many: fewer may still fit. What was there before is there still. Nothing fits where the page may not even look.
    full: (n, was) => { const [k, t] = owed.get(n) ?? []; if (was === undefined) full = -Infinity; else if (k) { full = Math.min(full, Math.max(1, t.length - (was?.length ?? 0))); if (kept.get(k) === t) was === null ? kept.delete(k) : kept.set(k, was) } },
    other: (k, t) => { if (t === null) kept.delete(k); else kept.set(k, t) }, line: (id, ...a) => lines.get(id)?.(...a), picture: async () => { const p = await state.picture(); post(['picture', p], [p.rgba.buffer]) }, link: (k, v) => { if (k === 'in') state.link.in.push(v); else state.link[k] = v },
    pads: l => { pads = l.map(g => g && { ...g, vibrationActuator: g.shakes ? { effects: g.shakes, playEffect: (kind, how) => post(['shake', g.index, kind, how]) } : undefined, hapticActuators: g.pulses ? [{ pulse: (...how) => post(['shake', g.index, '', how]) }] : undefined }) },
    work: async o => { solo = o.solo; page.params = new URLSearchParams(o.search); page.home = o.home; page.base = o.base; kept = new Map(o.kept); hidden = o.hidden; room = o.size; page.origin = o.began; page.perf = o.perf; const late = performance.timeOrigin - o.began; does.events = l => { for (const e of l) { e[5] = e[5] - late >>> 0; gather(events, e) } }
      does.leave = async () => { const at = o.last && new Uint8Array(o.last, 8); let i = 0; words = (id, k, b) => { if (!at || i + 16 + b.length > at.length) return; at.set(new Uint8Array(new Uint32Array([b.length, id, k]).buffer), i); at.set(b, i + 12); i += 12 + b.length + 3 & ~3 }
        const talked = on.leave?.(); for (const [k, t] of owed.values()) words(0, k.length, new TextEncoder().encode(k + t)); words = null; const s = at && new Int32Array(o.last, 0, 2), tell = v => { if (s) Atomics.store(s, 0, v + (talked ? 2 : 0)) }; if (s) s[1] = i; tell(1)
        await Promise.all((talked || []).map(w => new Promise(r => { w.addEventListener('close', r); w.close() }))); tell(5) }
      try { state = globalThis.bones = await play(o.url, null, (m, lost) => post(['stopped', m, lost]), page); if (state.link) state.link.send = t => { state.link.fast = false; post(['link', t]) }; post(['begun']) } catch (e) { post([staged ? 'failed' : 'cannot', String(e?.message ?? e), page.tried]) } } }
  onmessage = ({ data: [name, ...a] }) => does[name](...a); post(['here'])
}



const pieces = (() => { const start = { next: [] }, MARK = /\/\/[^\n]*|\/\*|[{};]/g, IN = /\/\*|\*\//g, NAME = /\b(?:fn|struct|var|const|override|alias)\b\s*(?:<[^>]*>)?\s*([A-Za-z_]\w*)/
  const read = (code, at) => { let t = '', from = at, depth = 0, m; MARK.lastIndex = at; while (m = MARK.exec(code)) { const c = m[0], i = m.index
      if (c[0] === '/') { let z = i + c.length; if (c === '/*') { let n = 1, k; IN.lastIndex = z; while (n && (k = IN.exec(code))) n += k[0] === '/*' ? 1 : -1; if (n) return null; z = IN.lastIndex } t += code.slice(from, i) + (c === '/*' ? code.slice(i, z).replace(/[^\n]/g, ' ') : ''); MARK.lastIndex = from = z; continue }
      if (c === '{') depth++; else if (c === '}' ? --depth === 0 : !depth) { t += code.slice(from, i + 1); return { all: code.slice(at, i + 1), t, gap: t.replace(/[^\n]+/g, ''), name: NAME.exec(t)?.[1], entry: /@(vertex|fragment|compute)\b/.test(t), words: new Set(t.match(/[A-Za-z_]\w*/g)), next: [] } } else if (depth < 0) return null } return null }
  return code => { const l = []; let at = 0, last = start; for (;;) { let p = last.next.find(p => code.startsWith(p.all, at)); if (!p) { p = read(code, at); if (!p) break; last.next.push(p) } l.push(p); at += p.all.length; last = p }
    const by = new Map(l.filter(p => p.name).map(p => [p.name, p])), end = code.slice(at); return { l, by, whole: by.size < l.filter(p => p.name).length || !/^\s*(\/\/[^\n]*\s*)*$/.test(end) } } })()
const reached = (code, names, { l, by, whole } = pieces(code)) => { if (whole || names.some(n => !by.get(n)?.entry)) return code
  const live = new Set(l.filter(p => p.entry ? names.includes(p.name) : !p.name && p.t.trim() !== ';')); for (const p of live) for (const w of p.words) { const q = by.get(w); if (q && !q.entry) live.add(q) } return l.map(p => live.has(p) ? p.t : p.gap).join('') }



const larder = (page, step) => { const none = { ready: Promise.resolve(), take: () => -2, put: () => {}, rest: () => {} }, { params } = page
  try { if (!BUILD || params.get('BONES_KEPT') === '0' || params.get('BONES_HEADLESS') === '1' || !globalThis.caches || !/^http/.test(page.base)) return none } catch { return none }
  const dir = new URL('kept/', page.base).href, mine = `bones ${new URL('.', page.base).pathname} `, name = mine + BUILD, have = new Map(), known = new Set(), used = new Set(); let visit = 1, wait = [], going = false, bell
  const ready = (async () => { if (!await caches.has(name)) return; const c = await caches.open(name), r = await c.match(dir + 'index'), x = r && await r.json(); if (!x) return; visit = x.visit + 1
    await Promise.all(Object.entries(x.all).map(async ([k, [n]]) => { const r = await c.match(dir + k), b = r && new Uint8Array(await r.arrayBuffer()); if (b?.length === n && !known.has(k)) { known.add(k); have.set(k, b) } })); step('kept results') })().catch(() => {})
  const soon = () => { if (going) bell ||= setTimeout(() => { bell = 0; try { page.stow({ name, mine, dir, visit, used: [...used], put: wait }) } catch { } wait = [] }, 1000) }

  return { ready, take: (k, room) => { const b = have.get(k); if (!b) return known.has(k) ? -2 : -1; if (room >= b.length) { have.delete(k); used.add(k) } return b },
    put: (k, b) => { if (!b.length) { have.delete(k); known.delete(k); return } if (known.has(k)) return; known.add(k); used.add(k); wait.push([k, b.buffer]); soon() },
    rest: () => { going = true; soon(); setTimeout(() => have.clear(), 120000) } } }

const clerk = () => { let w, owed = 0, broken = false; return job => { if (broken) return; try { if (!w) { const u = URL.createObjectURL(new Blob([`(${stow})()`], { type: 'text/javascript' })); w = new Worker(u); w.onmessage = () => { URL.revokeObjectURL(u); if (!--owed) { w.terminate(); w = null } }; w.onerror = e => { e.preventDefault(); broken = true } }
  owed++; w.postMessage(job, job.put.map(p => p[1])) } catch { broken = true } } }


const stow = () => { const load = async (c, at) => { try { return await (await c.match(at)).json() } catch { } }, weigh = x => Object.values(x.all).reduce((a, [n]) => a + n, 0)
  const work = async ({ name, mine, dir, visit, used, put }) => { const others = []; for (const n of await caches.keys()) if (n.startsWith(mine)) { if (n !== name) await caches.delete(n) } else if (n.startsWith('bones /')) others.push(n)
    const quota = (await navigator.storage?.estimate?.().catch(() => {}))?.quota ?? Infinity, most = Math.min(64 << 20, quota / 10), c = await caches.open(name), x = await load(c, dir + 'index') ?? { visit: 0, all: {} }, there = new Set()
    const lose = async k => { delete x.all[k]; await c.delete(dir + k) }

    for (const r of await c.keys()) { const k = r.url.slice(dir.length); if (k !== 'index') { there.add(k); if (!x.all[k]) await lose(k) } } for (const k in x.all) if (!there.has(k)) delete x.all[k]
    x.visit = Math.max(x.visit, visit); x.when = Date.now(); for (const k of used) if (x.all[k]) x.all[k][1] = x.visit; for (const k in x.all) if (x.visit - x.all[k][1] >= 3) await lose(k)
    try { for (const [k, b] of put) { const n = b.byteLength; if (n > most / 2) continue; if (x.all[k]) await lose(k)
        const old = Object.entries(x.all).filter(e => e[1][1] < x.visit).sort((a, b) => a[1][1] - b[1][1]); if (weigh(x) - weigh({ all: Object.fromEntries(old) }) + n <= most) { for (const [o] of old) if (weigh(x) + n > most) await lose(o)
          await c.put(dir + k, new Response(b)); x.all[k] = [n, x.visit] } } } finally { await c.put(dir + 'index', new Response(JSON.stringify(x))) }
    const all = []; for (const n of others) { const y = await load(await caches.open(n), new URL(n.split(' ')[1] + 'kept/index', dir).href); all.push([y?.when ?? 0, y ? weigh(y) : 0, n]) }
    let sum = weigh(x) + all.reduce((a, e) => a + e[1], 0); for (const [t, n, o] of all.sort((a, b) => a[0] - b[0])) if (!t || sum > Math.min(256 << 20, quota / 5)) { sum -= n; await caches.delete(o) } }
  onmessage = async ({ data }) => { try { await (navigator.locks ? navigator.locks.request('bones kept', () => work(data)) : work(data)) } catch { } postMessage(0) } }

const play = async (wasmUrl, canvas, stopped, page) => {
  const { params, home } = page, mode = params.get('BONES_GPU') // low: only what every browser has. none: no GPU

  const old = ['webgl2', 'software'].includes(params.get('gpu')) || !navigator.gpu; if (mode === 'none') throw Error('This browser has no WebGPU')


  const begun = performance.now(), secs = () => ((performance.now() - begun) / 1000).toFixed(1), steps = new Map(); let starting = true, slow = 0, slowest = ''

  let perf = null; const watch = () => import(page.perf ?? './perf.js' + BUILD).then(m => { perf = m.start({ origin: page.origin, early: [...steps], begun }) }).catch(e => console.warn('[bones] no measurements: ' + (e.message || e))); if (params.get('BONES_PROFILE') === '1') await watch()
  const step = n => { if (starting) { perf?.step(n); steps.delete(n); steps.set(n, secs()) } }, away = () => { if (page.hidden()) step('page hidden') }
  const started = whole => { if (!starting) return; starting = false; lead?.go?.(); if (whole) { remember(); note(); if (chrome()) foretell() } fill(); shelf.rest(); if (secs() > 10) console.info(`[bones] a long start, ${whole ? '' : 'not over after '}${secs()} s: ${[...steps].map(([n, t]) => n + ' ' + t).join(', ')}${slow ? `; longest wait for a pipeline, with those before it, ${(slow / 1000).toFixed(1)} s, ${slowest}` : ''}`) }
  away(); page.on.hidden = away; setTimeout(started, 60000)
  const shelf = larder(page, step)




  let hosted, unhosted; const hosts = new Promise((r, no) => { hosted = r; unhosted = no }), single = () => page.compile(wasmUrl).then(m => { step('game file'); return m })

  const crowd = helpers(params) ? threaded(wasmUrl, hosts, step, page) : null, alone = crowd ? null : single(); page.crewed?.(); hosts.catch(() => {}); alone?.catch(() => {})







  const prime = (D, a) => { if ((a.info?.vendor || 'nvidia') === 'nvidia' && /Linux(?!; Android)/.test(navigator.userAgent)) D.createComputePipeline({ layout: 'auto', compute: { module: D.createShaderModule({ code: `@group(0) @binding(0) var<storage, read_write> n: u32; @compute @workgroup_size(1) fn main() { n = ${Math.random() * 2 ** 32 >>> 0}u; }` }) } }); return D }
  let adapter, offered, D, why, met, ours; const waits = page.stage && !drawsAside(params), other = () => import('./webgl.js' + BUILD), known = new Promise(r => { met = r }), device = new Promise(r => { ours = r }), open = async () => { let D; if (page.tried > 1) other().catch(() => {}); for (let i = page.tried ?? 0; i < (waits ? 3 : 10) && !D && !old; page.tried = ++i) { if (i) await new Promise(r => setTimeout(r, 50 * i)); try { const first = globalThis.bonesCard; delete globalThis.bonesCard; adapter = await within(first ?? navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })); step('adapter'); if (adapter) { offered ??= adapter; met() } if (adapter) D = prime(await within(adapter.requestDevice(needs(adapter, mode))), adapter) } catch (e) { why = e; if (/does not answer/.test(e.message)) { page.tried = 10; break } } if (!D && !i && byHand()) { page.tried = BARE; break } if (!D && i === 1 && !waits) other().catch(() => {}) }

  if (early && offered) { const had = promised(); if (!D || able(D).some((v, i) => i < 16 && v !== had[i])) throw Error('another card than was asked for') }

  if (D) ours(D)
  timed.card = performance.now() - begun; if (page.stage) canvas = await page.stage(D).catch(e => { unhosted(e); throw e })
  const chosen = params.get('gpu') === 'software'; if (!D) D = await other().then(m => m.open(canvas, chosen || page.tried === BARE || byHand(), !!perf)).catch(e => { console.warn('[bones] no WebGL2 either: ' + (e.message || e)) })
  if (!D) { unhosted(Error('no graphics card')); throw Error('This game needs WebGPU. A current Chrome, Edge or Safari has it.', { cause: why }) }
  if (D.software && !chosen) console.info(NO_CARD)
  return D }




  const EARLY = '~early', plainly = BUILD && !old && !mode && !perf && !['BONES_HEADLESS', 'BONES_FRAMES', 'BONES_LINK', 'BONES_SCRIPT', 'BONES_EARLY'].some(k => params.has(k)); const gives = !!navigator.userAgentData && typeof WebAssembly.Suspending === 'function'; let early = false, was = ''

  const timed = { card: 0, start: 0, pipes: 0, at: 0 }, note = () => { if (!plainly || D.webgl) return; const t = was.startsWith(BUILD) ? [BUILD, timed.card, timed.start, timed.pipes].map((v, i) => i ? Math.round(v) : v).join(' ') : BUILD; if (t !== was) try { page.keep(EARLY, t) } catch { } }

  if (plainly && page.tried === undefined) try { was = page.kept(EARLY) ?? ''; const [b, card, start, pipes] = was.split(' '); if (b !== BUILD) was = ''; early = !was ? gives : card !== 'plain' && (gives || !(+start > +card && +pipes > +card)) } catch { }

  const usual = !old && !mode && handheld() && [...params.keys()].every(k => !/^(BONES|KIT)_/.test(k) || /^BONES_(WORKER|THREADS|PROFILE|OVERLAY|SIZE|KEPT)$/.test(k)), newcomer = usual && apple() && !page.kept('~drawn'), listed = FIRST && (newcomer || usual && navigator.userAgentData) ? page.fetch('game.first?v=' + FIRST).then(async r => { if (!r.ok) throw Error('it is not there'); return JSON.parse(await new Response(new Blob([await r.arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip'))).text()) }) : null
  const aides = Array.from({ length: listed && apple() && typeof document !== 'undefined' ? AIDES : 0 }, () => aide(mode, prime)), dismiss = () => { for (const a of aides) a.then(h => h.go(), () => {}) }; for (const a of aides) a.catch(() => {}) // without them the page makes all itself

  const needy = [], card = f => { if (D) f(); else needy.push(f) }, opened = early ? open() : null; opened?.catch(() => {}); if (!early) D = await open().catch(e => { dismiss(); throw e })
  let Q; card(() => { timed.at = performance.now(); Q = D.queue; step('device'); page.limit(D.limits.maxTextureDimension2D) })
  let errs = '', errCount = 0, mem, X, quit = false, cardless = false, parted = false, farewell = () => {}; const noted = new Set()
  const fail = m => { errCount++; if (errs.length < 4000) errs += m + '\n'; console.error('[bones gpu]', m); page.news?.() }
  card(() => { D.addEventListener('uncapturederror', e => fail(e.error.message))
  D.lost.then(e => { quit = cardless = true; fail('the GPU went away: ' + e.message); if (shown) { events.push([10, 0, 0, 0, 0, performance.now() >>> 0]); farewell() } stopped('The GPU was reset. Reload the page to go on.', shown ? 'play' : 'start') })

  D.lacks = why => { if (quit) return; quit = true; stopped(/ does not run in WebGL2: /.test(why) ? 'The graphics driver of this device refused a part of this game, so it cannot be shown here. Newer system software or another browser may help.' : 'This game needs WebGPU, which this browser does not have. A newer browser shows it.') } })


  let turned = false, form = FMT, ctx; card(() => { turned = !D.webgl && navigator.gpu.getPreferredCanvasFormat?.() === 'rgba8unorm'; if (turned) form = FMT.map(f => f?.replace('bgra8', 'rgba8')) })
  const sit = () => { ctx = D.context ?? canvas.getContext('webgpu') }; if (D) sit()




  const laid = new Map(), words = new WeakMap(), lay = entries => { const k = JSON.stringify(entries); let l = laid.get(k); if (!l) { l = D.createBindGroupLayout({ entries }); laid.set(k, l); words.set(l, k) } return l }
  const STAGES = ['vertex', 'fragment', 'compute'], spelled = (layout, d, nth) => JSON.stringify([layout, ...STAGES.map(k => d[k] && [nth(k), d[k].entryPoint, d[k].buffers, d[k].targets, d[k].constants]), d.primitive, d.depthStencil, d.multisample])

  const maker = (D, lay) => { const mods = new Map(), module = code => { let m = mods.get(code); if (!m) mods.set(code, m = D.createShaderModule({ code })); return m }
    return async p => { const d = { layout: D.createPipelineLayout({ bindGroupLayouts: p.layout.map(lay) }) }; for (const k of ['primitive', 'depthStencil', 'multisample']) if (p[k]) d[k] = p[k]; for (const k of STAGES) if (p[k]) { const { text, ...s } = p[k]; d[k] = { ...s, module: module(text) } } return D[p.compute ? 'createComputePipelineAsync' : 'createRenderPipelineAsync'](d) } }

  const REST = 6000, handy = h => { const lays = new Map(), make = maker(h.D, k => { let l = lays.get(k); if (!l) lays.set(k, l = h.D.createBindGroupLayout({ entries: JSON.parse(k) })); return l }), out = new Set(); let bell
    const fall = () => { clearTimeout(bell); h.go(); h.over?.(); for (const no of out) no(); out.clear() }, watch = () => { clearTimeout(bell); bell = setTimeout(fall, out.size ? 4000 : REST) }
    h.idle = watch; h.busy = () => out.size > 0; h.work = p => new Promise((yes, no) => { out.add(no); if (out.size === 1) watch(); make(p).then(() => { if (out.delete(no)) { watch(); yes() } }, () => { if (out.has(no)) fall() }) }) }


  let ally = null; const apart = (d, needed) => { const h = ally, crowd = !h && !needed && lead?.busy?.(); if (!h && !crowd || needed && h.busy() || d.layout === 'auto' || !planned.has(d.layout) || STAGES.some(k => d[k] && tried.has(d[k].module))) return
    const w = { ...d, layout: planned.get(d.layout) }; for (const [k, names] of entries(d)) w[k] = { ...d[k], text: text(d[k].module, names) }; return crowd ? lead.also(w) : h.work(w).catch(() => {}) }

  const tally = [0, 0], count = (more, done) => { tally[1] += more; tally[0] += done; page.told?.(...tally) }
  let lead = null, unlisted = false; const sooner = [], unlist = e => { if (unlisted) return; unlisted = true; lead = null; sooner.length = 0; dismiss(); if (e) console.warn('[bones] game.first is left out: ' + (e.message || e)) }; listed?.catch(unlist); const forward = ({ layouts, texts, lines, pipes, after = [] }) => {
    if (turned) for (const p of [...pipes, ...after]) for (const t of p.fragment?.targets ?? []) if (t) t.format = t.format.replace('bgra8', 'rgba8') // the list has them as the phones of Apple do
    const codes = texts.map(t => t.map(i => lines[i]).join('\n')), read = p => ({ ...p, layout: p.layout.map(i => JSON.stringify(layouts[i])), ...Object.fromEntries(STAGES.filter(k => p[k]).map(k => [k, { ...p[k], text: codes[p[k].text] }])) }), nth = new Map(codes.map((t, i) => [t, i])), all = new Map(), jobs = []; lead = { nth, all }; const asked = new Set(sooner.splice(0).map(key_of)) // the game was quicker than the list

    const kin = new Map(), hang = (j, l) => { const { w } = j, k = JSON.stringify([w.layout, w.vertex, w.fragment, w.compute, w.primitive?.topology, w.depthStencil?.format, w.multisample]), o = aides.length ? kin.get(k) : null; j.twins = []; if (o) o.twins.push(j); else { kin.set(k, j); l.push(j) } }, end = (j, ok) => { j.done(ok); for (const t of j.twins) t.done(ok) }
    for (const p of pipes) { const key = spelled(p.layout.map(i => JSON.stringify(layouts[i])), p, k => p[k].text); if (asked.has(key)) continue; const w = read(p), j = { w, size: (w.compute ?? w.fragment ?? w.vertex).text.length }, made = new Promise((yes, no) => { j.yes = yes; j.no = no }); made.catch(() => {}); j.done = () => finish(j); all.set(key, made); hang(j, jobs); count(j.size, 0); const done = () => count(0, j.size); made.then(done, done) }


    const rests = [], crew = new Set(), lose = j => { all.delete(j.key); j.met() }; if (aides.length) for (const p of after) { const key = spelled(p.layout.map(i => JSON.stringify(layouts[i])), p, k => p[k].text); if (asked.has(key) || all.has(key)) continue; const w = read(p), j = { w, key, size: (w.compute ?? w.fragment ?? w.vertex).text.length, state: 0 }; j.made = new Promise(r => { j.met = r }); if (w.wide) { count(j.size, 0); j.made.then(() => count(0, j.size)) } j.done = ok => { if (ok) { j.state = 2; j.met() } else lose(j) }; all.set(key, j); hang(j, rests) }
    lead.need = j => { const i = rests.indexOf(j), o = i < 0 ? rests.find(o => o.twins.includes(j)) : null; if (i < 0 && !o) return j.made.then(() => { all.delete(j.key); return own(j.w) }); if (o) o.twins.splice(o.twins.indexOf(j), 1) /* what it hangs on waits for the first picture, and that for this one */; else rests.splice(i, 1); all.delete(j.key); const made = new Promise((yes, no) => { j.yes = yes; j.no = no }); j.done = () => finish(j); made.then(j.met, j.met); jobs.push(j); jobs.sort((a, b) => b.size - a.size); deal(); return made } /* a picture waits for it after all: then it is one of the first */; lead.busy = () => rests.length > 0 || crew.size > 0; lead.also = w => new Promise(met => { rests.unshift({ w, size: (w.compute ?? w.fragment ?? w.vertex).text.length, state: 1, wanted: true, twins: [], done: met }); deal() })


    const own = maker(D, k => lay(JSON.parse(k))), finish = j => own(j.w).then(j.yes, j.no); if (!aides.length) { jobs.forEach(finish); return } jobs.sort((a, b) => b.size - a.size)
    const load = h => { let n = 0; for (const j of h.out) n += j.size; return n }; let coming = aides.length, mine = 0, did = false, fell = false, held = !shown; lead.go = () => { held = false; deal() }


    const before = (a, b) => { const x = a.w.fine ? 11 : a.w.wide ?? 10, y = b.w.fine ? 11 : b.w.wide ?? 10; return x !== y ? x < y : x < 10 ? a.size > b.size : !!a.wanted && !b.wanted }
    const deal = () => { for (let h; jobs.length && (h = [...crew].filter(h => h.out.size < 2).sort((a, b) => load(a) - load(b))[0]);) { const j = jobs.shift(), at = h; at.out.add(j); at.work(j.w).then(() => true, () => { fell = true; crew.delete(at) }).then(ok => { at.out.delete(j); did ||= !!ok; end(j, ok); deal() }) }
      if (!held && phone && !quit) for (let n = [...crew].filter(h => !h.out.size).length, q; n-- > 0 && rests.every(j => j.w.fine) && (q = unseen_one()) && !(q.until && rests.length);) hand(q)
      for (const h of crew) if (!held && !h.out.size && rests.length) { const j = rests.splice(rests.indexOf(rests.reduce((a, b) => before(b, a) ? b : a)), 1)[0]; j.state = 1; h.out.add(j); h.work(j.w).then(() => true, () => { fell = true; crew.delete(h) }).then(ok => { h.out.delete(j); did ||= !!ok; end(j, ok); deal(); fill() }) }
      if (!crew.size && !coming) for (const j of rests.splice(0)) end(j)
      if (!held || !rests.length) for (const h of crew) if (!h.out.size) { crew.delete(h); h.over = null; if (ally || quit) h.go(); else { ally = h; h.over = () => { if (ally === h) ally = null }; h.idle() } }
      const alone = !crew.size && !coming; if (alone && fell && !did) poor = true /* none of them could do anything: no other would */; while (jobs.length && (alone || mine < 2)) { mine++; const j = jobs[alone ? 'shift' : 'pop'](); finish(j).then(() => { mine--; for (const t of j.twins) t.done(true); deal() }) } }
    for (const a of aides) a.then(h => { coming--; if (!jobs.length && !rests.length || quit) return h.go(); h.out = new Set(); handy(h); h.over = () => { if (crew.delete(h)) deal() }; crew.add(h); for (const l of [hurry, extra, aside]) for (const q of l) q.at?.(true) /* wanted before the list was there */; deal() }, () => { fell = true; coming--; deal() })
    deal() }
  if (listed) card(() => { D.lost.then(dismiss); if (D.webgl) unlist(); else listed.then(forward).catch(unlist) /* what it had begun by then nobody would finish */ })

  let framed = false; const glass = () => { if (!framed) { framed = true; ctx.configure({ device: D, format: form[5], usage: 0x17, alphaMode: GLASS }) } return ctx } // a SCREEN for one frame
  const T = Array.from({ length: 9 }, () => [null]), free = Array.from({ length: 9 }, () => [])
  const [BUF, TEX, VIEW, SAMP, SHAD, LAY, GRP, PIPE] = [1, 2, 3, 4, 5, 6, 7, 8]

  const SLOT = 0xfffff, gen = Array.from({ length: 9 }, () => [])
  let fated = 0; const put = (k, v) => { const i = fated || (free[k].length ? free[k].pop() : T[k].length); if (i > SLOT) { fail('too many objects of kind ' + k); throw 0 } T[k][i] = v; return i | (gen[k][i] ??= 0) << 20 }
  const get = (k, i) => { i >>>= 0; const s = i & SLOT, v = T[k][s]; if (!v || (gen[k][s] ?? 0) !== i >>> 20) { fail(`bad handle: ${['', 'buffer', 'texture', 'view', 'sampler', 'shader', 'layout', 'group', 'pipeline'][k]} ${i}${i ? ' is gone, or never was' : ', which stands for none: it was not made, or making it failed'}`); throw 0 } return v }
  const safe = (f, bad = 0) => (...a) => { try { return f(...a) } catch (e) { if (e?.halt) throw e; if (e !== 0) fail(String(e)); return bad } }
  const keep = (list, v) => { let i = list.indexOf(null, 1); if (i < 0) i = Math.max(1, list.length); list[i] = v; return i } // tickets start at 1 and are used again



  let had = 0; const set_aside = () => { const n = mem.buffer.byteLength; if (n <= had) return; try { mem.grow(Math.max(256, n >> 19)) } catch { /* as much as there is */ } had = mem.buffer.byteLength }
  const all = end => { if (end > mem.buffer.byteLength) mem.grow(0); set_aside(); return mem.buffer }

  const u8 = (p, n) => typeof p === 'object' ? p : new Uint8Array(all((p >>> 0) + (n >>> 0)), p >>> 0, n >>> 0), u32 = (p, n) => typeof p === 'object' ? p : new Uint32Array(all((p >>> 0) + (n >>> 0) * 4), p >>> 0, n >>> 0), f32 = (p, n) => new Float32Array(all((p >>> 0) + (n >>> 0) * 4), p >>> 0, n >>> 0)

  let shared = false, gpuCopies = false; const own = v => shared ? v.slice() : v, given = v => gpuCopies ? v.slice() : v
  const dec = new TextDecoder(), enc = new TextEncoder(), str = (p, n) => dec.decode(own(u8(p, n))), out = (s, p, n) => { const b = enc.encode(s).subarray(0, n >>> 0); u8(p, n).set(b); return b.length }
  let W = 0, H = 0
  const target = () => { const o = T[TEX][1]; if (o) { send(); o.t.destroy() } const t = D.createTexture({ size: [W, H], format: form[5], usage: 0x17 }); T[TEX][1] = { t, v: t.createView(), turned }; stale = false }





  let stale = false, inside = false, touched = false, holding = false, sure = false, wants = 0, stays = !!D?.webgl || ['BONES_HEADLESS', 'BONES_FRAMES', 'BONES_LINK'].some(k => params.has(k))
  const touch = (clears, free) => { if (touched) return false; touched = inside; if (!clears && (inside || stale)) stays = true; holding = sure = inside && clears && free && !stays && !wants && quiet > 2 && !behind && !late.length; if (!holding) stale = false; return holding }
  const hold = w => { if (!complete(w)) sure = false; turn++; late.push(() => encode(w)) }
  const release = shown => { if (!holding) return; holding = false; const o = T[TEX][1]; stale = shown && sure && !stays; if (stale) { const t = glass().getCurrentTexture(); T[TEX][1] = { t, v: t.createView(), turned } }
    while (late.length) { let r; try { r = late[0]() } catch (e) { if (e !== 0) fail(String(e)) } if (r) { fresh = true; break } late.shift() } T[TEX][1] = o }

  const seers = new Map(), SEEN = 0x80000001, seer = id => { const s = seers.get(id), { v } = T[TEX][1]; if (s.v !== v) { s.v = v; for (const e of s.own) e.resource = v; (T[GRP][id & SLOT] = D.createBindGroup(s)).of = s.of } return get(GRP, id) }
  const events = page.events
  const spread = () => { canvas.width = W; canvas.height = H; target() }, fit = () => { const [w, h] = page.room(); if (w !== W || h !== H) { W = w; H = h; if (ctx) spread(); events.push([8, 0, W, H, 0, 0]) } }
  fit(); const seat = () => { sit(); spread() } // for a game that began before its canvas was there


  const whenBound = make => { let value; return () => value ??= make() }, materialized = x => typeof x === 'function' ? x() : x
  const unmadeTexture = d => ({ pending: true, get t() {
    if (this.gone) throw Error('scene texture used after destruction')
    this.pending = false
    return this.made ??= D.createTexture({ ...d, label: 'scene colour ' + d.size.join('x') })
  } })
  const image = (o, d) => { const make = () => { const t = o.t, v = t.createView(d); seenIn.set(v, t); return v }; return o.pending ? whenBound(make) : make() }
  const namedView = id => { id >>>= 0; if (!id) return undefined; if (id & 0x80000000) { const x = get(TEX, id & 0x7fffffff); return x.v ??= image(x) } return get(VIEW, id) }
  const view = id => materialized(namedView(id))
  const tied = (d, screen) => {
    const make = () => d.soft.length ? waiting(d) : D.createBindGroup(d)
    if (!d.entries.some(e => typeof e.resource === 'function')) return make()
    const fill = () => { for (const e of d.entries) e.resource = materialized(e.resource); return make() }
    return screen ? fill() : whenBound(fill)
  }


  const sheaf = [], post = E => { sheaf.push(E.finish()) }, send = () => { if (sheaf.length) Q.submit(sheaf.splice(0)); const f = sent; sent = null; f?.() }; let sent = null

  const ms = new Float32Array(65); let ts = false, qs, qres, qmap, qbusy = false, qused = new Set(), qnow = new Set()
  card(() => { ts = D.features.has('timestamp-query'); if (ts) { qs = D.createQuerySet({ type: 'timestamp', count: 128 }); qres = D.createBuffer({ size: 1024, usage: 0x204 }); qmap = D.createBuffer({ size: 1024, usage: 9 }) } })





  let resting = false, wake = 0, asked = true, nap = 40, top = 0; const stir = () => { nap = 40; wake = 0 }

  const busy = (t, used) => { let sum = 0n, at = 0n; for (const [a, b] of [...used].map(k => [t[k * 2], t[k * 2 + 1]]).sort((p, q) => p[0] < q[0] ? -1 : 1)) if (b > at && b > a) { sum += b - (a > at ? a : at); at = b } return sum }
  const readTimers = () => { if (resting) { resting = qbusy || !asked || performance.now() < wake; return } if (late.length) return; const used = qused, now = qnow; qnow = new Set(); if (!used.size || qbusy) return; qbusy = true; qused = new Set(); resting = !D.webgl; asked = !!perf; wake = performance.now() + nap * (1 + Math.random())
    sent = () => Q.onSubmittedWorkDone().then(() => { const E = D.createCommandEncoder(); E.resolveQuerySet(qs, 0, 128, qres, 0); E.copyBufferToBuffer(qres, 0, qmap, 0, 1024); Q.submit([E.finish()]); return mapped(qmap) }).then(() => { const t = new BigUint64Array(qmap.getMappedRange()); for (const k of used) ms[k] = Number(t[k * 2 + 1] - t[k * 2]) / 1e6; const all = ms[64] = Number(busy(t, now)) / 1e6; if (all > top * 1.15 || all < top * .5) { top = all; nap = 40 } else { top = Math.max(top * .97, all); nap = Math.min(nap * 2, 640) } qmap.unmap(); qbusy = false }, () => { qbusy = false }) }




  const late = []; let turn = 0
  const born = o => { o.born = turn; return o }, after = o => late.length && !above && o.born !== turn
  const flush = async () => { while (late.length && !quit) { let w; try { w = late[0]() } catch (e) { if (e !== 0) fail(String(e)) } if (w) await w; else late.shift() } }


  const inked = new WeakSet(), reinked = (id, E) => { const b = get(BUF, id); if (!inked.has(b)) return b; const n = D.createBuffer({ size: b.size, usage: b.usage }), own = E ?? D.createCommandEncoder(); n.born = b.born; own.copyBufferToBuffer(b, 0, n, 0, b.size); T[BUF][id & SLOT] = n; if (E) doomed.push(b); else { post(own); send(); b.destroy() } return n }
  const writeBuf = (id, off, bytes) => { const b = get(BUF, id), n = bytes.length & ~3; if (after(b)) { const c = bytes.slice(); late.push(() => { putBuf(reinked(id), off, c, n) }) } else putBuf(reinked(id), off, given(bytes), n) }
  const putBuf = (b, off, bytes, n) => { send(); if (n) Q.writeBuffer(b, off >>> 0, bytes, 0, n); if (bytes.length > n) { const t = new Uint8Array(4); t.set(bytes.subarray(n)); Q.writeBuffer(b, (off >>> 0) + n, t) } }
  const writeTex = (id, r, bytes) => { if (id === 1) touch(false); const o = get(TEX, id), go = bytes => { send(); if (o.turned) { bytes = bytes.slice(); for (let i = 0; i + 2 < bytes.length; i += 4) { const b = bytes[i]; bytes[i] = bytes[i + 2]; bytes[i + 2] = b } } Q.writeTexture({ texture: o.t, mipLevel: r[0], origin: [r[1], r[2], r[3]] }, bytes, { bytesPerRow: r[7], rowsPerImage: r[8] }, [r[4], r[5], r[6]]) }; if (after(o)) { const c = bytes.slice(); late.push(() => go(c)) } else go(given(bytes)) }
  const planned = new WeakMap(), stage = l => { if (!l.length) return 'auto'; const all = l.map(i => get(LAY, i)), p = D.createPipelineLayout({ bindGroupLayouts: all }); planned.set(p, all.map(l => words.get(l))); return p }




  let fresh = false, behind = false, due = false, calm

  const next = new Set(), soonest = f => { const g = t => { if (next.delete(g)) f(t) }; next.add(g); requestAnimationFrame(g) }

  let missed = 0

  const answer = () => { const a = Q.onSubmittedWorkDone(); if (D.webgl || !/Firefox\//.test(navigator.userAgent)) return a; const ask = setInterval(() => Q.submit([]), 4), over = () => clearInterval(ask); return a.then(over, over) }
  const settled = async () => { do { await flush(); fresh = false; send(); await answer(); step('graphics card done') } while (late.length && !quit) }
  const settle = () => { fresh = false; behind = true; ahead = heap = 0; calm = new Promise(r => { const go = () => { above = false; qnow = new Set(); if (!quit) show(); soonest(t => { behind = false; r(); if (t && t === missed) round(t) }) }; settled().then(go, go) }) }



  const onward = page.stage && navigator.userAgentData && !old ? r => r() : soonest

  let pictures = 0, last = 0, ran = false, novel = false, owed = false; const hang = () => { let hung = false; const news = novel; novel = due = false; pictures++; late.push(() => { if (hung) return; hung = true; owed ||= news; if (--pictures && performance.now() - last < 200) return
    if (!owed) { due = true; show(); last = performance.now(); state.frames++; page.news?.(); return } owed = false; coming = true; const put = () => new Promise(r => { if (!quit) { due = true; show(); last = performance.now(); state.frames++; page.news?.() } onward(r) }); send(); return answer().then(put, () => {}) }) }








  let loads = false, above = false



  const socks = [], talks = () => socks.some(s => s)   // up here: a game may ask `built` before the rest of the host is made
  let loose = ['BONES_SCRIPT', 'BONES_FRAMES', 'BONES_LINK'].some(k => params.has(k)), moved = 0; const blind = () => { if (loose || talks()) return false; if (shown) return cover() === 1; moved ||= performance.now(); return !(loose = performance.now() - moved > 30000) }
  let made = false, short = false, quiet = 0, ahead = 0, heap = 0, lacking = 0, shown = false, coming = false; const soon = () => !shown && (coming || pictures > 0 && lacking <= 6)



  const parts = code => { const l = []; let open = null; for (const m of code.matchAll(/^[ \t]*\/\/#([a-z]+)[ \t]*\r?$/gm)) if (m[1] === 'end') { if (open) l.push([open[1], open.index, m.index]); open = null } else if (m[1] !== 'later') open = m; return l }
  const joined = new Set(), joined_at = new Map(), wholes = new WeakMap(); let asks = 0; const part = (name, calm) => { vowed.add(name); if (!starting && !learnt.has(name)) { learnt.add(name); remember() } if (!joined.has(name)) { if (!calm) gentle.delete(name); joined.add(name); joined_at.set(name, performance.now()); asks++; unpack() } }



  const vowed = new Set(), spared = new Set(); let going = false; const likely = (name, yes) => { if (yes && !joined.has(name) && past[2]?.has(name)) { spared.add(name); gentle.add(name) } if (yes ? joined.has(name) || spared.has(name) : going && !chrome() || vowed.has(name) || !joined.delete(name)) return; if (yes) joined.add(name); else { spared.add(name); gentle.add(name) } asks++; unpack(); if (!yes) weigh?.() }; let weigh = null

  const learnt = new Set(), foretell = () => setTimeout(() => { for (const n of past[3] ?? []) if (n && !joined.has(n)) { gentle.add(n); joined.add(n); joined_at.set(n, performance.now()); asks++; unpack() } }, 1000)

  const leaner = (was, now) => { const w = was.split(';').map(l => l.split(',')), n = now.split(';').map(l => l.split(',')); return n.every((l, i) => l.every(k => !k || w[i].includes(k)) && w[i].every(k => l.includes(k) || spared.has(k) && !joined.has(k))) }

  const gentle = new Set(), gently = name => { if (!joined.has(name)) gentle.add(name); part(name, true) }, waited = names => names.split(/[;,]/).filter(n => n && !gentle.has(n)).join()


  const there = name => { let all = true; const young = !(performance.now() - joined_at.get(name) > 1000); for (const q of twins.values()) if (q.p && q.again && q.takes(name)) { if (q.asks !== asks && young) q.again(); if (!q.p || q.next) all = false } return all }


  const wished = new Set(), early_wish = new Set() /* asked before the card was there, by number */; let full = 0, broad = false /* some shader is `//#wide` */, bald = false /* the picture lacks one of them */
  const lacks_wide = () => { if (bald) return true; for (const q of wished) if (q.wide < Infinity && !q.p && !q.bad && q.holds) return true; return false }, filled = () => { for (const id of early_wish) { const q = T[PIPE][id & SLOT]; if (q) wished.add(q) } early_wish.clear(); for (const q of wished) if (q.p || q.bad || !q.holds) wished.delete(q); full = lacks_wide() ? 0 : full + 1 }



  const led = ['HEADLESS', 'SCRIPT', 'FRAMES', 'LINK', 'RECORD', 'EPISODE', 'SHOT', 'FILM', 'WHOLE'].some(k => params.has('BONES_' + k)), COVER = 6500; let veil = 0
  const cover = () => { if (veil > 1) return veil; if (!shown) { if (page.state?.stands()) veil = 3 /* it went before, over a loading screen of the game's own */; return veil } if (led || D?.webgl) return veil = 3; if (!veil) { if (broad && lacks_wide()) { veil = 1; full = 0 } else if (page.state?.stands()) veil = 3; return veil }
    const t = performance.now() - stood; if (t > COVER || full > 2 && (apple() || !short || t > 1900)) veil = 2; return veil }
  const made_now = q => { rouse(q); if (q.again && q.asks !== asks) q.again(); if (q.p || q.bad) return true; if (!shown || veil < 2 && q.wide < Infinity) wished.add(q); if (q.start && !q.asked && !hurry.includes(q)) { for (const l of [extra, aside, spare, idle]) { const i = l.indexOf(q); if (i >= 0) l.splice(i, 1) } hurry.push(q); q.at?.(true); queueMicrotask(fill) } return false }


  let gown = '', gowns = 0, gown_of = []; const WEARS = 'fn bones_light(surface', dress = text => { if (text === gown) return; gown = text; gown_of = [...text.matchAll(/^fn (bones_\w+)\(/gm)].map(m => m[1]); gowns++; if (text) joined.add('ink'); else joined.delete('ink'); asks++; unpack() }
  const dressed = code => gown && code.includes(WEARS) ? gown_of.reduce((t, f) => t.replace(`fn ${f}(`, `fn ${f}_true(`), code) + '\n' + gown : code
  const cut = (code, all = parts(code)) => { let t = '', at = 0; for (const [name, a, z] of all) if (!joined.has(name)) { t += code.slice(at, a) + code.slice(a, z).replace(/[^\n]/g, ' '); at = z } return { code: t + code.slice(at) } }


  const counted = code => { for (const [, S, inside] of code.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*@builtin\((?:instance|vertex)_index\)[^}]*)\}/g)) { const own = [...inside.matchAll(/@builtin\((?:instance|vertex)_index\)\s*(\w+)/g)]
    code = code.replace(new RegExp(`(@vertex\\s+fn\\s+\\w+\\s*\\([^{]*?\\b)(\\w+)(\\s*:\\s*${S}\\b[^{]*\\{)`, 'g'), (_, a, v, z) => `${a}${v}_${z} var ${v} = ${v}_; ${own.map(([, i]) => `${v}.${i} = ${v}_.${i};`).join(' ')}`) } return code }





  const wides = new WeakMap(), wide = d => STAGES.reduce((n, k) => Math.min(n, d[k] && wides.get(d[k].module) || Infinity), Infinity)
  const laters = new WeakMap(), later = s => { const l = s && laters.get(s.module); return l && (!l.names[0] || l.names.includes(s.entryPoint)) ? l.pipes : null }


  const texts = new Map(), layouts = new Map(), twins = new Map(); let marks = 0; const named = o => o.mark ??= ++marks
  const shader = text => { let m = texts.get(text); if (!m) { m = module(text); m.text = text; m.holds = 0; texts.set(text, m) } m.holds++; return m }, unhold = m => { if (!--m.holds) texts.delete(m.text) }
  const module = code => { if (!D?.webgl) code = counted(code); const all = parts(code), names = [...new Set(all.map(p => p[0]))], worn = code.includes(WEARS), has = () => names.filter(n => joined.has(n)).join() + (worn && gown ? ',@' + gowns : ''), m = worn && gown ? cut(dressed(code)) : cut(code, all), first = has(), l = /^\/\/#later(.*)$/m.exec(code); if (worn || names.length) wholes.set(m, { code, has, first, names }); if (l) laters.set(m, { names: l[1].trim().split(/\s+/), pipes: [] }); const far = /^\/\/#wide (\d)$/m.exec(code); if (far) wides.set(m, +far[1]); return m }

  const read = m => m.made ??= D.createShaderModule({ code: m.code })

  const watched = m => { if (!m.made) { D.pushErrorScope('validation'); read(m); D.popErrorScope() } return m.made }

  const text = (m, names) => { if (tried.has(m)) return m.code; const k = names.join(' '), all = m.texts ??= new Map(); if (!all.has(k)) all.set(k, reached(m.code, names, m.pieces ??= pieces(m.code))); return all.get(k) }
  const share = (m, names) => { if (tried.has(m)) return watched(m); const k = names.join(' '), all = m.shares ??= new Map(); if (!all.has(k)) all.set(k, D.createShaderModule({ code: text(m, names) })); return all.get(k) }
  const entries = d => STAGES.filter(k => d[k]).map((k, _, on) => [k, on.filter(j => d[j].module === d[k].module).map(j => d[j].entryPoint)])
  const real = d => { going = true; const e = { ...d }; for (const [k, names] of entries(d)) e[k] = { ...d[k], module: share(d[k].module, names) }; return e }

  const key_of = d => { const by = new Map(entries(d)); return spelled(planned.get(d.layout), d, k => tried.has(d[k].module) ? -1 : lead.nth.get(text(d[k].module, by.get(k))) ?? -1) }
  const early_one = (d, needed) => { if (!listed || unlisted || d.layout === 'auto') return; if (!lead) { sooner.push(d); return } if (!lead.all.size) return; const key = key_of(d), p = lead.all.get(key); if (!p) return; going = true
    if (p.w) { if (!p.state && needed) return lead.need(p); return p.made.then(() => { lead.all.delete(key); return D[d.compute ? 'createComputePipelineAsync' : 'createRenderPipelineAsync'](real(d)) }) } lead.all.delete(key); return p }

  const same = (a, b) => entries(a).every(([k, names]) => a[k].module === b[k].module || !tried.has(a[k].module) && text(a[k].module, names) === text(b[k].module, names))

  const letters = d => entries(d).reduce((n, [k, names]) => n + text(d[k].module, names).length, 0)
  const whole = s => { const w = wholes.get(s.module), has = w?.has(); if (!w || has === w.first) return s; if (w.with !== has) { w.with = has; w.module = cut(dressed(w.code)); for (const l of [laters, wides]) if (l.has(s.module)) l.set(w.module, l.get(s.module)); if (tried.has(s.module)) tried.set(w.module, tried.get(s.module)) } return { ...s, module: w.module } }


  const build = (q, d, make, soon) => { const last = q.last = later(d.fragment ?? d.compute ?? d.vertex); if (last && !q.off && !last.includes(q)) last.push(q); if ((q.wide = wide(d)) < Infinity) { d.wide = q.wide; broad = true } if (q.until) d.fine = 1 /* something plainer stands in for it */; if (last) d.late = 1 /* a picture does without it: for tools/wasm/stage.mjs */; fresh = made = true; q.ahead = 0; q.being = null /* a frame may still make the old one */; q.spelt = undefined; q.apart = () => apart(d); q.at = wanted => { const j = !q.ahead && listed && lead?.all.size ? lead.all.get(q.spelt ??= key_of(d)) : 0; if (j?.w && wanted) j.wanted = true; return !j ? q.ahead : j.w ? Math.max(1, j.state) : 2 }; const now = q.now = () => q.p ??= D[make](real(d)); q.p = undefined; q.asked = false; if (d.layout === 'auto') { q.now(); q.done?.(); return }
    q.wait = new Promise(r => { const before = q.done, done = q.done = () => { before?.(); r() }
      const size = starting && (!lead || q.wide < Infinity && !aides.length) ? STAGES.reduce((n, k) => n + (d[k]?.module.code.length ?? 0), 0) : 0; if (size) count(size, 0); q.start = () => { q.start = null; making++; d.needed = q.needed && !q.last /* for tools/wasm/stage.mjs; a browser does not look at it */; const t = performance.now(); (early_one(d, q.needed) ?? (q.ahead === 2 ? undefined : q.being ? q.being.then(() => D[soon](real(d))) : apart(d, q.needed)?.then(() => D[soon](real(d)))) ?? D[soon](real(d))).then(p => { if (q.now === now) q.p ??= p }, () => { if (q.now === now) { loose = true; if (q.from.some(m => tried.has(m))) q.bad = true; else q.now() } }).then(() => { making--; seen = moved = performance.now(); if (size) count(0, size); if (starting) { step('pipelines'); timed.pipes = seen - timed.at; if (seen - t > slow) { slow = seen - t; slowest = d.compute?.entryPoint ?? d.vertex.entryPoint + ' ' + (d.fragment?.entryPoint ?? '') } } done(); fill() }) } }); q.quick = !!d.compute; q.size = () => letters(d); q.name = called(d); if (!q.off) (q.calm ? swaps : last || q.until ? idle : starting && past[0]?.has(q.name) ? first : starting && past[1]?.has(q.name) ? extra : spare).push(q); if (queues()) queueMicrotask(fill); else fill() } // there what this frame needs goes first



  const DRAWN = '~drawn', called = d => STAGES.filter(k => d[k]).map(k => d[k].module.code.length + d[k].entryPoint + (d[k].targets ?? []).map(t => t.format)).join(), past = [null, null, null, null], drawn = [new Set(), new Set()]; let told = ''

  try { told = page.kept(DRAWN) ?? ''; if (told) told.split('|').forEach((l, i) => { past[i] = new Set(l.split(' ')) }) } catch { }
  card(() => { if (D.webgl) past.fill(null) })

  let without = null; const remember = () => { without ??= [...spared].filter(n => !joined.has(n)); const t = [...drawn, without, new Set([...past[3] ?? [], ...learnt].filter(n => n))].map(l => [...l].join(' ')).join('|'); if (!D.webgl && drawn[0].size && t !== told) try { page.keep(DRAWN, told = t) } catch { } }

  const stands_on = (q, on) => { for (; q; q = q.until) if (q === on) return true; return false }

  const lend = (q, until) => { if (q.until || stands_on(until, q)) return; q.until = until; until.holds++; if (q.made) q.made.fine = 1
    if (q.start && !q.asked) for (const l of [first, extra, spare]) { const i = l.indexOf(q); if (i >= 0) { l.splice(i, 1); idle.push(q) } } if (q.one && until.d) lend(q.one, solo(until)) }
  const pipeline = (...a) => put(PIPE, pipe(...a)), pipe = (key, of, make, soon, until, scene) => { const twin = twins.get(key); if (twin) { if (until && queues()) lend(twin, until); twin.holds++; return twin }
    const d = of(), q = { key, until, scene, off: scene && ones, d: d.multisample?.count > 1 ? d : null, holds: 1, from: STAGES.filter(k => d[k]).map(k => d[k].module) }; if (until) until.holds++ /* its game may give it back: see `leave` */; const parts = STAGES.filter(k => d[k] && wholes.has(d[k].module)), has = () => parts.map(k => wholes.get(d[k].module).has()).join(';')
    const all = () => { const now = has(), was = q.has; q.asks = asks; if (was === now) return; q.has = now; const e = { ...d, ...Object.fromEntries(parts.map(k => [k, whole(d[k])])) }, old = q.made; q.made = e; if (old && !q.next && !gown && was.includes('@') === now.includes('@') && same(old, e)) return; q.next = null
      if (!(was !== undefined && !q.start && leaner(was, now)) && (!q.p || starting || waited(was) !== waited(now)) || params.get('BONES_WHOLE') === '1') return build(q, e, make, soon)
      const next = q.next = { key, holds: 1, from: q.from, over: () => q.next !== next, calm: !starting && chrome() }; const calm = [fresh, made]; build(next, e, make, soon); [fresh, made] = calm; want(next, 1).then(() => { if (q.next === next && next.p) { q.p = next.p; q.next = null; unpack() } }) }; all(); if (parts.length) { q.again = all; q.old = () => has() !== q.has; q.takes = name => parts.some(k => wholes.get(d[k].module).names.includes(name)) } for (const m of q.from) m.holds++; twins.set(key, q); return q }



  let ones = false; const bared = m => shader(m.text.replace(/\/\/#single[ \t]*\r?$([^]*?)\/\/#end[ \t]*\r?$/gm, '$1'))
  const solo = q => { if (q.one) return q.one; const { d } = q, own = STAGES.filter(k => d[k]).map(k => [k, { ...d[k], module: bared(d[k].module) }]); q.one = pipe(q.key + ';one', () => ({ ...d, ...Object.fromEntries(own), multisample: { count: 1 } }), 'createRenderPipeline', 'createRenderPipelineAsync', q.until?.d ? solo(q.until) : undefined); for (const [, s] of own) unhold(s.module); return q.one }


  const lone = (w, i) => { const n = w[i], id = w[n ? i + 1 : i + 1 + n * 8], x = !id ? null : id & 0x80000000 ? T[TEX][id & SLOT] : T[VIEW][id & SLOT]; return !!x && (x.pending || typeof x === 'function' || (id & 0x80000000 ? x.t : seenIn.get(x))?.sampleCount === 1) }

  const rouse = q => { if (!q.off) return; q.off = false; if (q.last && !q.last.includes(q)) q.last.push(q); if (q.start) { (q.last || q.until ? idle : spare).push(q); queueMicrotask(fill) } }

  const fewer = on => { const loose = starting && !shown; if (loose && on === ones) return true; ones = on; let all = true; for (const q of [...twins.values()]) if (q.d) { if (!on) rouse(q); else if (!q.scene && !q.used) continue; const to = on ? solo(q) : q; if (!loose && (on ? q : q.one)?.used) { if (to.again && to.asks !== asks) to.again(); if (!to.p && !to.bad) { all = false; want(to, 1) } } } return all }


  let veiled = false


  const first = [], hurry = [], extra = [], aside = [], spare = [], idle = [], swaps = [], crew = Math.min(16, 2 * (navigator.hardwareConcurrency || 8)), chrome = () => !!navigator.userAgentData && !old, queues = () => (apple() || /Firefox\//.test(navigator.userAgent)) && !old, bare = () => params.get('BONES_WHOLE') !== '1' && (chrome() || queues() && (apple() || !starting) || !!D?.side && !starting); let making = 0, seen = performance.now(), breath = 0
  const want = (q, without) => { rouse(q); if (!q.asked) { q.asked = true; q.at?.(true); if (!without) { q.needed = true; if (starting) drawn[+shown].add(q.name); lacking++; q.wait.then(() => { if (!--lacking && queues() && breath < Infinity) breathe(150); queueMicrotask(fill) }) } if (q.start) { q.along = without === true && roomy() && !past[0] && !D.webgl; if (!q.calm) (without === 2 ? aside : without ? extra : first).push(q); queueMicrotask(fill) } } return q.wait }



  let patience = false, stood = 0; setTimeout(() => { patience = true; fill() }, 2000)





  const breathe = ms => { const end = breath = performance.now() + ms; setTimeout(() => { if (breath === end) breath = 0; fill() }, ms) }
  const calmly = () => { const from = performance.now(), alone = phone && !poor && !starting && !ally && !lead?.busy?.(); if (lacking || starting && !(shown && bare()) || from < breath && (veil !== 1 || breath === Infinity)) return; let q, quick = false; const busy = lead?.busy?.(); if (veil === 1) for (const l of [hurry, extra, aside]) q ??= pluck(l, q => q.wide < Infinity && q.at() !== 1); for (const l of [hurry, extra, aside]) { if (busy) for (const q of l) if (q.start && !q.at()) { hand(q) } q ??= pluck(l, q => q.at() !== 1 && !(alone && q.at() !== 2)) } /* what a frame has or will have soon waits for it */ if (!q) { const i = spare.findIndex(q => q.quick && (busy || phone && !poor ? q.at() === 2 : q.at() !== 1)); if (i >= 0) { q = spare.splice(i, 1)[0]; quick = true } else if (!(q = pluck(spare, q => q.at() === 2) ?? pluck(idle, q => q.at() === 2))) { leisure(); return } }
    breath = Infinity; const had = q.at() === 2; q.wait.then(() => { const took = performance.now() - from; breathe(veil === 1 ? 0 /* nobody sees the pictures: no rest, and what fills them first */ : ally || had ? 30 : quick ? 4 * took : Math.max(150, took)) }); return q }



  const phone = typeof document !== 'undefined' && !old && !mode && apple() && handheld(); let leisured = false, poor = false
  const hand = q => { q.ahead = 1 /* first, for what follows looks for the next one */; const p = q.apart(); if (!p) { q.ahead = 2 /* one that only the page can make */; return } const being = q.being = p.then(() => { if (q.being === being) { q.ahead = 2; q.being = null } fill() }) }
  const aged = () => [...twins.values()].filter(q => !q.used && q.old?.()) /* a part has joined since, and nothing was drawn with it: what the page has or would make is in vain */
  const unseen_one = () => { for (const q of aged()) q.again(); let best; for (const l of [spare, idle]) for (const q of l) if (q.start && !q.at() && (!best || (!q.until === !best.until ? q.size() < best.size() : !q.until))) best = q; return best /* the shortest, and last what something plainer stands in for */ }
  const leisure = async () => { if (starting || !phone || poor || quit || lead?.busy?.()) return
    const next = () => { for (const l of [hurry, extra, aside]) for (const q of l) if (q.start && !q.at()) return q; return unseen_one() }, waits = () => [hurry, extra, aside].some(l => l.some(q => q.start && !q.at())); if (leisured) { if (waits()) woken?.(); return } if (!waits() && !next() && !aged().length) return; leisured = true
    if (!waits() && !ally) await new Promise(r => { woken = r; setTimeout(r, 1000) }); if (!ally) try { const h = await aide(mode, prime); if (quit || ally) h.go(); else { handy(h); ally = h; h.over = () => { if (ally === h) ally = null }; h.idle() } } catch { poor = true; leisured = false; fill(); return /* no second card to be had: as before */ }
    for (let q; ally && !quit && (q = next());) { const h = ally; hand(q); await q.being; if (ally !== h) { poor = true; break } /* it failed, and would again */ } leisured = false; if (poor) fill() }; let woken = null


  const forget = q => { if (q.asked || !q.start) return; q.start = null; for (const l of [first, hurry, extra, aside, spare, idle, swaps, q.last ?? []]) for (let i; (i = l.indexOf(q)) >= 0;) l.splice(i, 1) }




  const mac = () => navigator.userAgentData?.platform === 'macOS', roomy = () => !mac() && !navigator.userAgentData?.mobile && (navigator.hardwareConcurrency || 0) >= 8


  const pluck = (l, f) => { const i = l.findIndex(f); if (i >= 0) return l.splice(i, 1)[0] }, small = () => { for (const l of [extra, aside, spare]) { const q = pluck(l, q => q.quick && q.start && q.size() < 20000); if (q) return q } }
  const beside = () => (making < 6 ? hurry.shift() : undefined) ?? (mac() ? lacking && making < 6 ? small() : undefined : pluck(extra, q => q.along))



  const few = () => mac() ? 1 : starting ? 4 : 2; let rested = 0

  const renew = () => { let q; while ((q = swaps.shift())?.over()) { const i = q.last?.indexOf(q) ?? -1; if (i >= 0) q.last.splice(i, 1) } return q }

  const rest = () => { if (queues()) return calmly(); if (!chrome()) return D.side && !starting && (lacking || making > 1) ? undefined : hurry.shift() ?? extra.shift() ?? aside.shift() ?? spare.shift() ?? idle.shift()
    const from = performance.now(), before = starting && !shown; if (before && (lacking || !patience)) return beside(); if (lacking || making >= few() || from < rested) return
    const q = hurry.shift() ?? extra.shift() ?? renew() ?? ((before ? aside.length : from - stood > 700) ? (mac() ? small() : undefined) ?? aside.shift() ?? spare.shift() ?? (starting ? undefined : idle.shift()) : undefined)
    if (mac() && q?.start) q.wait.then(() => { const took = performance.now() - from; if (took < 8) return; const n = Math.max(16, took / 2); rested = performance.now() + n; setTimeout(fill, n + 1) }); return q }

  const most = mac() ? 10 : Infinity

  const fill = () => { if (first.length > 1 && chrome()) { const by = new Map(first.map(q => [q, q.size()])); first.sort((a, b) => by.get(b) - by.get(a)) } while (chrome() ? making < most : making < crew + (performance.now() - seen) / 25) { const q = first.shift() ?? rest(); if (!q) return; q.start?.() } }



  const rush = () => { if (!chrome()) return fill(); if (!starting || past[0] || !spare.length && !extra.length && !aside.length || performance.now() - seen < 100) return; if (making >= most) return; for (let q; making < most && (q = extra.shift() ?? aside.shift() ?? spare.shift());) q.start?.(); Q.submit([]) }

  const mapped = b => b.mapAsync(1).then(() => calm)








  const flown = [], lately = []; let eager = false, cost = 0, ended = 0, went = 0, soonAt = 0, clump = 0, alike = 0
  const dear = () => cost >= 8, retake = () => { if (!eager || quit) return; eager = false; if (dear()) round(performance.now()) }
  const landed = () => {
    const now = performance.now(), took = now - Math.max(flown.shift(), ended); ended = now
    if (took < .5 && alike) lately[lately.length - 1] = (clump += took) / ++alike; else { lately.push(clump = took); alike = 1; if (lately.length > 5) lately.shift() }
    cost = [...lately].sort((a, b) => a - b)[lately.length - 1 >> 1]; retake()
  }
  const fly = () => { if (D.webgl) return; flown.push(performance.now()); answer().then(landed, landed) }
  const crowded = () => {
    const now = performance.now(), n = flown.length; clearTimeout(soonAt); if (!n) return false
    if (starting && !lately.length) return eager = n > 1
    if (!dear()) return eager = n > 2 && now - flown[0] > 40
    const ms = n > 2 ? 46 : (n < 2 ? went + cost * .75 : Math.max(ended, flown[0]) + cost * 1.1) - now; if (!(ms > .3)) return false
    soonAt = setTimeout(retake, Math.min(ms, 46)); return eager = true
  }
  const show = (cover = loads) => { if (!due) return; due = false; if (!cover) D.showed?.() /* for tools/wasm/stage.mjs; a browser's card has none */; soonest(() => { if (cover) coming = false; else if (!shown) { shown = true; lead?.go?.(); stood = performance.now(); setTimeout(fill, 710) } fill() }); step(steps.has('first picture') ? 'last picture' : 'first picture'); if (!stale) { const E = D.createCommandEncoder(); E.copyTextureToTexture({ texture: T[TEX][1].t }, { texture: glass().getCurrentTexture() }, [W, H]); post(E) } send(); fly() }
  let fence = null, refusals = 0, again = 0; const way = new Map


  const DEVICE = /(^|\/)(con|prn|aux|nul|conin\$|conout\$|(com|lpt)[0-9¹²³]) *(\.[^/]*)?(\/|$)/i, address = n => new URL(n, page.base).href
  const below = (name, root) => { const rest = name.slice(root.length); if (!name.startsWith(root) || /^($|[ /])|[\x00-\x1f\x7f\\:%?#]|\.\.|\/\//.test(rest) || DEVICE.test(rest)) return false; try { return address(name).startsWith(address(root || '.')) } catch { return false } }
  let trying = 0; const reads = [], files = [], ready = new Map(), over = new Map(), drops = [], tried = new WeakMap(), link = params.has('BONES_LINK') ? { in: [], send: () => {}, fast: false, hold: false } : null


  const kept = [], needed = new Set(); let asides = 0
  const need = w => { const take = o => { if (o && !needed.has(o)) { needed.add(o); o.of?.forEach(take) } }; for (let i = 0; i < w.length; i += 1 + (w[i] === 3 ? 3 + w[i + 3] : sizes[w[i]])) if (w[i] === 2) take(get(PIPE, w[i + 1])); else if (w[i] === 3) take(get(GRP, w[i + 2])); else if (w[i] > 14) for (const id of w.subarray(i + 1, i + 1 + sizes[w[i]])) for (const k of [BUF, TEX]) take(T[k][id & SLOT]) }



  const SPILL = 2e6, hoards = () => apple() && !old; const frail = hoards(); let spilt = 0, trace; const sweep = n => { if (!n || !trace?.deref()) return; try { new WebAssembly.Memory({ initial: 1 }) } catch { } setTimeout(sweep, 50, n - 1) }
  const spill = t => { const was = spilt; spilt += t.width * t.height * t.depthOrArrayLayers; if (was < SPILL && spilt >= SPILL) setTimeout(() => { spilt = 0; sweep(12) }, 100) } // so many pixels are worth it

  const leave = q => { if (--q.holds) return; twins.delete(q.key); q.from.forEach(unhold); forget(q); if (q.one) leave(q.one); if (q.until) leave(q.until) }
  const drop = (k, id) => { const v = get(k, id); if (needed.has(v)) { kept.push(() => drop(k, id)); return } unpack(); if (k === BUF || k === TEX) send(); if (k === BUF) v.destroy(); if (k === TEX) { if (v.pending) v.gone = true; else { if (hoards()) spill(v.t); v.t.destroy() } } if (k === GRP) { if (hoards()) trace = new WeakRef(v); seers.delete(id); writers.delete(id) } if (k === SHAD) unhold(v); if (k === PIPE) leave(v); const s = id & SLOT; T[k][s] = null; gen[k][s] = (gen[k][s] + 1) & 0x7ff; free[k].push(s) }




  const packs = new Map(), PACK = 12, WORTH = 400, sizes = [0, 0, 1, 0, 4, 3, 6, 4, 4, 5, 2, 2, 0, 1, 3, 2, 5, 12, 12, 13, 3], packing = !!globalThis.GPUDevice?.prototype.createRenderBundleEncoder && !old && !!navigator.userAgentData && params.get('BONES_BUNDLES') !== '0'; let clock = 0
  const unpack = () => { if (packs.size) packs.clear() }

  let mark = 0, calls = 0; const body = (w, i) => { let h = 7, n = 0; while (i < w.length && w[i] !== 12) { const op = w[i], e = i + 1 + (op === 3 ? 3 + w[i + 3] : sizes[op]); if (op < 2 || op > 11 || op === 6 || op === 7 || op === 3 && seers.has(w[i + 2])) return 0; for (; i < e; i++) h = Math.imul(h ^ w[i], 0x9e3779b1) + (h >>> 15) | 0; n++ } mark = h; calls = n; return n < PACK ? 0 : i }

  const seenIn = new WeakMap(), kindOf = id => id & 0x80000000 ? get(TEX, id & 0x7fffffff).t : seenIn.get(view(id))
  const shape = (w, from, n) => { const z = from + n * 8, c = Array.from({ length: n }, (_, k) => kindOf(w[from + k * 8])), d = w[z] ? kindOf(w[z]) : undefined; return { colorFormats: c.map(t => t.format), depthStencilFormat: d?.format, sampleCount: (c[0] ?? d).sampleCount, depthReadOnly: !!w[z + 4] } }

  const complete = w => { let one = 0; for (let i = 0; i < w.length;) { const op = w[i]; let q = op === 2 ? get(PIPE, w[i + 1]) : null; if (op === 1) one = i + 1; else if (op === 13) one = 0; if (q?.d && one && lone(w, one)) q = solo(q); if (q && (!q.p || q.again && q.asks !== asks)) return false; i += 1 + (op === 1 ? 7 + 8 * w[i + 1] : op === 3 ? 3 + w[i + 3] : sizes[op]) } return true }

  const foresee = w => { let one = 0; for (let i = 0; i < w.length;) { const op = w[i]; if (op === 1) one = i + 1; else if (op === 13) one = 0; if (op === 2) { let q = T[PIPE][w[i + 1] & SLOT]; if (q?.d && one && lone(w, one)) q = solo(q); if (q?.again && q.asks !== asks) q.again(); while (q && !q.p && q.until) q = q.until; if (q && !q.p && !q.bad && !(q.last && bare())) want(q) } i += 1 + (op === 1 ? 7 + 8 * w[i + 1] : op === 3 ? 3 + w[i + 3] : sizes[op]) } }
  const equal = (w, i, v) => { for (let k = 0; k < v.length; k++) if (w[i + k] !== v[k]) return false; return true }

  let mill = null; const swap = (E, { buffer, offset, bytesPerRow: row, rowsPerImage: rows }, t, [w, h, n], out) => { const wide = Math.ceil(w / 64) * 256, size = wide * h * n; if (!(mill?.size >= size)) {
      const pipe = mill?.pipe ?? D.createComputePipeline({ layout: 'auto', compute: { module: D.createShaderModule({ code: '@group(0) @binding(0) var<storage, read_write> b: array<u32>; @compute @workgroup_size(64) fn turn(@builtin(global_invocation_id) i: vec3u, @builtin(num_workgroups) n: vec3u) { let k = i.x + i.y * n.x * 64u; let v = b[k]; b[k] = (v & 0xff00ff00u) | ((v & 0xffu) << 16u) | ((v >> 16u) & 0xffu); }' }) } })
      const b = D.createBuffer({ size, usage: 0x8c }); mill = { size, pipe, b, g: D.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: b } }] }) } }
    const ours = { buffer: mill.b, bytesPerRow: wide, rowsPerImage: h }, whole = row === wide && rows === h, lines = f => { for (let i = 0; i < (whole ? 1 : h * n); i++) f(i * wide, offset + (Math.floor(i / h) * rows + i % h) * row, whole ? size - wide + w * 4 : w * 4) }
    if (out) E.copyTextureToBuffer(t, ours, [w, h, n]); else lines((a, b, k) => E.copyBufferToBuffer(buffer, b, mill.b, a, k))
    const P = E.beginComputePass(); P.setPipeline(mill.pipe); P.setBindGroup(0, mill.g); P.dispatchWorkgroups(wide / 256, h * n); P.end()
    if (out) lines((a, b, k) => E.copyBufferToBuffer(mill.b, a, buffer, b, k)); else E.copyBufferToTexture(ours, t, [w, h, n]) }



  const writes = new WeakSet(), writers = new Set(), storing = (w, i) => { for (; i < w.length && w[i] !== 12; i += 1 + (w[i] === 3 ? 3 + w[i + 3] : sizes[w[i]])) if (w[i] === 3 && writers.has(w[i + 2])) return true; return false }
  const follows = (w, a, i) => !perf && w[i] === 1 && w[a] === 1 && w[i + 1] === 1 && w[i + 2] === w[a + 1] && !w[a + 2] && !w[i + 3] && !w[i + 4] && !!w[a + 4] && !!w[i + 5] && !w[a + 9] && !w[i + 10] && !(writers.size && (storing(w, a + 15) || storing(w, i + 16)))



  let TILED = 0; card(() => { TILED = !D.webgl && globalThis.GPUTextureUsage?.TRANSIENT_ATTACHMENT }); const doomed = [], remake = (o, soft) => { doomed.push(o.t); o.soft = soft; o.v = undefined; o.t = D.createTexture(soft ? { ...o.plain, usage: 0x10 | TILED } : o.plain) }
  const firm = o => { o.asked = clock; if (o.soft) { remake(o, false); o.calm *= 2 } }, loosen = o => { if (!o.soft && clock - o.asked > o.calm) { remake(o, true); packs.clear() } }
  const waiting = d => ({ d, of: [], made: null }), bound = g => { if (!g.d) return g; for (const e of g.d.soft) firm(e.o); if (!g.made || g.d.soft.some((e, i) => e.o.t !== g.of[i])) { g.of = g.d.soft.map(e => e.o.t); for (const e of g.d.soft) e.entry.resource = e.o.v ??= e.o.t.createView(); g.made = D.createBindGroup(g.d) } return g.made }

  const judge = (w, i) => { const n = w[i]; for (let k = 0, a = i + 1; k < n; k++, a += 8) { if (!(w[a] & 0x80000000) || w[a] === SEEN) continue; const o = get(TEX, w[a] & 0x7fffffff); if (o.plain) if (w[a + 2] && !w[a + 3]) loosen(o); else firm(o) } }







  const tooled = params.get('BONES_WHOLE') === '1' || ['BONES_HEADLESS', 'BONES_FRAMES', 'BONES_LINK', 'BONES_SCRIPT'].some(k => params.has(k)), canvases = new WeakMap(); let rounds = 0, troop = null
  const enlist = (q, equal, late) => { if (starting && !late || tooled || q.from.some(m => m.drawn)) return; if (troop?.at !== rounds) troop = { at: rounds, asked: new Set(), first: 0, open: false }; q.troop = troop; if (equal) troop.open = true }
  const absent = (q, at) => { const t = q.troop; if (!t || t.open || q.used) return false; t.asked.add(q); t.first ||= at + 1; if (at < t.first || ![...t.asked].every(o => o.p || o.bad)) return true; t.open = true; return false }
  const steady = (id, at) => { const o = id === SEEN ? canvases /* the screen, which is another one in each picture */ : id & 0x80000000 ? T[TEX][id & 0x7fffffff] : T[VIEW][id & SLOT]; if (!o) return false; let c = canvases.get(o); if (!c) canvases.set(o, c = { now: -9, was: -9 }); if (at > c.now) { c.was = c.now; c.now = at } return at - c.was <= 2 }
  const SKIP = { 8: 4, 9: 5, 10: 2, 11: 2, 14: 3, 15: 2 }
  const encode = (w, look, at = rounds) => { if (doomed.length && !sheaf.length) for (const t of doomed.splice(0)) t.destroy(); const wait = [], apart = [], E = D.createCommandEncoder(); let i = 0, P = null, whole = null, pack = null, drawn = false, skip = false, still = false, lacks = false, head = -1, open = null, bounds = false, one = null, calm = false; if (!look && ++clock % 256 === 0) for (const [k, v] of packs) if (clock - v.at > 256) packs.delete(k)
      const x = () => w[i++], tex = id => { if (id === 1 && !look) touch(false); return get(TEX, id) }, tw = s => { if (!ts || look || resting || !s || s > 64) return undefined; qused.add(s - 1); qnow.add(s - 1); return { querySet: qs, beginningOfPassWriteIndex: s * 2 - 2, endOfPassWriteIndex: s * 2 - 1 } }
      while (i < w.length) { const op = x(); if (skip && SKIP[op]) { i += SKIP[op]; if (op > 11) still = true; continue } switch (op) {
        case 1: { drawn = true; skip = lacks = false; const from = head = i; if (!look) for (let k = 0, a = i + 1; k < w[i]; k++, a += 8) if (w[a] === SEEN || w[a + 1] === SEEN) if (touch(w[a] !== SEEN || !!w[a + 2], !wait.length)) { hold(w.slice(from - 1)); w = w.subarray(0, i = from - 1) } if (w.length < from) break; one = null; { const n = w[from]; calm = false; for (let k = 0; k < n; k++) if (steady(w[from + 1 + k * 8], at)) calm = !!w[from + 1 + n * 8] } if (TILED) judge(w, from); const colorAttachments = Array.from({ length: x() }, () => ({ view: view(x()), resolveTarget: view(x()), loadOp: x() ? 'clear' : 'load', storeOp: x() ? 'store' : 'discard', clearValue: [F(x()), F(x()), F(x()), F(x())] })), dv = x(), dl = x(), ds = x(), dc = F(x()), ro = x(), t = x(); P = open ?? E.beginRenderPass({ colorAttachments, depthStencilAttachment: dv ? { view: view(dv), depthReadOnly: !!ro, ...(ro ? {} : { depthLoadOp: dl ? 'clear' : 'load', depthStoreOp: ds ? 'store' : 'discard', depthClearValue: dc }) } : undefined, timestampWrites: tw(t) }); open = null
          const e = packing && D.createRenderBundleEncoder && !look ? body(w, i) : 0; if (e) { const n = w[from], to = [ro]; for (let k = 0; k <= n; k++) to.push(w[from + 1 + k * 8]); for (const v of to) mark = Math.imul(mark ^ v, 0x9e3779b1) + n | 0
            const was = packs.get(mark); if (!was) packs.set(mark, { at: clock, calls, b: null }); else if (was.b) { if (was.w.length === e - i && equal(w, i, was.w) && was.to.length === to.length && equal(to, 0, was.to)) { was.at = clock; P.executeBundles(was.b); i = e } } else if (was.at = clock, (was.calls += calls) > WORTH) { pack = { w: w.slice(i, e), to, b: null, at: clock, calls: 0, mark }; whole = P; P = D.createRenderBundleEncoder(shape(w, from + 1, n)) } } break }
        case 2: { let q = get(PIPE, x()); if (q.d && P && (one ??= lone(w, head))) { const { troop } = q; q = solo(q); q.troop ??= troop } else rouse(q); if (skip = q.bad) break; if (q.again && q.asks !== asks) q.again(); while (!q.p && q.until) { lacks = true; if (queues() && !starting) want(q, 2); q = q.until; if (q.again && q.asks !== asks) q.again() } if (phone && !poor && veil > 1 && calm && q.deep && !q.used && !q.p && !q.troop) enlist(q, q.deep > 1, true); skip = !q.used && (bare() && !!q.last?.some(o => !o.p) || calm && absent(q, at)); if (skip) { made = short = lacks = true; if (q.wide < Infinity) bald = true; for (const o of q.last ?? [q]) if (!o.p) apart.push(o); break } if (!q.used) { q.used = fresh = novel = true; for (const m of q.from) m.drawn = true } if (q.p) P.setPipeline(q.p); else { wait.push(want(q)); skip = !!P.draw /* not with the pipeline before: these words come again */ } break }
        case 3: { const s = x(), id = x(), own = !look && seers.has(id); if (own) touch(false); const item = own ? seer(id) : materialized(get(GRP, id)), g = TILED ? bound(item) : item, n = x(); if (n) P.setBindGroup(s, g, Array.from({ length: n }, x)); else P.setBindGroup(s, g); break }
        case 4: { const s = x(), b = get(BUF, x()), o = x(), n = x(); P.setVertexBuffer(s, b, o, n || undefined); break }
        case 5: { const b = get(BUF, x()), f = x(); if (frail && b.usage === 0x1c) inked.add(b); P.setIndexBuffer(b, f ? 'uint32' : 'uint16', x()); break }
        case 6: bounds = true; P.setViewport(F(x()), F(x()), F(x()), F(x()), F(x()), F(x())); break
        case 7: bounds = true; P.setScissorRect(x(), x(), x(), x()); break
        case 8: P.draw(x(), x(), x(), x()); break
        case 9: P.drawIndexed(x(), x(), x(), x() | 0, x()); break
        case 10: P.drawIndirect(get(BUF, x()), x()); break
        case 11: P.drawIndexedIndirect(get(BUF, x()), x()); break
        case 12: if (whole) { if (!wait.length) { pack.b = [P.finish()]; if (lacks) packs.delete(pack.mark); else packs.set(pack.mark, pack); whole.executeBundles(pack.b) } P = whole; whole = null } if (!look && head >= 0 && !bounds && follows(w, head, i)) open = P; else P.end(); P = null; head = -1; bounds = false; break
        case 13: skip = one = false; P = E.beginComputePass({ timestampWrites: tw(x()) }); break
        case 14: P.dispatchWorkgroups(x(), x(), x()); break
        case 15: P.dispatchWorkgroupsIndirect(get(BUF, x()), x()); break
        case 16: { const a = x(), from = x(), b = reinked(x(), E); E.copyBufferToBuffer(get(BUF, a), from, b, x(), x()); break }
        case 17: { const b = { buffer: get(BUF, x()), offset: x(), bytesPerRow: x(), rowsPerImage: x() }, o = tex(x()), t = { texture: o.t, mipLevel: x(), origin: [x(), x(), x()] }, size = [x(), x(), x()]; if (o.turned) swap(E, b, t, size, false); else E.copyBufferToTexture(b, t, size); break }
        case 18: { const o = tex(x()); heed(o); const t = { texture: o.t, mipLevel: x(), origin: [x(), x(), x()] }, b = { buffer: get(BUF, x()), offset: x(), bytesPerRow: x(), rowsPerImage: x() }, size = [x(), x(), x()]; if (o.turned) swap(E, b, t, size, true); else E.copyTextureToBuffer(t, b, size); break }
        case 19: { const o = tex(x()); heed(o); E.copyTextureToTexture({ texture: o.t, mipLevel: x(), origin: [x(), x(), x()] }, { texture: tex(x()).t, mipLevel: x(), origin: [x(), x(), x()] }, [x(), x(), x()]); break }
        case 20: { const b = get(BUF, x()), o = x(); E.clearBuffer(b, o, x() || undefined); break }
        default: throw Error('submit: bad opcode ' + op) } }
      if (still && (wait.length || drawn)) { for (const q of apart) wait.push(want(q)) } else { const alone = still && !look && !wait.length, all = apart.map(q => want(q, alone ? 2 : true)); if (alone) { const c = w.slice(); asides++; need(c); Promise.all(all).then(() => { if (!quit) { encode(c); send() } }).catch(e => { if (e !== 0) fail(String(e)) }).then(() => { if (!--asides) { needed.clear(); for (const f of kept.splice(0)) f() } }); return } }
      if (wait.length) return Promise.all(wait); if (look) return
      if (w.length) post(E) }

  let plain = 0, covers = 0; const masked = m => { if (m & 256) plain = 1; if (m & 512) covers = 1; return m & 15 }

  let reads_ = 0; const heed = t => { reads_ |= t.heeded }

  const able = d => { const L = d.limits, has = f => +d.features.has(f); return [1, d.webgl ? 0 : has('timestamp-query'), L.maxTextureDimension2D, L.maxStorageBuffersPerShaderStage, Math.min(L.maxStorageBufferBindingSize, 0xffffffff), L.minUniformBufferOffsetAlignment, L.maxComputeInvocationsPerWorkgroup, has('float32-filterable'), has('texture-compression-bc'), L.maxStorageTexturesPerShaderStage, L.maxSampledTexturesPerShaderStage, L.maxColorAttachments, 0, has('texture-compression-astc'), has('texture-compression-etc2'), +!!d.webgl, plain, covers, reads_, +!!d.software, +(params.get('BONES_SHORT') === '1'), +(newcomer && !d.webgl)] }
  const gpu = {
    caps: (p, n) => { const v = able(D); u32(p, n).set(v.slice(0, n)); return v.length },
    error: (p, n) => { const k = out(errs, p, n); errs = ''; return k }, error_count: () => errCount, lost: () => +cardless, card: (p, n) => { let s = ''; try { const g = D.webgl, i = D.adapterInfo ?? adapter?.info; if (g) { s = g.getParameter(g.RENDERER); if (/^WebKit/.test(s)) s = g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) } else s = [i.vendor, i.architecture].filter(v => v).join(' ') } catch { } return out(s ?? '', p, n) }, aside: (p, n) => { const w = u32(p, n), b = w[1] && get(BUF, w[1]), out = D.aside?.(w, b ? b.size : 0); if (b && out?.length) writeBuf(w[1], 0, out); return out ? out.length / 4 : 0 },
    note: (p, n) => { const s = str(p, n); if (/^(without WebGPU |shader refused:)/.test(s) && !noted.has(s)) { noted.add(s); console.info('[bones] ' + s) } return 0 }, heed: (t, what) => { if (!t) reads_ |= what; else get(TEX, t).heeded = what },
    buffer: (size, usage) => (made = true, rush(), put(BUF, born(D.createBuffer({ size: ((size >>> 0) + 3) & ~3, usage })))),
    write_buffer: (b, o, p, n) => writeBuf(b, o, u8(p, n)), write_buffer_f32: (b, o, p, n) => writeBuf(b, o, u8(p, n * 4)), write_buffer_u32: (b, o, p, n) => writeBuf(b, o, u8(p, n * 4)),
    texture: (p, n) => { made = true; rush(); stir(); const d = u32(p, n), plain = { dimension: d[0] === 3 ? '3d' : d[0] === 1 ? '1d' : '2d', size: [d[1], d[2], d[3]], mipLevelCount: d[4], sampleCount: d[5], format: form[d[6]], usage: d[7] }, soft = TILED && d[5] > 1 && d[7] & 0x10 && !(d[7] & ~0x14) && !/depth/.test(plain.format); if (!D.webgl && d[4] > 1 && d[7] === 0x17 && plain.format === 'rgba16float') return put(TEX, born(unmadeTexture(plain))); return put(TEX, born({ ...(soft ? { plain, soft: true, calm: 240, asked: 0 } : {}), t: D.createTexture(soft ? { ...plain, usage: 0x10 | TILED } : plain), turned: turned && (d[6] === 5 || d[6] === 6) })) },
    write_texture: (t, r, rn, p, n) => writeTex(t, [...u32(r, rn)], u8(p, n)), write_texture_f32: (t, r, rn, p, n) => writeTex(t, [...u32(r, rn)], u8(p, n * 4)),
    view: (p, n) => { const d = u32(p, n), r = get(TEX, d[0]); if (r.plain) { firm(r); r.plain = null } heed(r); if (d[0] === 1) stays = true; const v = image(r, { dimension: VD[d[1]], baseMipLevel: d[2], mipLevelCount: d[3] || undefined, baseArrayLayer: d[4], arrayLayerCount: d[5] || undefined, aspect: ['all', 'stencil-only', 'depth-only'][d[6]], format: form[d[7]] }); v.of = [r]; return put(VIEW, v) },
    sampler: (p, n) => { const d = u32(p, n); return put(SAMP, D.createSampler({ addressModeU: WRAP[d[0]], addressModeV: WRAP[d[1]], addressModeW: WRAP[d[2]], magFilter: LN[d[3]], minFilter: LN[d[4]], mipmapFilter: LN[d[5]], compare: CMP[d[6]], maxAnisotropy: d[7] || 1, lodMinClamp: F(d[8]), lodMaxClamp: F(d[9]) })) },
    shader: (p, n) => (fresh = novel = true, put(SHAD, shader(str(p, n)))), more: () => part('more'), part: (p, n) => part(str(p, n)), part_gently: (p, n) => gently(str(p, n)), part_likely: (p, n, yes) => likely(str(p, n), yes), part_there: (p, n) => +there(str(p, n)), ready: id => { if (params.get('BONES_WHOLE') === '1') return 1 /* the picture waits for it, as for what is `later` */; const q = get(PIPE, id); return +made_now(ones && q.scene ? solo(q) : q) }, dress: (p, n) => dress(str(p, n)), single: on => +fewer(!!on),
    try_shader: (p, n) => { const m = shader(str(p, n)), s = { t: null }; watched(m); tried.set(m, s); trying++
      m.made.getCompilationInfo().then(i => { s.t = i.messages.filter(x => x.type === 'error').map(x => `wgsl:${x.lineNum}:${x.linePos} ${x.message}\n${x.lineNum} │ ${(m.code.split('\n')[x.lineNum - 1] ?? '').slice(0, 300)}\n│ ^`).join('\n') }, e => { s.t = String(e) }).then(() => { trying--; page.news?.() }); return put(SHAD, m) },
    shader_state: (id, p, n) => { const m = T[SHAD][id & SLOT], s = m && gen[SHAD][id & SLOT] === id >>> 20 ? tried.get(m) : { t: 'there is no such shader' }; return !s ? 0 : s.t === null ? -1 : out(s.t, p, n) },
    layout: (p, n) => { const e = u32(p, n), entries = [], key = e.join(), known = layouts.get(key); if (known) return put(LAY, known); let drawn = false; for (let i = 0; i < e.length; i += 6) { const [binding, visibility, k, a, b, c] = e.subarray(i, i + 6), x = { binding, visibility }
      if ((k === 1 || k === 5) && visibility & 3) drawn = true; if (k < 3) x.buffer = { type: ['uniform', 'storage', 'read-only-storage'][k], hasDynamicOffset: !!a }; else if (k === 3) x.texture = { sampleType: ['float', 'unfilterable-float', 'depth', 'uint', 'sint'][a], viewDimension: VD[b], multisampled: !!c }; else if (k === 4) x.sampler = { type: ['filtering', 'non-filtering', 'comparison'][a] }; else x.storageTexture = { access: ['write-only', 'read-only', 'read-write'][a], viewDimension: VD[b], format: form[c] }; entries.push(x) } const l = lay(entries); layouts.set(key, l); if (drawn) writes.add(l); return put(LAY, l) },
    pipeline_layout: (p, i) => put(LAY, get(PIPE, p).now().getBindGroupLayout(i)),
    group: (l, p, n) => { const e = u32(p, n), entries = [], own = [], soft = [], of = []; for (let i = 0; i < e.length; i += 5) { const [binding, k, id, offset, size] = e.subarray(i, i + 5), o = k > 1 && id & 0x80000000 ? get(TEX, id & 0x7fffffff) : null; of.push(o ?? (id ? get([BUF, SAMP][k] ?? VIEW, id) : null)); if (k > 1 && id === SEEN) own.push(entries.length); if (o) heed(o); if (o?.plain) { const entry = { binding, resource: null }; soft.push({ o, entry }); entries.push(entry); continue } entries.push({ binding, resource: k === 0 ? { buffer: get(BUF, id), offset, size: size || undefined } : k === 1 ? get(SAMP, id) : namedView(id) }) } const d = { layout: get(LAY, l), entries, soft, of }, item = tied(d, own.length), g = put(GRP, item); item.of = of; if (own.length) seers.set(g, { ...d, own: own.map(i => entries[i]), v: T[TEX][1].v }); if (writes.has(d.layout)) writers.add(g); return g },
    render_pipeline: (p, n, sp, sn) => { const d = u32(p, n); let i = 0; const x = () => d[i++], vs = x(), fs = x(), ls = Array.from({ length: x() }, x), topo = x(), cull = x(), front = x(), df = x(), dw = x(), dc = x(), bias = x() | 0, slope = F(x()), count = x(), a2c = x()
      const from = i, [ve, fe] = str(sp, sn).split(' ')
      const targets = Array.from({ length: x() }, () => ({ format: form[x()], blend: x(), writeMask: masked(x()) })), buffers = Array.from({ length: x() }, () => ({ arrayStride: x(), stepMode: x() ? 'instance' : 'vertex', attributes: Array.from({ length: x() }, () => ({ format: VF[x()], offset: x(), shaderLocation: x() })) }))

      const key = [named(get(SHAD, vs)), fs && named(get(SHAD, fs)), ls.map(l => named(get(LAY, l))), topo, cull, front, df, dw, dc, bias, slope, count, a2c, d.slice(from, i), ve, fe].join(';'), until = i < d.length ? get(PIPE, x()) : null
      const known = twins.has(key), q = pipe(key, () => ({ layout: stage(ls), vertex: { module: get(SHAD, vs), entryPoint: ve, buffers }, fragment: fs ? { module: get(SHAD, fs), entryPoint: fe, get targets() { return targets.map(t => ({ ...t, blend: BLEND[t.blend === 10 && !gown ? 8 : t.blend] })) } } : undefined, primitive: { topology: ['triangle-list', 'triangle-strip', 'line-list', 'line-strip', 'point-list'][topo], cullMode: ['none', 'back', 'front'][cull], frontFace: front ? 'cw' : 'ccw' }, depthStencil: df ? { format: form[df], depthWriteEnabled: !!dw, depthCompare: CMP[dc] || 'always', depthBias: bias, depthBiasSlopeScale: slope } : undefined, multisample: { count, alphaToCoverageEnabled: !!(a2c & 1) } }), 'createRenderPipeline', 'createRenderPipelineAsync', until, count > 1 && !!(a2c & 2)); if (q.off) solo(q); q.deep = !df ? 0 : CMP[dc] === 'equal' ? 2 : 1; if (!known && df) enlist(q, q.deep > 1); return put(PIPE, q) },
    compute_pipeline: (s, lp, ln, p, n) => { const ls = [...u32(lp, ln)], m = get(SHAD, s), entryPoint = str(p, n); return pipeline([named(m), ls.map(l => named(get(LAY, l))), entryPoint].join(';'), () => ({ layout: stage(ls), compute: { module: m, entryPoint } }), 'createComputePipeline', 'createComputePipelineAsync') },
    destroy: (k, id) => { if (k === TEX && id === 1) return; if (late.length) { get(k, id); late.push(() => { drop(k, id) }) } else drop(k, id) },
    submit: (ptr, len) => { const w = u32(ptr, len), before = errCount; if (holding) hold(w.slice()); else if (encode(w, late.length && !above) || late.length && !holding && !above) { const c = w.slice(); fresh = true; turn++; const at = rounds; late.push(() => encode(c, false, at)) } return errCount === before ? 0 : -1 },
    timings: (p, n) => { asked = true; if (D.webgl) { f32(p, n).fill(0); return 0 } f32(p, n).set(ms.subarray(0, Math.min(n, 65))); return +ts },
    read: (b, off, size) => { size = ((size >>> 0) + 3) & ~3; get(BUF, b); const r = { s: 0 }, go = () => { const m = D.createBuffer({ size, usage: 9 }), E = D.createCommandEncoder(); E.copyBufferToBuffer(get(BUF, b), off >>> 0, m, 0, size); post(E); send(); r.m = m; mapped(m).then(() => { r.b = new Uint8Array(m.getMappedRange()).slice(); r.s = 1 }).catch(() => { r.s = -1 }) }; if (late.length) { turn++; late.push(go) } else go(); return keep(reads, r) },
    read_poll: (t, _wait, p, n) => { const r = reads[t]; if (!r) return -1; if (!r.s) return 0; if (r.s === 1) u8(p, n).set(r.b.subarray(0, n >>> 0)); r.m.destroy(); reads[t] = null; return r.s }
  }


  let node, pushed = 0, posted = 0, sounding = false, heard = false; const isolated = globalThis.crossOriginIsolated, played = new Int32Array(isolated ? new SharedArrayBuffer(8) : 2), ring = isolated && new Float32Array(new SharedArrayBuffer(RING * 8))
  const push = b => { const n = b.length >> 1, now = Atomics.load(played, 0); if (!ring || (posted - now | 0) > 0 || (pushed - now | 0) + n > RING) { b = b.slice(); node.postMessage(b, [b.buffer]); pushed += n; posted = pushed; return }
    const at = played[1] & RING - 1, k = Math.min(n, RING - at) * 2; ring.set(b.subarray(0, k), at * 2); ring.set(b.subarray(k), 0); Atomics.add(played, 1, n); pushed += n }


  const pads = Array.from({ length: 8 }, () => ({ key: '', at: -1, now: null, map: null, calm: 0, stamp: 0 })); let stamps = 0, gone = false
  const look = () => { let l; try { l = page.pads().filter(g => g && g.connected !== false) } catch { l = [] } if (!l.length && !stamps) return
    for (const s of pads) { s.now = l.find(g => g.index === s.at && g.id === s.key) ?? null; if (!s.now) { s.at = -1; s.map = null } }
    for (const g of l) { if (pads.some(s => s.now === g)) continue; const free = f => pads.find(s => !s.now && f(s)), s = free(s => s.key === g.id) ?? (pads.some(s => s.now) ? free(s => !s.key) : pads[0]) ?? free(() => true); if (s) Object.assign(s, { key: g.id, at: g.index, now: g, map: null, calm: 0, stamp: ++stamps }) } }
  const raw = g => [...g.axes, ...g.buttons.map(b => b.value)].slice(0, 96), clamp = (x, a, b) => Math.min(Math.max(x, a), b)
  const pick = (v, m, k) => { const hat = m[0] >= 1000, x = v[Math.trunc(m[0] % 1000)]; if (!(m[0] >= 0 && m[0] < 2000) || x === undefined) return 0; if (hat) { const d = Math.abs(x - m[2]); return +(x < 1.1 && Math.min(d, 16 / 7 - d) < .4) } const w = m[2] - m[1]; return Math.abs(w) > .01 ? clamp((x - m[1]) / w || 0, k < 4 ? -1 : 0, 1) : 0 }

  const shake = (i, strongMagnitude, weakMagnitude, leftTrigger, rightTrigger, ms) => { const g = pads[i]?.now, a = g?.vibrationActuator, [lo, hi, lt, rt] = [strongMagnitude, weakMagnitude, leftTrigger, rightTrigger].map(x => clamp(x || 0, 0, 1)), duration = Math.min(ms, 5000); if (gone && lo + hi + lt + rt > 0) return
    try { const p = a?.playEffect ? lt + rt > 0 && a.effects?.includes('trigger-rumble') ? a.playEffect('trigger-rumble', { duration, strongMagnitude: lo, weakMagnitude: hi, leftTrigger: lt, rightTrigger: rt }) : a.playEffect('dual-rumble', { duration, strongMagnitude: lo, weakMagnitude: hi }) : g?.hapticActuators?.[0]?.pulse?.(Math.max(lo, hi), duration); p?.catch?.(() => {}) } catch {} }
  const still = () => { for (let i = 0; i < 8; i++) if (pads[i].now) shake(i, 0, 0, 0, 0, 1) }
  page.on.blur = () => { still(); gone = true }; page.on.focus = () => { gone = false }; page.on.sound = p => { p.onmessage = e => { if (e.data) return Atomics.add(played, 0, e.data); if (ring) p.postMessage([played, ring]); node = p } }; page.on.heard = yes => { heard = yes }
  const scripted = []; let taken = false, began = performance.now() // the beat of the screen, from requestAnimationFrame




  let aim = 0, screen = 0, span = 1, passed = 0, since = 0, before = 0, quick = 0; const lengths = []
  const beats = t0 => { const d = t0 - before; before = t0; quick = d < 1 ? quick + 1 : 0; if (!(d > 2 && d < 60)) return; lengths.push(d); if (lengths.length < 16) return; if (lengths.length > 16) lengths.shift(); const l = [...lengths].sort((a, b) => a - b), sum = f => l.reduce((s, x) => s + f(x), 0), off = one => sum(x => Math.abs(x / one - Math.round(x / one))), one = l[3] < l[8] * .7 && off(l[3]) < off(l[8]) * .5 ? l[3] : l[8], now = sum(x => x) / sum(x => Math.max(1, Math.round(x / one - .15))); screen = Math.abs(now / screen - 1) < .2 ? screen * .9 + now * .1 : now }
  const holds = t0 => { if (since !== began) { since = began; passed = 0 } passed++; const r = aim > 0 && screen > 3 ? aim / screen : 1, d = (t0 - began) / screen; if (r >= span + 1 || r < span - .1) span = Math.max(1, Math.floor(r)); return span > 1 && quick < 8 && d >= 0 && d < span - (passed < span ? .35 : .75) }

  const prints = new Map(), news = f => { if (!f.name || f.b.length > 1 << 18) return true; let h = f.b.length; for (const x of f.b) h = Math.imul(h ^ x, 0x01000193); const was = prints.get(f.name); prints.set(f.name, h); return was !== h }
  let fetching = 0, arrived = null // files on their way, and who waits for one
  const plat = {
    open: (p, n) => { page.title(str(p, n)); return 0 },
    poll: (p, n) => { scripted.length = 0; look(); const k = Math.min(events.length, n / 6 | 0), o = u32(p, n); for (let i = 0; i < k; i++) o.set(events[i], i * 6); events.splice(0, k); return k },
    size: (p, n) => u32(p, n).set([W, H]), edges: (p, n) => { const e = page.edges(); if (!e) return 0; u32(p, n).set(e.map((v, i) => Math.ceil(v * (i & 1 ? H : W)))); return 1 }, canvas: n => { page.cap(n >>> 0); if (!ran) fit() }, now_ms: () => performance.now(), clock: here => Date.now() - (here ? new Date().getTimezoneOffset() * 60000 : 0), frame_ms: () => began, pace: ms => { const held = aim > 0 && span > 1; aim = ms; return held ? -screen : screen }, mark: (k, a, b, p, n) => perf?.mark(k, a, b, str(p, n)),
    loading: first => { loads = true; if (first && late.length && !D.webgl && chrome()) above = true; return above ? Math.max(1, lacking) : 0 },
    built: () => { const b = taken || starting || making > 0; taken = false; return +b | blind() << 1 | (cover() === 1) << 2 },
    present: () => { due = true; release(true); readTimers() },
    capture_mouse: on => page.capture(!!on), keyboard: on => page.keyboard(on), tell: (p, n) => page.tell(str(p, n)),
    gamepad_set: (i, p, n) => { if (i < 8) scripted[i] = f32(p, n).slice() },
    gamepad: (i, p, n) => { if (scripted[i] && n >= 21) { f32(p, 21).set(scripted[i]); return 1 } const s = pads[i], g = s?.now; if (!g || n < 21) return 0; const o = f32(p, 21); if (gone) { o.fill(0); return 1 }
      if (s.map) { const v = raw(g); for (let k = 0; k < 21; k++) o[k] = pick(v, s.map.subarray(k * 3), k); return 1 }
      const b = k => g.buttons[k]?.value || 0; if (g.mapping === 'standard') { o.set([...[0, 1, 2, 3].map(k => g.axes[k] || 0), b(6), b(7), ...[0, 1, 2, 3, 8, 16, 9, 10, 11, 4, 5, 12, 13, 14, 15].map(b)]); return 1 }

      o.fill(0); for (const k of [0, 1]) { const x = g.axes[k] ?? 9; if (Math.abs(x) < .25) s.calm |= 1 << k; if (s.calm >> k & 1) o[k] = x } for (let k = 0; k < 4; k++) o[6 + k] = b(k); return 1 },

    pad_info: (i, o, on, p, n) => { const s = pads[i], g = s?.now; if (!g || on < 9) return -1; const m = /Vendor: *([\da-f]{4}) *Product: *([\da-f]{4})/i.exec(g.id) ?? /^([\da-f]{1,4})-([\da-f]{1,4})-/i.exec(g.id), a = g.vibrationActuator, b = new TextEncoder().encode(g.id).subarray(0, n)
      u32(o, 9).set([0, m ? parseInt(m[1], 16) : 0, m ? parseInt(m[2], 16) : 0, (a || g.hapticActuators?.length ? 1 : 0) | (a?.effects?.includes('trigger-rumble') ? 2 : 0) | (g.pose?.angularVelocity ? 16 : 0) | (g.pose?.linearAcceleration ? 32 : 0) | (g.mapping === 'standard' ? 128 : 0) | (s.map ? 256 : 0), 255, 0, g.axes.length, g.buttons.length, s.stamp]); u8(p, n).set(b); return b.length },
    pad_raw: (i, p, n) => { const g = pads[i]?.now; if (!g) return 0; const v = raw(g).slice(0, n); f32(p, n).set(v); return v.length | Math.min(g.axes.length, v.length) << 8 },
    pad_map: (i, p, n) => { if (pads[i]?.now) pads[i].map = n >= 63 ? f32(p, 63).slice() : null },
    pad_motion: (i, p, n) => { const q = pads[i]?.now?.pose, w = q?.angularVelocity, a = q?.linearAcceleration; if (n < 9 || !w && !a) return 0; const o = f32(p, 9); o.fill(0); if (w) o.set(w); if (a) o.set(a, 3); return (w ? 16 : 0) | (a ? 32 : 0) },
    pad_rumble: (i, p, n, ms) => { if (n >= 4) shake(i, ...f32(p, 4), ms) }, pad_light: () => {}, rumble: (i, lo, hi, ms) => shake(i, lo, hi, 0, 0, ms),
    audio_open: () => { if (!sounding) { sounding = true; page.sound() } return 48000 },

    audio_queued: () => node && heard && !(broad && !led && !loose && (veil === 1 || !shown)) ? pushed - Atomics.load(played, 0) | 0 : 48000, audio_push: (p, n) => { if (node && heard) push(f32(p, n)) },
    log: (p, n) => console.log(str(p, n)),


    file_fence: (p, n, on) => { fence = on ? str(p, n) : null },
    file_open: (p, n, local = false) => { const f = { n: -1 }, name = str(p, n); if (fence !== null && !below(name, fence) || local && !below(name, '')) { if (refusals++ < 20) console.log("[bones] not opened, because it does not lie in the game's folder: " + name.slice(0, 200)); f.n = -2; return keep(files, f) } const r = over.get(name) ?? ready.get(name); if (r) return keep(files, { n: r.length, b: r }); if (over.size && /\.worn$/.test(name) && over.has(name.replace(/(\.\d+)?\.worn$/, ''))) { f.n = -2; return keep(files, f) } if (PACKED === false && name === 'game.pack') { f.n = -2; return keep(files, f) } const w = !local && fence === null && way.get(name); if (w) { way.delete(name); if (w.n === -1 && !again++) queueMicrotask(() => again = 0); if (again > 20000) way.set(name, w); if (again > 20000) throw Object.assign(Error(`[bones] the game asks for ${name.slice(0, 200)} over and over without letting go of the frame, and a browser brings no file meanwhile: load it with asset, or ask once a frame`), { halt: true }); return keep(files, w) } if (!local && fence === null) f.name = name; fetching++; page.fetch(name, local || fence !== null ? { redirect: 'error' } : undefined).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => /\.(worn|baked)$/.test(name) && b.byteLength > 1 && new Uint16Array(b, 0, 1)[0] === 0x8b1f ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b).then(b => { f.b = new Uint8Array(b); f.n = f.b.length }).catch(() => f.n = -2).then(() => { fetching--; arrived?.() }); return keep(files, f) },
    asset_start: (p, n) => plat.file_open(p, n, true), asset_time: () => -1,
    file_start: (p, n) => plat.file_open(p, n), file_time: () => -1,
    file_put: (p, n, v, vn) => { if (vn) over.set(str(p, n), u8(v, vn).slice()); else over.delete(str(p, n)) }, dir_list: () => -1,
    dropped: (p, n) => drops.length ? out(drops.shift(), p, n) : -1,
    file_size: t => files[t]?.n ?? -2, file_read: (t, p, n) => { const f = files[t]; if (!f) return 0; files[t] = null; if (f.n === -1 && f.name) way.set(f.name, f); if (!f.b) return 0; if (news(f)) taken = true; const b = f.b.subarray(0, n >>> 0); u8(p, n).set(b); return b.length },
    file_write: (p, n, d, dn) => { page.save(str(p, n).split('/').pop(), u8(d, dn).slice()); return 0 },
    store_set: (k, kn, p, n) => { try { let s = ''; for (const b of u8(p, n)) s += String.fromCharCode(b); page.keep(str(k, kn), btoa(s)); return 0 } catch { return -1 } },
    store_get: (k, kn, p, n) => { try { const s = page.kept(str(k, kn)); if (s === null) return -1; const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); if (n >= b.length) u8(p, n).set(b); return b.length } catch { return -1 } },
    kept_get: (k, kn, p, n) => { const b = shelf.take(str(k, kn), n); if (typeof b === 'number') return b; if (n >= b.length) u8(p, n).set(b); return b.length },
    kept_put: (k, kn, p, n) => { try { shelf.put(str(k, kn), u8(p, n).slice()) } catch { } }, // no memory for a copy: then not
    env: (k, kn, p, n) => { const s = str(k, kn), v = s === 'BONES_PAGE' ? home.BONES_PAGE : params.get(s) ?? home[s] ?? null; return v === null ? -1 : out(v, p, n) }, is_web: () => 1, memory: what => what ? what === 1 ? (navigator.deviceMemory ?? 0) * 1024 : 0 : Math.ceil(mem.buffer.byteLength / 1048576), away: () => { minds = true; return parted ? 2 : +!!page.hidden() }, headless: () => +(params.get('BONES_HEADLESS') === '1'),

    link_recv: (_wait, p, n) => { if (!link) return -1; if (!n) return 0; const l = link.in.shift(); return l === undefined ? 0 : out(l, p, n) }, link_send: (p, n) => link?.send(str(p, n))
  }


  const sites = new Map, SITE = /^(https:\/\/(\[[0-9a-f:.]+\]|[A-Za-z0-9.-]+)|http:\/\/(localhost|127\.0\.0\.1|\[::1\]))(:\d{1,5})?([\/?][A-Za-z0-9!$&'()*+,;=:@/?._~\\-]*)?$/, OURS = /^(host|content-length|transfer-encoding|connection|expect|upgrade|te|trailer|accept-encoding)$/i; let question = 0, minds = false // whether the game asks `away`
  const shut = new Map, sock = h => socks[h], lined = s => { const h = keep(socks, s); unseen(); return h }; let pen = null, unseen = () => {}, came = unseen
  page.on.drop = (name, bytes) => { over.set(name, bytes); drops.push(name) }
  Object.assign(plat, {

    font_open: (p, n) => { const f = str(p, n); if (!FONTS.includes(f)) return 0; const t = { n: -1 }; page.fetch('fonts/' + f).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => { t.b = new Uint8Array(b); t.n = t.b.length }).catch(() => t.n = -2); return keep(files, t) },
    font_size: t => files[t]?.n ?? -2, font_close: t => { files[t] = null }, font_png: () => -1,
    font_part: (t, at, p, n) => { const b = files[t]?.b?.subarray(at, at + n); if (!b) return 0; u8(p, n).set(b); return b.length },

    font_ink: (p, n, em, thick, f, fn, o, cap) => { const s = str(p, n), c = pen ??= (globalThis.OffscreenCanvas ? new OffscreenCanvas(1, 1) : document.createElement('canvas')).getContext('2d', { willReadFrequently: true }), set = () => { c.font = `${thick ? 700 : 500} ${em}px system-ui, -apple-system, "Segoe UI", "Noto Sans", sans-serif`; c.fillStyle = '#000' }; set()
      const m = c.measureText(s), l = Math.ceil(m.actualBoundingBoxLeft) + 2, t = Math.ceil(m.actualBoundingBoxAscent) + 2, w = l + Math.ceil(m.actualBoundingBoxRight) + 2, h = t + Math.ceil(m.actualBoundingBoxDescent) + 2; if (!(w > 0 && h > 0) || w > 1000 || h > 400 || w * h * 4 > cap || fn < 6) return -2
      if (c.canvas.width < w || c.canvas.height < h) { c.canvas.width = Math.max(w, c.canvas.width); c.canvas.height = Math.max(h, c.canvas.height) } set(); c.clearRect(0, 0, w, h); c.fillText(s, l, t); const d = c.getImageData(0, 0, w, h).data; let hue = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && d[i] + d[i + 1] + d[i + 2] > 24) { hue = 1; break }
      f32(f, 6).set([w, h, -l, -t, m.width, hue]); u8(o, d.length).set(d); return d.length },

    clip_set: (p, n) => { page.clip(str(p, n)) }, clip_get: () => -1,
    typing_at: (x, y, w, h) => page.typing_at(x, y, w, h),
    languages: (p, n) => { const s = (navigator.languages ?? [navigator.language]).join(','); return out(s, p, n) },

    net_ask: (u, un, m, mn, h, hn, b, bn, most, ms, how) => { const keepalive = how & 1; if (sites.size > 15) return 0
      const a = { state: 0, off: new AbortController }, url = str(u, un), method = str(m, mn), body = bn ? u8(b, bn).slice() : undefined, headers = new Headers, end = n => { if (a.state) return; a.state = n; clearTimeout(bell); a.off.abort(); came() }; sites.set(++question, a); most = Math.min(most >>> 0, 1 << 26)
      try { if (!SITE.test(url) || !/^(GET|POST|PUT|DELETE)$/.test(method) || body && method === 'GET') throw 0; for (const l of str(h, hn).split('\n')) if (l) { const [, k, v] = /^([\w!#$%&'*+.^\x60|~-]+): *([ -~]*[!-~]) *$/.exec(l); if (OURS.test(k)) throw 0; headers.append(k, v) } } catch { a.state = -1; return question }
      if (keepalive) { let n = 0; for (const o of sites.values()) if (!o.state) n += o.kept ?? 0; if (n + bn > 65536) { a.state = -9; return question } a.kept = bn } // a browser would refuse them all the same, and not say why
      if (body && !headers.has('content-type')) headers.set('content-type', 'application/octet-stream')
      const bell = setTimeout(() => end(-5), ms >>> 0)
      fetch(url, { method, headers, body, redirect: 'manual', cache: 'no-store', keepalive: !!keepalive, signal: a.off.signal, ...how & 2 ? { credentials: 'omit', referrerPolicy: 'no-referrer' } : {} }).then(async r => { if (r.type === 'opaqueredirect') return end(-7); const w = r.headers.get('retry-after'), s = /^\d+$/.test(w) ? +w : (Date.parse(w) - Date.now()) / 1000; if (s > 0) a.retry = Math.min(Math.ceil(s), 999999999); const parts = []; let n = 0
        if (r.body) for (const from = r.body.getReader(); ;) { const { done, value } = await from.read(); if (done) break; n += value.length; if (n > most) return end(-6); parts.push(value) }
        a.b = new Uint8Array(n); n = 0; for (const p of parts) { a.b.set(p, n); n += p.length } end(r.status) }).catch(() => end(-3)); return question },
    net_ask_state: t => sites.get(t >>> 0)?.state ?? -8, net_ask_retry: t => sites.get(t >>> 0)?.retry ?? 0, net_ask_size: t => sites.get(t >>> 0)?.b?.length ?? 0,
    net_ask_end: (t, p, n) => { const a = sites.get(t >>> 0); if (!a) return 0; sites.delete(t >>> 0); a.off.abort(); const b = a.b?.subarray(0, n >>> 0) ?? []; if (b.length) u8(p, n).set(b); return b.length },
    net_udp: () => -1, net_port: () => 0, net_wait: () => {}, net_nearby: () => 0, net_addresses: () => 0, net_lookup: () => 0, net_random: (p, n) => { u8(p, n).set(crypto.getRandomValues(new Uint8Array(n >>> 0))) },


    net_ws: (p, n) => { const url = str(p, n), s = { q: [], state: 0 }, was = shut.get(url), late = !was || performance.now() >= was.next
      const dial = asked => { if (s.off) return; const w = s.w = new WebSocket(url), over = () => { if (!s.state) { const wait = Math.min((was?.wait ?? 2700) * 1.5, 75000); shut.set(url, { wait, next: performance.now() + wait, asked: asked || was?.asked }) } s.state = 2 }; w.binaryType = 'arraybuffer'; w.onopen = () => { s.state = 1; shut.delete(url) }; w.onclose = w.onerror = over
        w.onmessage = e => { if (typeof e.data !== 'string' && s.q.length < 4096) s.q.push(new Uint8Array(e.data)); came() } }
      if (late) try { dial(false) } catch { return -1 } else if (was.asked) s.state = 2; else { const c = new AbortController, no = () => { s.state = 2 }; setTimeout(() => c.abort(), 4000); s.w = { close: () => { s.off = true; c.abort() } }; fetch(url.replace(/^ws/i, 'http'), { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: c.signal }).then(r => r.ok || r.type === 'opaque' ? dial(true) : no()).catch(no) }
      return lined(s) },
    net_peer: (calls, p, n) => { const s = { q: [], state: 0, places: [] }; s.w = page.peer(calls, str(p, n), (k, v) => { if (k === 'data') { if (s.q.length < 4096) s.q.push(v); came() } else if (k === 'place') s.places.push(v); else s[k] = v }); return s.w ? lined(s) : -1 },
    net_card: (h, p, n) => { const s = sock(h); return s?.card ? out([s.card, ...s.places].join('\n'), p, n) : 0 },
    net_meet: (h, p, n) => { const s = sock(h), t = str(p, n); if (!s?.places || !CARD.test(t.split('\n')[0])) return -1; s.w.meet(t); return 0 },
    net_state: h => sock(h)?.state ?? 2, net_close: h => { const s = sock(h); if (s) { s.w?.close(); socks[h] = null } },
    net_send: (h, _ip, _port, p, n) => { const s = sock(h); if (s?.state !== 1 || (s.places ? s.w.load() > 1 << 16 : s.w.bufferedAmount > 1 << 20)) return -1; try { s.w.send(u8(p, n).slice()) } catch { return -1 } return 0 },
    net_recv: (h, f, fn, p, n) => { const b = sock(h)?.q.shift(); if (!b) return -1; u32(f, fn).fill(0); const k = Math.min(b.length, n >>> 0); u8(p, n).set(b.subarray(0, k)); return k }
  })
  page.start()


  let tape = early ? [] : null, births = 0; const reels = [], HOLDS = { write_buffer: [2, 1], write_buffer_f32: [2, 0], write_buffer_u32: [2, 0], texture: [0, 4], write_texture: [1, 4, 3, 1], write_texture_f32: [1, 4, 3, 0], view: [0, 4], sampler: [0, 4], shader: [0, 1], part: [0, 1], part_gently: [0, 1], part_likely: [0, 1], dress: [0, 1], try_shader: [0, 1], note: [0, 1], layout: [0, 4], group: [1, 4], render_pipeline: [0, 4, 2, 1], compute_pipeline: [1, 4, 3, 1], aside: [0, 4], submit: [0, 4] }
  const MAKES = { buffer: BUF, texture: TEX, view: VIEW, sampler: SAMP, shader: SHAD, try_shader: SHAD, layout: LAY, pipeline_layout: LAY, group: GRP, render_pipeline: PIPE, compute_pipeline: PIPE }, handed = [], heeds = new Map(); let tickets = 0




  const HASTE = new Set(['shader', 'try_shader', 'part', 'part_gently', 'part_likely', 'dress', 'more', 'layout', 'pipeline_layout', 'render_pipeline', 'compute_pipeline']), WORDS = new Set(['shader', 'part', 'part_gently', 'part_likely', 'dress', 'more']), done = {}, ponder = (ids, names) => { if (ids.some(id => !T[SHAD][id & SLOT])) return; const l = ids.map(id => whole({ module: get(SHAD, id) }).module); for (const m of new Set(l)) text(m, names.filter((_, i) => l[i] === m)) }, hasten = (k, id, a) => { fated = id; done[k](...a); fated = 0 }
  const promised = () => { const n = needs(offered); return able({ features: new Set(n.requiredFeatures), limits: { minUniformBufferOffsetAlignment: 256, maxColorAttachments: 8, ...n.requiredLimits } }) }, ANSWERS = { caps: (p, n) => { const v = promised(); u32(p, n).set(v.slice(0, n)); return v.length }, error: () => 0, error_count: () => 0, lost: () => 0, card: () => 0, shader_state: () => -1, timings: (p, n) => { f32(p, n).fill(0); return +offered.features.has('timestamp-query') }, read_poll: () => 0, part_there: () => 1, ready: id => { early_wish.add(id); return 0 } }
  const write = (k, a) => { if (ANSWERS[k]) return ANSWERS[k](...a); const c = [k, 0, ...a], h = HOLDS[k] ?? []; for (let i = 0; i < h.length; i += 2) { const at = h[i], p = a[at], n = a[at + 1]; c[at + 2] = h[i + 1] === 4 ? u32(p, n).slice() : u8(p, h[i + 1] ? n : n * 4).slice() }

    if (k === 'render_pipeline') { const d = c[2], t = 13 + d[2]; for (let i = 0; i < d[t]; i++) masked(d[t + 3 + i * 3]) } else if (k === 'heed') { if (!a[0]) reads_ |= a[1]; else heeds.set(a[0], a[1]) } else if (k === 'view') reads_ |= heeds.get(c[2][0]); else if (k === 'group') c[3].forEach((v, i) => { if (i % 5 === 2 && c[3][i - 1] > 1 && v & 0x80000000) reads_ |= heeds.get(v & 0x7fffffff) })
    tape.push(c); if (k === 'read') return ++tickets; const m = MAKES[k]; if (m) { births++; c[1] = handed[m] = (handed[m] ?? (m === TEX ? 1 : 0)) + 1 }
    if (WORDS.has(k) || D && HASTE.has(k)) { hasten(k, c[1], a); tape[tape.length - 1] = ['made'] } else think(c); if (D) rush(); return c[1] }
  const think = c => { if (c[0] === 'render_pipeline') ponder([...c[2].subarray(0, c[2][1] ? 2 : 1)], str(c[4], c[5]).split(' ')); else if (c[0] === 'compute_pipeline') ponder([c[2]], [str(c[5], c[6])]) }; weigh = () => { if (tape && !D) for (const l of [...reels, tape]) l.forEach(think) }

  const land = d => { D = d; for (const f of needy.splice(0)) f(); const all = [...reels, tape]; for (const l of all) for (const [i, [k, id, ...a]] of l.entries()) if (HASTE.has(k)) { hasten(k, id, a); l[i] = ['made'] }
    for (const l of all) for (const c of l) if (c[0] === 'submit') foresee(c[2]); fill(); if (lacking) seen = performance.now(); else rush(); if (making) Q.submit([]) }
  const replay = l => { for (const [k, id, ...a] of l) { if (k === 'made') { fresh = made = true; continue } fated = id; (done[k] ?? env['bones_plat_' + k])(...a); fated = 0 } }
  const env = {}; for (const [k, f] of Object.entries(gpu)) { const g = done[k] = safe(f, k === 'submit' || k === 'read_poll' ? -1 : 0); env['bones_gpu_' + k] = early ? safe((...a) => tape ? write(k, a) : g(...a), k === 'submit' || k === 'read_poll' ? -1 : 0) : g } for (const [k, f] of Object.entries(plat)) env['bones_plat_' + k] = safe(f)
  if (early) env.bones_plat_present = safe(() => { if (tape) tape.push(['present', 0]); else plat.present() }), env.bones_plat_loading = safe(first => { if (!tape) return plat.loading(first); tape.push(['loading', 0, 0]); return 0 })

  let gate = null; if (early && gives) try { let last = 0, go = null; const c = new MessageChannel(), pause = new WebAssembly.Suspending(() => { if (performance.now() - last < 4) return; return new Promise(r => { go = r; c.port2.postMessage(0) }) }); c.port1.onmessage = () => { last = performance.now(); go() }
    const names = ['buffer', 'texture', 'shader', 'render_pipeline', 'compute_pipeline'].map(k => 'bones_gpu_' + k), into = { p: pause }; names.forEach((n, i) => { into['abcde'[i]] = env[n] })
    gate = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(GATE), c => c.charCodeAt(0))), { '': into }).exports; names.forEach((n, i) => { env[n] = gate['abcde'[i]] }) } catch { gate = null }
  perf?.functions(env)
  hosted(env); const threads = await crowd
  if (!threads) page.isolate(); const { X: own_, memory, lent } = threads ?? await begin(await (alone ?? single()), env); X = own_; mem = memory; shared = lent; set_aside()
  if (shared) card(() => { const b = D.createBuffer({ size: 4, usage: 8 }); try { Q.writeBuffer(b, 0, new Uint8Array(mem.buffer, 0, 4)) } catch { gpuCopies = true } b.destroy() })

  const script = params.get('BONES_SCRIPT'); if (script) { const r = await page.fetch(script); if (r.ok) ready.set(script, new Uint8Array(await r.arrayBuffer())) }

  const picture = async () => { wants++; for (let n = 1; stale && !quit && n < 150; n++) { await new Promise(r => setTimeout(r, 20)); if (stale && n % 25 === 0) round(performance.now()) } if (behind) await calm; const w = W, h = H, row = Math.ceil(w / 64) * 256, b = D.createBuffer({ size: row * h, usage: 9 }), E = D.createCommandEncoder(); E.copyTextureToBuffer({ texture: T[TEX][1].t }, { buffer: b, bytesPerRow: row }, [w, h]); post(E); send(); wants--
    await mapped(b); const red = turned ? 0 : 2, p = new Uint8Array(b.getMappedRange()), rgba = new Uint8ClampedArray(w * h * 4); for (let y = 0, o = 0; y < h; y++) for (let i = y * row, end = i + w * 4; i < end; i += 4, o += 4) { rgba[o] = p[i + red]; rgba[o + 1] = p[i + 1]; rgba[o + 2] = p[i + 2 - red]; rgba[o + 3] = 255 } b.destroy(); return { w, h, rgba } }
  await Promise.race([shelf.ready, new Promise(r => setTimeout(r, 400))]) // a store that hangs holds up nobody
  const failed = e => { let gone = false; try { page.keep(EARLY, BUILD + ' plain'); gone = page.kept(EARLY) === BUILD + ' plain' } catch { } if (page.stage || !gone) throw e; location.reload(); return new Promise(() => {}) }; let game


  let warned = false; const spent = () => { const n = mem.buffer.byteLength / 10, p = X.blood_alloc(n, 16); if (p) X.blood_free(p, n); return !p }, renewed = e => threads?.fixed && anew(params, FULL, `the game stopped (${e.message || e}), perhaps for want of memory, which cannot grow here; with one thread it can`)

  if (early) { await Promise.race([known, opened]); if (!offered) { D = await opened; tape = null; early = false; if (D.webgl) stays = true; for (const f of needy.splice(0)) f(); seat() } }
  if (early) try { let over = false; const landed = Promise.all([opened, device.then(land)]).then(seat); landed.catch(() => {}).then(() => { over = true; if (gate) gate.on.value = 0; arrived?.() }); const t = performance.now(), cut = () => { reels.push(tape); tape = [] }
    let start = X.bones_start; if (gate) try { start = WebAssembly.promising(start); gate.on.value = +!D } catch { } // not one of its own functions: somebody stands between, and nothing can stop
    game = await start(); if (gate) gate.on.value = 0; timed.start = performance.now() - t; step('game started'); cut(); await new Promise(r => setTimeout(r))

    const settling = () => new Promise(r => { if (!fetching) return setTimeout(r); let bell = setTimeout(r, 50), n = fetching; arrived = () => { if (over || !fetching) { clearTimeout(bell); r() } else if (fetching < n) { n = -1; clearTimeout(bell); bell = setTimeout(r, 3) } } })
    for (let still = 0; !over && still < 3 && reels.length < 13;) { const n = births, a = fetching; began = performance.now(); X.bones_frame(game); cut(); still = births === n && !fetching && !a ? still + 1 : 0; await settling(); arrived = null }
    await landed; tape = null } catch (e) { return failed(e) }
  else { const t = performance.now(); try { game = X.bones_start() } catch (e) { if (renewed(e)) await new Promise(() => {}); throw e } timed.start = performance.now() - t; step('game started') }
  const state = { frames: 0, stands: () => state.frames > (veiled ? 1 : 7), errors: () => errCount, text: () => errs, busy: () => behind && !above || trying > 0 || short, cover, threads: () => 1 + (threads ? X.bones_helpers() : 0), device: D, link, picture }; page.state = state
  let reel = null; const frame = () => { if (reel) replay(reel); else X.bones_frame(game) }
  const measure = () => { if (!perf) return; X = perf.game(X); state.perf = perf.join({ device: D, adapter: D.webgl ? null : D.adapterInfo ?? adapter?.info, size: () => [W, H], threads: state.threads, memory: () => mem.buffer.byteLength, late: () => late.length, loading: () => starting, errors: () => errCount, source: page.source }) }; measure()
  page.on.watch = () => { if (perf) return false; watch().then(measure); return true }

  const once = held => { rounds++; const old = due, bare = !late.length, was = loads; made = short = bald = touched = loads = due = false; inside = true; try { frame() } catch (e) { quit = true; setTimeout(() => threads?.end(), 500) /* a helper that trapped first still says why */; if (!renewed(e)) stopped('The game stopped: ' + (e.message || e) + (threads?.fixed ? '. Its memory may be full: it cannot grow in this browser.' : '')); throw e } finally { inside = false; release(false) } ran = true; const left = bare && old && !due; due ||= old; if (!due && !state.frames) veiled = true; if (!held && due && !(++state.frames % 600) && threads?.fixed && !warned && (warned = spent())) console.warn('[bones] nine tenths of the memory are full; with several threads it cannot grow in this browser'); if (quiet < 3) quiet = made || loads || !due ? 0 : quiet + 1; if (held && due) heap++; if (late.length && !above && due) { if (left) show(was); else hang() } if (!held) { if (fresh && !behind) settle(); else show() } if (veil < 2 && state.frames) filled(); send(); if (held && due) fly(); if (!framed) { fill(); glass() } }
  const round = t0 => { eager = false; seen = performance.now(); if (!ran) step('first frame'); const held = behind && !above; if (starting && !held && quiet > 2) started(true); const idle = !(t0 - began > 45 && talks()); if (link?.hold || idle && !link?.fast && crowded() || held && ((quiet > 2 || heap > 19) && idle || soon() || ahead++ > 200)) { missed = held ? t0 : 0; return } if (!held) fit(); went = performance.now(); if (!(t0 < began && began - t0 < 50)) began = t0; do once(held); while (!behind && link?.fast && performance.now() - t0 < 14); page.news?.() }, loop = t0 => { if (quit) return; const v = veil; if (v < 2 && cover() !== v) page.news?.(); beats(t0); if ((!page.hidden() || quiet < 3) && (starting || behind || link || wants || !holds(t0))) round(t0); requestAnimationFrame(loop) }





  let beat = false; came = () => { if (beat && page.hidden() && !quit && performance.now() - seen > 40) { for (const g of [...next]) g(); round(performance.now()) } }
  unseen = () => { const on = page.hidden() && !quit && !link && (talks() || quiet < 3); if (on !== beat) page.beat(beat = on) }
  page.on.beat = () => { if (!beat) return; if (quit || quiet > 2 && !talks()) page.beat(beat = false); else if (page.hidden()) { for (const g of [...next]) g(); if (performance.now() - seen > 40) round(performance.now()) } }
  page.on.hidden = () => { away(); if (page.hidden()) { still(); if (minds && ran && !quit && !parted && !link?.hold) { began = performance.now(); once(behind && !above) } } unseen() } // a game that asks `away` hears of it at once: there may be no other frame

  page.on.talks = () => talks() || minds
  farewell = () => { if (parted) return; parted = true; home.BONES_LEAVING = '1'; try { frame() } catch { } }
  page.on.leave = () => { if (quit && !parted || !ran || !talks() && !minds) return false; farewell(); return socks.filter(s => s?.state === 1 && !s.places).map(s => s.w) }

  if (reels.length) replay(reels.shift()); if (late.length) settle(); while (reels.length && !quit) { reel = reels.shift(); once(behind && !above) } reel = null

  requestAnimationFrame(loop); if (plainly) setTimeout(() => { if (!ran && !quit) round(performance.now()) }); unseen(); return state
}
