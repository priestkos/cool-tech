# Puppet Theatre Lab — plan

## Goal

Static Vite + React lab around vendored **nqkane/puppet-theater** @ `40c7488`: live theatre/place/puppet controls, expressions and gestures, plus a short scripted scene via the real `play()` runner.

## MVP

- Six upstream themes, nine places + night, four example puppets (wanderer, usher, rook, pim).
- Explore mode (Theatre API) + Scene mode (real show runner) with play/pause autoplay and mute.
- Unit tests for lab state; smoke + software-GPU docs capture at 1440×900 and 390×844.
- `UPSTREAM.md`, `lockfile-age-audit.json`, `tracking/puppet-theater-lab.json`.

## Stack

Bun, Vite 8, React 19, Tailwind/shadcn chrome; vendored ES-module kit (three.js r187 in vendor tree).

## Deferred

Cloudflare Pages path routing, extra example shows, upstream `capture.mjs` integration.