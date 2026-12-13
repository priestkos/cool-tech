# Upstream: Hallmark

| Field | Value |
|-------|--------|
| Repository | https://github.com/Nutlope/hallmark |
| Commit | `04977e15f3dfd6ee4b74c887dac3eb52665d6c92` |
| Committed (UTC) | 2026-11-11T11:56:04Z |
| License | MIT |
| Vendored path | `vendor/hallmark/skills/hallmark/` |

Sai approved this on Dec 5, 2026, 9:31 AM IST ("Build both"). Source post: https://x.com/TiagerBao/status/2128081740275355796

MIT license text is preserved in `vendor/hallmark/LICENSE` and `vendor/hallmark/skills/hallmark/LICENSE`.

## Local patches (cool-tech / CodeQL)

Applied on top of commit `04977e15` without changing upstream semantics for Hallmark lint gates.

| Alert(s) | Rule | Change |
|----------|------|--------|
| #49 | `js/regex-injection` | `picture.mjs`: build theme slug `RegExp` with `escRe(slug)`. |
| #50–#55 | `js/bad-tag-filter` | `html-safe.mjs` + `sloplint.mjs` / `refcheck.mjs`: scanner (no regex tag filters) for HTML comments (`-->` / `--!>`), case-insensitive `script`/`style` blocks with whitespace in closers, and generic tag removal; repeated stripping until stable. `refcheck.mjs` gate-63 sample-copy arrows use `hasArrowInSampleCopy` (`includes('->')`, no `-->` in regex). |
| #56, #57 | `js/double-escaping` | `html-safe.mjs`: decode `&lt;`/`&gt;` before `&amp;` in `decodeHtmlEntities*` (used by `parseHtml` / `plainText`). |
| #58–#62 | `js/incomplete-multi-character-sanitization` | `html-safe.mjs`: `repeatReplace` loops for comments, script/style blocks, and `stripHtmlTags` (used in `refcheck.mjs`, `sloplint.mjs` wiring / emoji gate / script hooks). |

New helper module: `vendor/hallmark/skills/hallmark/scripts/html-safe.mjs`. Replay this table when bumping the vendored commit.