# pqckit Vault Lab — plan

## Goal

Interactive browser lab for `@pqckit/core@0.1.0`: ML-KEM encrypt/decrypt with ciphertext inspection, ML-DSA and SLH-DSA sign/verify, live classical size comparison via WebCrypto, and a tamper demo — static Vite app, no runtime network.

## MVP (in)

- Key-pair generation (encryption + signing).
- Encrypt/decrypt with `pqct_` format inspector per upstream `docs/formats.md`.
- Sign/verify: ML-DSA-65 and SLH-DSA-SHA2-128s (representative SLH-DSA).
- WebCrypto-measured RSA-2048 and P-256 key/signature sizes vs pqckit.
- Tamper one byte → decrypt/verify failure.
- Safety banner; `UPSTREAM.md`, lockfile age audit, tracking JSON.

## Out

- Server-side or Edge runtime.
- Storing real secrets; file encryption streams.
- Every SLH-DSA variant in the UI (covered in docs via `PQC.algorithms()`).

## Stack

- Bun + Vite + React + shadcn minimalist preset.
- `@pqckit/core` browser entry (embedded WASM).

## Tasks

1. Scaffold app + pin `@pqckit/core@0.1.0`.
2. Lib: ciphertext parser, classical sizes, tamper helper.
3. Vault UI sections + lazy PQC load.
4. Unit tests, typecheck, build, lockfile audit, screenshot/video in `docs/`.