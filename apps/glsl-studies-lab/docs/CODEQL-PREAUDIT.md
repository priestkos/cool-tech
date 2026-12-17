# CodeQL pre-audit — glsl-studies Lab

Checked demo sources under `src/` and kept vendored `vendor/glsl-studies/tools/renderer.js`.

| # | Rule | Status |
|---|------|--------|
| 1 | `js/bad-code-sanitization` | Catalog JSON imported as module / fetch; no inline script injection. |
| 2 | `js/bad-tag-filter` | No regex HTML sanitization. |
| 3 | `js/incomplete-multi-character-sanitization` | N/A |
| 4 | `js/double-escaping` | N/A |
| 5 | `js/incomplete-url-scheme-check` | No dynamic URL schemes from user input. |
| 6 | `js/incomplete-url-substring-sanitization` | Shader URLs built from catalog + `BASE_URL` only. |
| 7 | `js/stack-trace-exposure` | Static app; errors shown as `error.message` in UI only (compile logs). |
| 8 | `js/xss-through-dom` | Titles/source via `textContent` / `<pre>` children; no `innerHTML` with user text. |
| 9 | `js/regex-injection` | Search uses string `.includes`, not `RegExp` from input. |
| 10 | `js/insecure-randomness` | Shuffle uses `crypto.getRandomValues`. |
| 11 | Vendored hygiene | Unused gallery JS/Python pruned; only `renderer.js` kept. |
| 12 | Dependency advisories | `vite@8.4.2`, `bun audit` clean — see `lockfile-age-audit.json`. |