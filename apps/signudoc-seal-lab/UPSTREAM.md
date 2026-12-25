# SignuDoc upstream (import-graph vendoring)

## Source

- Repository: https://github.com/nyllon-software/SignuDoc (MIT)
- Pinned commit: [`ab249876272c884d245ada0bf3473ccf175065f6`](https://github.com/nyllon-software/SignuDoc/tree/ab249876272c884d245ada0bf3473ccf175065f6) (2026-12-22)

## Vendored layout (`src/signudoc/`)

Only modules reachable from the lab app import graph are kept (no full SignuDoc tree):

| File | Upstream |
|------|----------|
| `canonical-json.ts` | `src/lib/utils/canonical-json.ts` |
| `audit-chain.ts` | Hash-chain helpers from `src/lib/services/audit.ts` (browser `sha256-sync` instead of `node:crypto`) |
| `pdf-coords.ts` | `src/lib/utils/pdf-coords.ts` (subset: clamp, place, `normalizedRectToPdfRect`) |
| `field-types.ts` | Lab subset of field placement types (aligned with `src/lib/schemas/field.ts`) |
| `sha256-sync.ts` | Lab-only WebCrypto SHA-256 for chained audit hashes |

## Pruned

Production-only code: Postgres audit persistence, PAdES/`pdf-seal.ts`, Next.js routes, webhooks, templates UI, and all other paths under the upstream repo.

## Demo adaptations

- Browser `sha256-sync` + offline `lab-store` instead of `recordAuditEvent`
- `pdf-lib` certificate export instead of production sealing