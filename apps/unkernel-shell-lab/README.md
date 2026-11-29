# Unkernel Shell Lab

Browser lab for the real [`unkernel`](https://github.com/pithings/unkernel) npm package (`unkernel/web` SDK): boot Alpine Linux in a tab, interactive pty, boot-time progress, exec fixtures, optional framebuffer (glimmer), IndexedDB persistent data disk, safe mode, and optional worker mode. **Independent demo — not official.**

## Goal

Explore Pooya Parsa's unkernel (Linux compiled to WebAssembly) with honest `checkSupport()`, local distro images, no network in the guest, and no fake shell.

## Commands

```bash
cd apps/unkernel-shell-lab
bun install          # fetches & verifies alpine.erofs (postinstall)
bun run dev          # Vite dev server (COOP/COEP headers for worker mode)
bun run typecheck
bun test
bun run build
bun run preview
bun run smoke        # Playwright desktop + mobile (needs build first)
```

Optional Debian image (~77.8 MB) at build/install time:

```bash
FETCH_DEBIAN=1 bun run scripts/fetch-assets.ts
```

## Architecture

- **Stack:** Bun, Vite 8, React 19, shadcn/ui (base-mira), `@xterm/xterm`, `unkernel@0.2.0-261126-fd204d3`.
- **Kernel wasm:** loaded by the SDK from `node_modules/unkernel/dist/unkernel.wasm` via `bundledKernelUrl` (Vite emits it as a bundled asset; not copied into `public/`).
- **Distro images:** `public/distros/alpine.erofs` served as static files; the SDK reads them lazily with HTTP Range requests. Verified SHA-256 at fetch time.
- **Offline:** wasm and alpine image are cached by the browser after first load; no API keys; guest networking is off (`net` omitted).

Shared logic: `lib/unkernel-lab.ts` (tests + UI re-export via `src/lib/unkernel-lab.ts`).

## Package and assets

| Item | Source | Size (approx) | SHA-256 |
|------|--------|---------------|---------|
| `unkernel@0.2.0-261126-fd204d3` | npm | ~15.5 MB unpacked (wasm ~11.3 MB) | `sha512-JVxmDfwEU1O05/mVFd/IB0CwFCoB+EP4yfYw7kvToEJ25CGjkOxqKqP6d2XydgXuYFuBhloBNw0m64usAEdYBg==` |
| `alpine.erofs` | [release v0.2.0-261126-fd204d3](https://github.com/pithings/unkernel/releases/download/v0.2.0-261126-fd204d3/alpine.erofs) | 4 046 848 B | `4253fdcaf3fe289f6a48eb565b5ca1eb43e147e6b9d9985ffbca865b3984a9a8` |
| `debian.erofs` (optional) | same release tag | 77 819 904 B | `18e863fd85a63b26f1b017ad76f560f169e8dde74619f0378f72bfaae22db30d` |

Published: `unkernel@0.2.0-261126-fd204d3` at `2026-11-26T01:06:36.867Z` (>72h before this build).

## Dependency ages (exact pins)

All direct dependencies use exact versions with root `bunfig.toml` `minimumReleaseAge = 259200` (72h). Notable pins (see `package.json` / `bun.lock`):

- `unkernel@0.2.0-261126-fd204d3`
- `react@19.3.1`, `react-dom@19.3.1`
- `vite@8.3.5`, `typescript@6.0.3`
- `@xterm/xterm@5.5.0`, `@xterm/addon-fit@0.10.0`
- `playwright@1.64.1` (dev, smoke only)

## Credits

- [unkernel](https://github.com/pithings/unkernel) · [unkernel.dev](https://unkernel.dev) · [Pooya Parsa (@_pi0_)](https://x.com/_pi0_)
- Discussion post (not by the author): [Guillermo Rauch](https://x.com/rauchg/status/2126416223592473046)

## Licenses

See [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) and `licenses/`.