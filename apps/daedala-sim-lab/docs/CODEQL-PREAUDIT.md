# CodeQL pre-audit — Daedala Sim Lab

Audited Dec 16, 2026 across `apps/daedala-sim-lab/src/**`, `scripts/**`, and kept `vendor/daedala/src/**` + `packs/*/web/src/**` (upstream example pages).

| # | Rule | Result |
|---|------|--------|
| 1 | `js/bad-code-sanitization` | **Pass** — no JSON/string interpolation into `<script>`; shell `fail()` uses `esc()` before `innerHTML`. |
| 2 | `js/bad-tag-filter` | **Pass** — no regex tag stripping; upstream `esc()` entity map for static chrome. |
| 3 | `js/incomplete-multi-character-sanitization` | **Pass** — `fail()` builds DOM with `textContent` / `<code>` nodes only (no `innerHTML` or regex tag stripping). |
| 4 | `js/double-escaping` | **Pass** — `esc()` maps `&` first via entity map. |
| 5–6 | URL scheme / substring | **Pass** — no user URL validation in lab shell. |
| 7 | `js/stack-trace-exposure` | **Pass** — static site, no HTTP error responses. |
| 8 | `js/xss-through-dom` | **Pass** — lab React uses controlled inputs; scene `innerHTML` uses escaped upstream strings only. |
| 9 | `js/regex-injection` | **Pass** — no dynamic `RegExp` from user input. |
| 10 | `js/insecure-randomness` | **Pass with note** — `three@0.187.0` from npm (not vendored); vendored `sound/events.js` uses `Math.random()` only for procedural SFX probability, not tokens/IDs. |
| 11 | Vendored hygiene | **Pass** — pruned per `UPSTREAM.md`; no `bin/`, `test/`, `console/` shipped. |

**Deviations:** vendored tree pruned to pack import graph; `ops/index.js` and `package.json` exports trimmed; path-trim patches in `context.js` / `cacheindex.js`; hello `code.js` uses DOM for checks/source lines. npm `three` unchanged. No repo-level CodeQL `paths-ignore`.