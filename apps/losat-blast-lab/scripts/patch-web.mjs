#!/usr/bin/env node
/**
 * Patches vendored LOSAT Web static output for cool-tech subpath deploy and blast-lab samples.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(fileURLToPath(import.meta.url))
const webDir = path.join(root, "..", "web")
const BASE = "/apps/losat-blast-lab/"

function patchManifest() {
  const manifestPath = path.join(webDir, "manifest.webmanifest")
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  manifest.id = BASE
  manifest.name = "LOSAT Blast Lab"
  manifest.start_url = BASE
  for (const icon of manifest.icons ?? []) {
    if (typeof icon.src === "string" && icon.src.startsWith("/") && !icon.src.startsWith(BASE)) {
      icon.src = BASE + icon.src.replace(/^\//, "")
    }
  }
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
}

function patchIndexHtml() {
  const indexPath = path.join(webDir, "index.html")
  let html = fs.readFileSync(indexPath, "utf8")
  html = html.replace("<title>LOSAT</title>", "<title>LOSAT Blast Lab</title>")
  if (!html.includes('name="description"')) {
    html = html.replace(
      "<title>LOSAT Blast Lab</title>",
      '<title>LOSAT Blast Lab</title>\n    <meta name="description" content="In-browser local BLAST with LOSAT WebAssembly reactors (pinned upstream build)." />',
    )
  }
  const bar = `
    <style id="losat-blast-lab-bar-style">
      #losat-blast-lab-bar {
        font-family: system-ui, sans-serif;
        font-size: 13px;
        line-height: 1.3;
        padding: 6px 12px;
        background: #e8f0f7;
        border-bottom: 1px solid #c5d4e3;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
      #losat-blast-lab-bar strong { font-weight: 600; }
      #losat-blast-lab-bar a { color: #0b3a5e; }
      #losat-blast-lab-bar button {
        font: inherit;
        padding: 4px 10px;
        border: 1px solid #0b3a5e;
        background: #fff;
        border-radius: 4px;
        cursor: pointer;
      }
      #losat-blast-lab-bar button:focus-visible { outline: 2px solid #0b3a5e; outline-offset: 2px; }
      #losat-blast-lab-bar [data-status] { font-size: 12px; color: #333; }
    </style>`
  const bodyInsert = `${bar}
    <div id="losat-blast-lab-bar" role="region" aria-label="LOSAT Blast Lab samples">
      <strong>LOSAT Blast Lab</strong>
      <span>Load bundled FASTA:</span>
      <button type="button" data-sample="blastn">BLASTN pair</button>
      <button type="button" data-sample="blastp">BLASTP pair</button>
      <button type="button" data-sample="tblastx">TBLASTX pair</button>
      <span data-status id="losat-blast-lab-status"></span>
    </div>
    <script src="${BASE}lab-samples.js" defer></script>`
  if (!html.includes("losat-blast-lab-bar")) {
    html = html.replace("<body>", `<body>${bodyInsert}`)
  }
  fs.writeFileSync(indexPath, html)
}

function writeLabSamplesJs() {
  const out = path.join(webDir, "lab-samples.js")
  const source = `/* LOSAT Blast Lab: load bundled FASTA into the real LOSAT paste inputs. */
(function () {
  var BASE = ${JSON.stringify(BASE)};
  var PAIRS = {
    blastn: {
      program: "blastn",
      query: BASE + "samples/blastn-query.fasta",
      subject: BASE + "samples/blastn-subject.fasta",
    },
    blastp: {
      program: "blastp",
      query: BASE + "samples/blastp-query.faa",
      subject: BASE + "samples/blastp-subject.faa",
    },
    tblastx: {
      program: "tblastx",
      query: BASE + "samples/tblastx-query.fasta",
      subject: BASE + "samples/tblastx-subject.fasta",
    },
  };

  function setStatus(msg) {
    var el = document.getElementById("losat-blast-lab-status");
    if (el) el.textContent = msg;
  }

  function waitFor(sel, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var start = Date.now();
      (function tick() {
        var node = document.querySelector(sel);
        if (node) return resolve(node);
        if (Date.now() - start > timeoutMs) return reject(new Error("timeout " + sel));
        requestAnimationFrame(tick);
      })();
    });
  }

  function fillPaste(role, text) {
    return waitFor('[data-testid="' + role + '-input"]', 60000).then(function (ta) {
      ta.value = text;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function waitSourceReady(role) {
    return new Promise(function (resolve, reject) {
      var start = Date.now();
      (function tick() {
        var src = document.querySelector('[data-testid="' + role + '-source-0"]');
        var st = src && src.getAttribute("data-status");
        if (st === "ready" || st === "failed") return resolve(st);
        if (Date.now() - start > 120000) return reject(new Error("source timeout " + role));
        setTimeout(tick, 100);
      })();
    });
  }

  function selectProgram(id) {
    var input = document.querySelector('[data-testid="program-' + id + '"]');
    if (!input) throw new Error("missing program " + id);
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function fetchText(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status + " " + url);
      return res.text();
    });
  }

  function loadPair(key) {
    var pair = PAIRS[key];
    if (!pair) return;
    setStatus("Loading " + key + "…");
    selectProgram(pair.program);
    Promise.all([fetchText(pair.query), fetchText(pair.subject)])
      .then(function (parts) {
        return fillPaste("query", parts[0]).then(function () {
          return fillPaste("subject", parts[1]);
        });
      })
      .then(function () {
        return waitSourceReady("query").then(function () {
          return waitSourceReady("subject");
        });
      })
      .then(function () {
        setStatus("Loaded " + key + " samples.");
      })
      .catch(function (err) {
        setStatus("Load failed: " + String(err && err.message ? err.message : err));
      });
  }

  document.getElementById("losat-blast-lab-bar")?.addEventListener("click", function (ev) {
    var btn = ev.target;
    if (!(btn instanceof HTMLButtonElement)) return;
    var key = btn.getAttribute("data-sample");
    if (key) loadPair(key);
  });
})();
`
  fs.writeFileSync(out, source)
}

patchManifest()
patchIndexHtml()
writeLabSamplesJs()
console.log("Patched web/ for losat-blast-lab")