# UFO Lenses Lab

Static WebGL2 demo of **[ufo-lenses@0.1.1](https://www.npmjs.com/package/ufo-lenses/v/0.1.1)** — photographic depth of field with six vintage lens profiles, split compare, and click-to-focus.

Upstream: [mesqme/ufo-lenses](https://github.com/mesqme/ufo-lenses) (MIT) · [ufolenses.dev](https://ufolenses.dev)

## Run locally

```bash
cd apps/ufo-lenses-lab
bun install
bun run dev
```

Production build (relative assets for Cloudflare Pages):

```bash
bun run build
bun run preview
```

## Controls

- **Lens profile** — all six prescriptions from ufo-lenses 0.1.1.
- **Focus** / **Aperture** — axial focus in metres and ƒ-number.
- **Compare split** — `compareAt` divider: traced lens blur left, plain disk blur right.
- **Click a shape** in the viewport to focus at its depth.

## Verification

Software-GPU capture (Chromium + SwiftShader):

```bash
bun run verify:capture
```

## Quality gates

```bash
bun run build
bun test
bun audit
node scripts/audit-lockfile-age.mjs
```

See `UPSTREAM.md` for the pinned version and `lockfile-age-audit.json` for lockfile age + audit record.