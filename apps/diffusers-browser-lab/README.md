# Diffusers.js Browser Lab

Static Vite demo for [`@huggingface/diffusers@0.0.1-preview.1`](https://www.npmjs.com/package/@huggingface/diffusers): WebGPU diagnostics, a checkpoint workbench, and an IndexedDB gallery. The package is installed from npm; see [UPSTREAM.md](./UPSTREAM.md).

## Run

```bash
cd apps/diffusers-browser-lab
bun install
bun run dev
```

```bash
bun run typecheck
bun test
bun run build
bun run build -- --base=/apps/diffusers-browser-lab/
bun run smoke:browser
bun run capture:docs
bun run audit:lockfile
```

## Runtime

- Generation needs a WebGPU browser. `probeWebGpu()` asks for Chrome or Edge on HTTPS or localhost, and notes `chrome://flags/#enable-unsafe-webgpu` when `navigator.gpu` is missing.
- `createPipeline` calls `DiffusionPipeline.from_pretrained` or `ModularPipeline.from_pretrained`. Weights download from Hugging Face on first load. Approximate sizes live in `src/lib/checkpoints.ts` (about 2.8 GB for the default Bonsai 1-bit id, up to about 13 GB for some GGUF ids).
- Checkpoint ids that contain `ideogram` are gated. The Hugging Face token field is kept in React state for that session and is sent only for those ids.
- Generated PNGs are stored in IndexedDB (`diffusers-browser-lab` / `gallery`).

The UI bundle is static. A Pages deploy still needs the visitor's browser to reach Hugging Face and to expose WebGPU.
