# Air Schlieren Lab

Static WebGPU lab for [**Air**](https://github.com/CyrisXD/Air) (MIT): schlieren-style imaging from dot-screen deflection, with a mock heat plume and optional live webcam.

Pinned upstream: commit `ebbaf58492e1415486a7099f2a957d4de485ba9c`. See [UPSTREAM.md](./UPSTREAM.md).

## Commands

```bash
cd apps/air-schlieren-lab
bun install
bun run dev
bun run test
bun run typecheck
bun run build
bun run audit:lockfile
bun run verify:software-gpu   # after build; headless Chromium + SwiftShader WebGPU
```

## Modes

- **Mock camera** — synthetic dot field and Air's simulated warm plume (default).
- **Live webcam** — requests camera only in this mode; runs vendored `gpu.js` compute shader; stops tracks when switching back to mock.

## Controls

Sensitivity, dot density, color map, pause/freeze, PNG snapshot.

Independent demo — not affiliated with CyrisXD.