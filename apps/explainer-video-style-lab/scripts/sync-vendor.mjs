#!/usr/bin/env node
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const COMMIT = '54a75ec737d3f184998b5efeff1e823d6253c048'
const REPO = 'https://github.com/doorlessai/explainer-video.git'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const vendor = path.join(root, 'public/vendor/explainer-video')
const tmp = fs.mkdtempSync(path.join('/tmp', 'ev-sync-'))
const stagePatchMarker = '_flattenCaptureComposite'

function patchThree(uuidPath) {
  let text = fs.readFileSync(uuidPath, 'utf8')
  text = text.replace(
    /function generateUUID\(\)\s*\{[\s\S]*?\n\}/,
    `function generateUUID() {

\tconst rand = new Uint32Array( 4 );
\tcrypto.getRandomValues( rand );

\tconst d0 = rand[ 0 ] | 0;
\tconst d1 = rand[ 1 ] | 0;
\tconst d2 = rand[ 2 ] | 0;
\tconst d3 = rand[ 3 ] | 0;
\tconst uuid = _lut[ d0 & 0xff ] + _lut[ d0 >> 8 & 0xff ] + _lut[ d0 >> 16 & 0xff ] + _lut[ d0 >> 24 & 0xff ] + '-' +
\t\t_lut[ d1 & 0xff ] + _lut[ d1 >> 8 & 0xff ] + _lut[ d1 >> 16 & 0xff ] + _lut[ ( d1 >> 24 & 0x0f ) | 0x40 ] + '-' +
\t\t_lut[ ( d2 & 0x3f ) | 0x80 ] + _lut[ d2 >> 8 & 0xff ] + _lut[ d2 >> 16 & 0xff ] + _lut[ d2 >> 24 & 0xff ] + '-' +
\t\t_lut[ d3 & 0xff ] + _lut[ d3 >> 8 & 0xff ] + _lut[ d3 >> 16 & 0xff ] + _lut[ d3 >> 24 & 0xff ];

\treturn uuid.toLowerCase();

}`,
  )
  fs.writeFileSync(uuidPath, text)
}

function patchStage(stagePath) {
  let text = fs.readFileSync(stagePath, 'utf8')
  if (text.includes(stagePatchMarker)) return
  const insert = `
  /**
   * In capture mode, flatten WebGL/SVG-underlay + 2D HUD into the primary canvas so
   * scaled iframe previews and headless screenshots see towers (not transparent→black).
   */
  _flattenCaptureComposite() {
    if (!this.captureMode) return;
    const glCanvas = this.glContainer?.querySelector("canvas");
    if (!glCanvas || glCanvas.width < 1) return;

    if (!this._flattenScratch) {
      this._flattenScratch = document.createElement("canvas");
    }
    const tmp = this._flattenScratch;
    if (tmp.width !== this.W || tmp.height !== this.H) {
      tmp.width = this.W;
      tmp.height = this.H;
    }
    const tctx = tmp.getContext("2d");
    if (!tctx) return;

    tctx.clearRect(0, 0, this.W, this.H);
    tctx.drawImage(this.canvas, 0, 0);

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.W, this.H);
    this.ctx.drawImage(glCanvas, 0, 0, this.W, this.H);
    this.ctx.drawImage(tmp, 0, 0);
  }
`
  text = text.replace(
    /(\n  seekTo\(t\) \{)/,
    `${insert}$1`,
  )
  text = text.replace(
    /(if \(this\.renderCallback\) \{\s*this\.renderCallback\(this\.currentTime, this\);\s*\})/,
    `$1
    this._flattenCaptureComposite();`,
  )
  fs.writeFileSync(stagePath, text)
}

function writeCatalog(stylesDataPath) {
  const raw = fs.readFileSync(stylesDataPath, 'utf8')
  const ctx = { window: {} }
  vm.runInNewContext(raw, ctx)
  const data = ctx.window.EXPLAINER_GALLERY_DATA
  const stations = data.stations.map((s) => ({ id: s.id, titleEn: s.titleEn }))
  const styles = []
  for (const station of data.stations) {
    for (const style of station.styles ?? []) {
      styles.push({
        id: style.id,
        station: style.station,
        stationTitleEn: style.stationTitleEn,
        order: style.order,
        titleEn: style.titleEn,
        taglineEn: style.taglineEn,
        palette: style.palette,
        duration: style.duration,
        supports: style.supports,
        tech: style.tech,
        benchmarkChannel:
          typeof style.benchmarkChannel === 'string'
            ? style.benchmarkChannel
            : style.benchmarkChannel?.name ??
              style.benchmarkChannel?.referenceTitle ??
              undefined,
        demoTitleEn: style.demoTitleEn,
      })
    }
  }
  fs.writeFileSync(
    path.join(root, 'src/lib/catalog-data.json'),
    `${JSON.stringify({ stations, styles }, null, 2)}\n`,
  )
}

try {
  execSync(`GIT_TEMPLATE_DIR= git clone ${REPO} ${tmp}/repo`, { stdio: 'inherit' })
  execSync(`git -C ${tmp}/repo fetch --depth 1 origin ${COMMIT}`, { stdio: 'inherit' })
  execSync(`git -C ${tmp}/repo checkout ${COMMIT}`, { stdio: 'inherit' })
  const up = path.join(tmp, 'repo')

  fs.rmSync(vendor, { recursive: true, force: true })
  fs.mkdirSync(vendor, { recursive: true })

  fs.cpSync(path.join(up, 'docs/demos'), path.join(vendor, 'demos'), { recursive: true })
  fs.cpSync(path.join(up, 'docs/runtime'), path.join(vendor, 'runtime'), { recursive: true })
  fs.cpSync(path.join(up, 'docs/vendor'), path.join(vendor, 'vendor'), { recursive: true })
  fs.copyFileSync(path.join(up, 'LICENSE'), path.join(vendor, 'LICENSE'))
  fs.copyFileSync(path.join(up, 'docs/styles-data.js'), path.join(vendor, 'styles-data.js'))

  const stylesDir = path.join(vendor, 'styles')
  fs.mkdirSync(stylesDir, { recursive: true })
  for (const id of fs.readdirSync(path.join(vendor, 'demos'))) {
    const srcJson = path.join(up, 'styles', id, 'style.json')
    if (!fs.existsSync(srcJson)) continue
    const dst = path.join(stylesDir, id)
    fs.mkdirSync(dst, { recursive: true })
    fs.copyFileSync(srcJson, path.join(dst, 'style.json'))
  }

  execSync(`node ${path.join(root, 'scripts/trace-vendor-imports.mjs')}`, {
    cwd: root,
    stdio: 'inherit',
  })

  patchThree(path.join(vendor, 'vendor/three.module.js'))
  patchStage(path.join(vendor, 'runtime/stage.js'))
  writeCatalog(path.join(vendor, 'styles-data.js'))
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}