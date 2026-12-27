# Upstream: export2 @ 8c2c2e5

| Field | Value |
| --- | --- |
| Repository | https://github.com/wrong-nebula/export2 |
| Commit | `8c2c2e57166c54d064d0dd4d556baae39c490111` |
| Commit time (UTC) | 2026-12-24T11:42:51Z |
| License | MIT (`LICENSE`) |
| Source post | https://x.com/WrongNebula/status/2135955588534431950 |

## Vendored import graph (this lab)

Reachable from the production Vite build and runtime WASM load:

| Path | Role |
| --- | --- |
| `public/wasm/export2_wasm.wasm` | Prebuilt engine from upstream `apps/desktop/public/wasm/` at pinned commit |
| `src/export2/export2Wasm.ts` | Main-thread bridge + worker dispatch |
| `src/export2/wasm.worker.ts` | Web Worker hosting WASM (binary C-ABI) |
| `src/export2/jsonWasmDispatch.ts` | Cool-tech allowlisted JSON WASM entrypoint dispatch |
| `src/export2/types.ts` | Shared TypeScript types for inspect/process ops |
| `src/export2/samples.ts` | Bundled sample asset bytes (SVG, PNG, GLB, ASE subset in UI) |

## Pruned (not shipped)

- Entire Rust workspace (`crates/`, `Cargo.*`)
- Desktop/Tauri app (`apps/desktop/src-tauri`, React studio UI)
- Companion WASM: `clipen_wasm.wasm`, `hullyeah.wasm`
- `wrongStack.ts`, `hullyeah-3d`, tests, docs, examples, CI

## WASM integrity

| File | SHA-256 | Bytes |
| --- | --- | --- |
| `export2_wasm.wasm` | `ec94d319d005c90f401e69778b056845409169d150e65cfbae0ec5f85a3b8b38` | 3,047,198 |

Under Cloudflare Pages per-file limit (26,214,400 bytes).

## Vendored patches (cool-tech lab)

1. **`js/unvalidated-dynamic-method-call` (CodeQL #174):** Upstream `wasm.worker.ts` / `export2Wasm.ts` called `ex[fnName](ptr, len)` for JSON WASM entrypoints. This lab adds `src/export2/jsonWasmDispatch.ts` with an exhaustive `switch` over `JsonFnName` and uses `invokeJsonWasmFn()` from both the worker and main-thread fallback in `export2Wasm.ts`.

Lab-specific UI lives under `src/` outside the vendored `export2/` bridge files above.