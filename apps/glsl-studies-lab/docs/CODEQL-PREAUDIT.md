# CodeQL pre-audit — glsl-studies Lab

Re-checked after pruning unused vendored GLSL (Dec 17, 2026). Scope: `src/` and `vendor/glsl-studies/tools/renderer.js` only.

| # | Rule | Status |
|---|------|--------|
| 1 | `js/bad-code-sanitization` | Catalog JSON module import / fetch only; no script injection. |
| 2 | `js/bad-tag-filter` | No regex HTML sanitization. |
| 3 | `js/incomplete-multi-character-sanitization` | N/A |
| 4 | `js/double-escaping` | N/A |
| 5 | `js/incomplete-url-scheme-check` | No dynamic untrusted URL schemes. |
| 6 | `js/incomplete-url-substring-sanitization` | Shader URLs: catalog paths + `BASE_URL` only. |
| 7 | `js/stack-trace-exposure` | Static SPA; compile errors as plain status text. |
| 8 | `js/xss-through-dom` | Titles/source via React text / `<pre>`; no `innerHTML` with user data. |
| 9 | `js/regex-injection` | Search uses string includes, not `RegExp(user)`. |
| 10 | `js/insecure-randomness` | Shuffle uses `crypto.getRandomValues`. |
| 11 | Vendored hygiene | **775 unused vendor `.glsl` removed**; only `renderer.js` + legal docs remain under `vendor/`. |
| 12 | Dependency advisories | `vite@8.4.2`; `bun audit` clean in `lockfile-age-audit.json`. |