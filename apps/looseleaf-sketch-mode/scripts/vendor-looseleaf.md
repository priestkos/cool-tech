# Vendoring Looseleaf (pinned registry install)

**Pin:** `4bdb647940e2fefb3cebb394f3bad25c766a27d2`  
**Commit time (author):** 2026-11-01 10:25:53 -0800 — *Let long words wrap in the docs on phones*

## Steps

1. Clone upstream outside this repo: `git clone https://github.com/kevintngo/looseleaf.git /tmp/looseleaf`
2. `git -C /tmp/looseleaf checkout 4bdb647940e2fefb3cebb394f3bad25c766a27d2`
3. Copy `public/r/` to a scratch tree served at `http://localhost:8787/r/{name}.json`, rewriting registry dependency URLs from `https://kevintngo.github.io/looseleaf/r/` to the local server.
4. Temporarily point `components.json` at `@looseleaf`: `http://localhost:8787/r/{name}.json` with aliases under `@/looseleaf/…` and CSS file `src/looseleaf.css`.
5. Install items (shadcn **4.22.1**):

   `@looseleaf/button @looseleaf/tabs @looseleaf/switch @looseleaf/slider @looseleaf/card @looseleaf/dialog @looseleaf/form @looseleaf/input @looseleaf/label @looseleaf/textarea @looseleaf/badge @looseleaf/sonner`

   plus `@looseleaf/looseleaf-theme` for CSS.

6. Copy `src/lib/utils.ts` → `src/looseleaf/lib/utils.ts` (shadcn does not create it).
7. Copy `LICENSE` → `THIRD_PARTY_LICENSES/looseleaf-LICENSE.txt`, fonts → `public/fonts/`, fix `kevin-sans.css` URLs to `/fonts/…`.
8. Restore plain `components.json` (no localhost registry).
9. **Manual edit (documented):** `src/looseleaf/lib/ink/react/defs.tsx` — set `KEVIN_SANS_CSS` to `/fonts/kevin-sans.css` so production bundles never embed the GitHub Pages host.

10. `node scripts/prune-looseleaf-import-graph.mjs` — drop vendored files not reachable from `shell/main.tsx`, `plain-main.tsx`, or `sketch-main.tsx`.

Run `./scripts/vendor-looseleaf.sh` then the prune script to repeat (requires `/tmp/looseleaf` and Python for the local registry server).
