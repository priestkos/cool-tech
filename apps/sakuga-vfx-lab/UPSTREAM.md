# Sakuga VFX upstream vendoring

| Field | Value |
| --- | --- |
| Repository | https://github.com/finktheartist/sakuga-vfx |
| Commit | `7528b254aad27dbb60273ad37961457139da6680` |
| Commit date (UTC) | `2026-12-10T21:37:35Z` (Dec 11, 2026, 3:07:35 AM IST) |
| License | MIT — Copyright (c) 2026 Justin Finkelman |
| npm package | none (`registry.npmjs.org/sakuga-vfx` → 404) |

## Vendored paths (`vendor/sakuga-vfx/`)

- `LICENSE`
- `core.js` (with documented reduced-motion patch below)
- `registry.json`
- 30 control files: `<name>/<name>.js`

## Pruned (not vendored)

`skills/` (including duplicate `core.js`), `tools/`, `making-of/`, `art/`, `gallery/`, each control’s `index.html` / `README.md`, `toggle/frames.webp`, root docs, `vercel.json`, `.vercelignore`, `.gitignore`, `llms.txt`.

## Control count note

Upstream marketing says “31” controls because the gallery shows `<sakuga-button>` twice (primary + secondary). The repo defines **30** custom elements in **30** files; `registry.json` lists **30** items.

## Reduced-motion patch (`core.js`)

Upstream exposes `SakugaFX.calm` as a getter tied to `prefers-reduced-motion`. The lab adds a manual override for the demo toggle:

```diff
 const reduce = matchMedia('(prefers-reduced-motion: reduce)');
-let calm = reduce.matches; reduce.addEventListener?.('change', (e) => { calm = e.matches; });
+let calmForce = null, calm = false;
+function syncCalm() { calm = calmForce !== null ? !!calmForce : reduce.matches; }
+syncCalm();
+reduce.addEventListener?.('change', () => { if (calmForce === null) syncCalm(); });

 // … api export …
-  get P() { return P; }, get calm() { return calm; }, get now() { return now; },
+  get P() { return P; }, get calm() { return calm; }, set calm(v) { calmForce = v; syncCalm(); }, get now() { return now; },
+  setCalm(v) { calmForce = !!v; syncCalm(); }, clearCalm() { calmForce = null; syncCalm(); },
```

Embedded copies inside control scripts still short-circuit when `window.SakugaFX.version >= 2`; only the first-loaded `core.js` runs this logic.