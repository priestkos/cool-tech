/**
 * CodeQL-safe patches for Blood browser bundles (re-run after upstream copy + postinstall).
 * Documented in UPSTREAM.md.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'public', 'scenes')
const bundles = ['meadow', 'town_demo', 'terrain_demo', 'start_flight']

const SITE_PATH_CLASS = String.raw`[\/?][A-Za-z0-9!$&'()*+,;=:@/?._~\\-]*`

const WEBGL_NUMBERED_BAD =
  /s\.replace\('\\n', '\\n#extension GL_ANGLE_multi_draw : require\\n'\)/
const WEBGL_NUMBERED_GOOD =
  'insNl(s, \'\\n#extension GL_ANGLE_multi_draw : require\\n\')'

const WEBGL_PILED_BAD = /w\.glsl\.replace\('\\n', '\\n#define LAYERS\\n'\)/
const WEBGL_PILED_GOOD = "insNl(w.glsl, '\\n#define LAYERS\\n')"

/** Insert helper once before `const numbered` */
function patchWebgl(source) {
  if (source.includes('const insNl =')) return source
  let out = source
  if (!out.includes('const insNl =')) {
    out = out.replace(
      /const numbered = /,
      "const insNl = (s, ins) => { const i = s.indexOf('\\n'); return i < 0 ? s : s.slice(0, i) + ins + s.slice(i + 1) }; const numbered = ",
    )
  }
  out = out.replace(WEBGL_NUMBERED_BAD, WEBGL_NUMBERED_GOOD)
  out = out.replace(WEBGL_PILED_BAD, WEBGL_PILED_GOOD)
  return out
}

function patchHost(source) {
  const start = source.indexOf(', SITE = /')
  if (start < 0) return source
  const ours = source.indexOf(', OURS = ', start)
  if (ours < 0) return source
  const site =
    ", SITE = /^(https:\\/\\/(\\[[0-9a-f:.]+\\]|[A-Za-z0-9.-]+)|http:\\/\\/(localhost|127\\.0\\.0\\.1|\\[::1\\]))(:\\d{1,5})?(" +
    SITE_PATH_CLASS +
    ')?$/'
  return source.slice(0, start) + site + source.slice(ours)
}

/** Worker bootstrap: avoid nested template literal + dynamic import (CodeQL js/bad-code-sanitization). */
function patchIndexWorker(html) {
  const re =
    /if\(navigator\.gpu&&navigator\.vendor!='Apple Computer, Inc\.'&&'transferControlToOffscreen'in HTMLCanvasElement\.prototype&&!\/\[?\?&]\(BONES_WORKER\|BONES_GPU\|gpu\)=\/\.test\(location\.search\)\)try\{const src=URL\.createObjectURL\(new Blob\(\[`const q=\[\];onmessage=e=>q\.push\(e\);self\.bonesCard=navigator\.gpu\?\.requestAdapter\(\{powerPreference:'high-performance'\}\)\.catch\(\(\)=>null\);import\(\$\{JSON\.stringify\(new URL\('\.\/host\.js\?v=([^']+)',document\.baseURI\)\.href\)\}\)\.then\(m=>\{m\.serve\(\);q\.forEach\(e=>onmessage\(e\)\)\}\)\.catch\(e=>postMessage\(\['cannot',String\(e\)\]\)\)`\],\{type:'text\/javascript'\}\)\),w=new Worker\(src,\{type:'module'\}\),q=\[\];w\.onmessage=w\.onerror=e=>\{e\.preventDefault\(\);q\.push\(e\)\};window\.bonesHand=\{w,src,q\}\}catch\{\}/
  const repl =
    "if(navigator.gpu&&navigator.vendor!='Apple Computer, Inc.'&&'transferControlToOffscreen'in HTMLCanvasElement.prototype&&!/[?&](BONES_WORKER|BONES_GPU|gpu)=/.test(location.search))try{const hostHref=new URL('./host.js?v=$1',document.baseURI).href;const workerJs=['const q=[];onmessage=e=>q.push(e);','self.bonesCard=navigator.gpu?.requestAdapter({powerPreference:\"high-performance\"}).catch(()=>null);','import(',JSON.stringify(hostHref),').then(m=>{m.serve();q.forEach(e=>onmessage(e))}).catch(e=>postMessage([\"cannot\",String(e)]))'].join('');const src=URL.createObjectURL(new Blob([workerJs],{type:'text/javascript'})),w=new Worker(src,{type:'module'}),q=[];w.onmessage=w.onerror=e=>{e.preventDefault();q.push(e)};window.bonesHand={w,src,q}}catch{}"
  if (re.test(html)) return html.replace(re, repl)
  return html
}

function stripLegacyDuplicateInjector(html) {
  return html.replace(
    /(?<=bones-scene-lab:pending-recipe-text'\)[\s\S]*?<\/script>)<script>\(\(\) => \{\s*const allow[\s\S]*?<\/script>(?=<meta name="viewport")/,
    '',
  )
}

for (const bundle of bundles) {
  const dir = join(root, bundle)
  const webglPath = join(dir, 'webgl.js')
  let webgl = readFileSync(webglPath, 'utf8')
  webgl = patchWebgl(webgl)
  writeFileSync(webglPath, webgl)

  const hostPath = join(dir, 'host.js')
  let host = readFileSync(hostPath, 'utf8')
  host = patchHost(host)
  writeFileSync(hostPath, host)

  const htmlPath = join(dir, 'index.html')
  let html = readFileSync(htmlPath, 'utf8')
  html = stripLegacyDuplicateInjector(html)
  html = patchIndexWorker(html)
  writeFileSync(htmlPath, html)

  console.log('vendor-patched', bundle)
}