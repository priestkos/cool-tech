# MegaMemory Graph Lab — plan

## Goal

Local, offline-after-install lab around real `megamemory@1.6.2` with vendored MiniLM and the official d3 explorer UI.

## MVP (in scope)

- Bun + Vite + React shell (shadcn/ui minimalist preset).
- Local lab server: real `createConcept` / `understand` / `buildNodeWithContext`, official explorer routes, vendored d3 + explorer HTML.
- Offline embeddings via `env.allowRemoteModels = false` and `vendor/models/Xenova/all-MiniLM-L6-v2` @ revision `751bff37182d3f1213fa05d7196b954e230abad9`.
- Sample graph seed + reset through official tools only.
- Shell: query UI, ranked hits, concept details, iframe explorer, About panel.
- Bun integration tests against the real package; README + THIRD_PARTY_LICENSES; tracking JSON.

## Out of scope

- Cloudflare Workers, Durable Objects, static hosting, clean-room graph store, MCP stdio server, patching `node_modules/megamemory`.

## Stack

| Piece | Choice |
|-------|--------|
| Runtime | Bun 1.4.4+ |
| UI | Vite 8.3.5, React 19.3.1, shadcn 4.22.1 |
| Memory | npm `megamemory@1.6.2` (git tag `v1.6.2` / `e0bb3c27…`) |
| Embeddings | Vendored `@xenova/transformers` 2.17.2 model tree |
| Explorer | Official `megamemory` web `index.html` + vendored `d3@7.9.0` |

## Tasks (completed)

1. Scaffold app + exact pins + `bunfig.toml` age gate.
2. Vendor model, d3, patched explorer HTML.
3. Lab server + seed + SSE/graph APIs.
4. React shell + proxy dev script.
5. Tests, docs, tracking, PR artifacts.