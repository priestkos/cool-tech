# glsl-studies Lab

Searchable gallery of [GLSL Studies](https://github.com/gokayfem/glsl-studies) shaders with live WebGL2 rendering through the vendored `StudyRenderer`. Pin `1dd7db6` and committed shader paths are in [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/glsl-studies-lab
bun install
bun run dev
```

Vite `base` is `/apps/glsl-studies-lab/` and the dev server binds `127.0.0.1`. Open `http://127.0.0.1:5173/apps/glsl-studies-lab/`. Shader URLs are `` `${import.meta.env.BASE_URL}${shaderPath}` ``.

```bash
bun run typecheck
bun test src/lib
bun run build
bun run build -- --base=/apps/glsl-studies-lab/
bun run preview
bun run smoke
bun run capture:docs
bun run audit:lockfile
```

## Build

`prebuild` runs `python3 scripts/generate-vendor-catalog.py`. That script reads `GLSL_UPSTREAM` or `/tmp/glsl-studies-upstream`. If the checkout is missing, it clones `https://github.com/gokayfem/glsl-studies.git` and checks out the pin. `public/shaders/` and `src/generated/catalog.json` are already committed for the gallery; the site build still runs `prebuild` because `build` is `tsc -b && vite build`.

## GPU

`StudyRenderer` calls `canvas.getContext("webgl2")`. Without WebGL2 the lab shows `WEBGL2_UNAVAILABLE_MESSAGE`.
