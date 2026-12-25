/* LOSAT Blast Lab: load bundled FASTA into the real LOSAT paste inputs. */
(function () {
  var BASE = "/apps/losat-blast-lab/";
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
