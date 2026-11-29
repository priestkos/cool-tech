# Third-party licenses

## unkernel (`unkernel@0.2.0-261126-fd204d3`)

npm SPDX: **MIT AND GPL-2.0-only**

- **JavaScript SDK** (`js/`, `web/`, this app's imports from `unkernel/web`): MIT — see `licenses/unkernel-LICENSE-MIT`.
- **Shipped kernel** (`unkernel.wasm`, Linux 7.3.4 + busybox base initramfs): **GPL-2.0-only** — see `licenses/unkernel-LICENSE`. Do not relicense the kernel binary.
- **Additional wasm** (`virgl.wasm`, `kwvk-naga.wasm`): notices in `licenses/unkernel-THIRD-PARTY.md`.

## Distro images

`alpine.erofs` and optional `debian.erofs` are distribution root filesystems; packages inside them carry their upstream licenses (Alpine / Debian).

## This demo

Application code in this directory (excluding copied license texts and binary assets) is part of the cool-tech monorepo demo collection. This is an **independent** lab, not an official unkernel product.