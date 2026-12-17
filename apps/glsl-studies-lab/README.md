# glsl-studies Lab

Searchable gallery of [GLSL Studies](https://github.com/gokayfem/glsl-studies) shaders with live WebGL2 rendering (upstream `StudyRenderer`).

```bash
cd apps/glsl-studies-lab
bun install
bun run dev
# open http://127.0.0.1:5173/apps/glsl-studies-lab/
```

Production build (Cloudflare Pages path):

```bash
bun run build -- --base=/apps/glsl-studies-lab/
bun run preview
```

Tests: `bun test`, `bun run typecheck`, `bun run smoke` (after build).