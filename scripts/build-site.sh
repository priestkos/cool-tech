#!/usr/bin/env bash
# Build every app into one static site tree for Cloudflare Pages.
#
#   scripts/build-site.sh [out-dir]     # default: site-dist/
#   npx wrangler pages deploy site-dist --project-name cool-tech
#
# Each app is built with --base=/apps/<slug>/ so its assets resolve under the
# deployed path. Every app is built and copied; scripts/make-index.mjs leaves
# server apps off the live link list.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Prefix for APP_BUILD_PATH: app node_modules/.bin, then repo root (app wins), trailing ':'.
app_build_path() {
  local dir="$1"
  local path_prefix=""
  if [ -d "$dir/node_modules/.bin" ]; then
    path_prefix="$dir/node_modules/.bin"
  fi
  if [ -d "$ROOT/node_modules/.bin" ]; then
    if [ -n "$path_prefix" ]; then
      path_prefix="$path_prefix:$ROOT/node_modules/.bin"
    else
      path_prefix="$ROOT/node_modules/.bin"
    fi
  fi
  if [ -n "$path_prefix" ]; then
    printf '%s:' "$path_prefix"
  fi
}

# Login shells source /etc/profile, which on Debian may replace PATH. Prepend bins inside -lc.
run_bash_lc_build() {
  local app_dir="$1"
  local cmd="$2"
  export APP_BUILD_PATH="$(app_build_path "$app_dir")"
  export APP_BUILD_CMD="$cmd"
  bash -lc 'export PATH="${APP_BUILD_PATH}${PATH}"; bash -c "$APP_BUILD_CMD"'
}

OUT="${1:-$ROOT/site-dist}"
OUT="$(realpath -m "$OUT")"
PARENT="$(dirname "$OUT")"
LOGS="$PARENT/site-build-logs"
mkdir -p "$PARENT" "$LOGS" || exit 1
STAGE="$(mktemp -d "$PARENT/.site-build.XXXXXXXX")" || exit 1
trap 'rm -rf -- "$STAGE"' EXIT
mkdir -p "$STAGE/apps" || exit 1
: > "$LOGS/status.tsv"
failed=0
neverdeployed=$(node "$ROOT/scripts/make-index.mjs" --neverdeployed-slugs) || exit 1
mapfile -t neverdeployed_slugs <<< "$neverdeployed"

for dir in "$ROOT"/apps/*/; do
  slug=$(basename "$dir")
  for neverdeployed_slug in "${neverdeployed_slugs[@]}"; do
    if [ "$slug" = "$neverdeployed_slug" ]; then
      printf '%s\tSKIP\tneverdeployed\n' "$slug" | tee -a "$LOGS/status.tsv"
      continue 2
    fi
  done
  log="$LOGS/$slug.log"
  : > "$log"
  echo "=== $slug ===" >> "$log"

  if ! ( cd "$dir" && bun install >> "$log" 2>&1 ); then
    printf '%s\tFAIL\tinstall\n' "$slug" | tee -a "$LOGS/status.tsv"
    failed=1
    continue
  fi

  # A previous build must never satisfy this run's dist check. Refuse non-build
  # objects here rather than recursively deleting an unexpected user directory.
  if [ -L "$dir/dist" ] || { [ -e "$dir/dist" ] && [ ! -d "$dir/dist" ]; }; then
    echo "unsafe dist path for $slug" >&2; exit 1
  fi
  rm -rf -- "$dir/dist" || exit 1
  # Pass --base to vite. Default scripts accept it via "bun run build -- --base=…".
  # Custom scripts must still run their pre/post steps; inject base into "vite build"
  # when extra args would land on a trailing non-vite command instead.
  build_script=$( cd "$dir" && node -e "process.stdout.write(require('./package.json').scripts?.build ?? '')" 2>/dev/null )
  base="/apps/$slug/"
  if [ "$build_script" = "tsc -b && vite build" ]; then
    ( cd "$dir" && bun run build -- --base="$base" >> "$log" 2>&1 )
    rc=$?
  elif printf '%s' "$build_script" | grep -qE 'vite build'; then
    if printf '%s' "$build_script" | grep -qE 'vite build &&'; then
      augmented=$(node -e "const s=process.argv[1],b=process.argv[2];process.stdout.write(s.replace(/\\bvite build\\b/g,'vite build --base='+JSON.stringify(b)))" "$build_script" "$base")
      echo "note: custom build with vite base injected: $augmented" >> "$log"
      (
        cd "$dir" || exit 1
        run_bash_lc_build "$dir" "$augmented" >> "$log" 2>&1
      )
      rc=$?
    else
      echo "note: custom build via bun run build -- --base=$base ($build_script)" >> "$log"
      ( cd "$dir" && bun run build -- --base="$base" >> "$log" 2>&1 )
      rc=$?
    fi
  else
    echo "note: no vite in build script; running as-is ($build_script)" >> "$log"
    ( cd "$dir" && bun run build >> "$log" 2>&1 )
    rc=$?
  fi
  if [ $rc -ne 0 ]; then
    printf '%s\tFAIL\tbuild\n' "$slug" | tee -a "$LOGS/status.tsv"
    failed=1
    continue
  fi
  if [ ! -f "$dir/dist/index.html" ]; then
    printf '%s\tFAIL\tno-dist\n' "$slug" | tee -a "$LOGS/status.tsv"
    failed=1
    continue
  fi

  mkdir -p "$STAGE/apps/$slug" || exit 1
  cp -a "$dir/dist/." "$STAGE/apps/$slug/" || exit 1
  printf '%s\tOK\t-\n' "$slug" | tee -a "$LOGS/status.tsv"
done

echo
awk -F'\t' '{c[$2]++} END {for (k in c) print "  " k, c[k]}' "$LOGS/status.tsv"
if [ "$failed" -ne 0 ]; then
  echo "build failed; leaving $OUT unchanged" >&2
  exit 1
fi
node "$ROOT/scripts/make-index.mjs" "$STAGE" "$LOGS/status.tsv" || exit 1
python3 "$ROOT/scripts/publish-site.py" "$STAGE" "$OUT" || exit 1
echo "site tree: $OUT"
