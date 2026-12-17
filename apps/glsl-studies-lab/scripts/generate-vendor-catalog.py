#!/usr/bin/env python3
"""Emit catalog + public assembled shaders from upstream pin; vendor only legal + renderer."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

PIN_COMMIT = "1dd7db63d48a661fd8d94471dfb5574ec6803c52"
APP_ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = Path(os.environ.get("GLSL_UPSTREAM", "/tmp/glsl-studies-upstream"))
VENDOR = APP_ROOT / "vendor" / "glsl-studies"
PUBLIC = APP_ROOT / "public"
SHADERS = PUBLIC / "shaders"
META = APP_ROOT / "src" / "generated"

sys.path.insert(0, str(UPSTREAM / "tools"))
from studies import animated, catalog, defaults  # noqa: E402


def slug_key(key: str) -> str:
    return key.replace("/", "-")


def ensure_upstream() -> None:
    if (UPSTREAM / ".git").is_dir():
        return
    UPSTREAM.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["git", "clone", "--depth", "1", "https://github.com/gokayfem/glsl-studies.git", str(UPSTREAM)],
        check=True,
    )
    subprocess.run(
        ["git", "fetch", "--depth", "1", "origin", PIN_COMMIT],
        cwd=UPSTREAM,
        check=True,
    )
    subprocess.run(["git", "checkout", PIN_COMMIT], cwd=UPSTREAM, check=True)


def prune_vendor_glsl() -> int:
    removed = 0
    if not VENDOR.is_dir():
        return removed
    for path in VENDOR.rglob("*.glsl"):
        path.unlink()
        removed += 1
    for path in sorted(VENDOR.rglob("*"), reverse=True):
        if path.is_dir() and not any(path.iterdir()):
            path.rmdir()
    manifest = VENDOR / "VENDOR_MANIFEST.json"
    if manifest.is_file():
        manifest.unlink()
        removed += 1
    return removed


def sync_vendor_legal_and_renderer() -> None:
    VENDOR.mkdir(parents=True, exist_ok=True)
    for name in ("LICENSE", "THIRD_PARTY_NOTICES.md", "credit.md"):
        src = UPSTREAM / name
        if src.is_file():
            shutil.copy2(src, VENDOR / name)

    tools = VENDOR / "tools"
    tools.mkdir(parents=True, exist_ok=True)
    renderer_src = (UPSTREAM / "tools" / "renderer.js").read_text(encoding="utf-8")
    if "export" not in renderer_src:
        renderer_src = renderer_src.rstrip() + "\nexport { StudyRenderer };\n"
    (tools / "renderer.js").write_text(renderer_src, encoding="utf-8")


def main() -> None:
    ensure_upstream()
    studies = catalog()

    prune_vendor_glsl()
    sync_vendor_legal_and_renderer()

    SHADERS.mkdir(parents=True, exist_ok=True)
    for old in SHADERS.glob("*.glsl"):
        old.unlink()

    META.mkdir(parents=True, exist_ok=True)
    entries = []
    for key in sorted(studies.keys()):
        item = studies[key]
        source, kind = animated(studies, key)
        shader_name = f"{slug_key(key)}.glsl"
        (SHADERS / shader_name).write_text(source, encoding="utf-8")
        group = key.split("/")[0]
        entries.append(
            {
                "id": key,
                "title": item["title"],
                "collection": group,
                "kind": kind,
                "shaderPath": f"shaders/{shader_name}",
                "defaults": defaults(key),
            }
        )

    catalog_doc = {
        "upstreamCommit": PIN_COMMIT,
        "studyCount": len(entries),
        "studies": entries,
    }
    (META / "catalog.json").write_text(json.dumps(catalog_doc, ensure_ascii=False), encoding="utf-8")
    print(
        f"Generated {len(entries)} public shaders + catalog; vendor keeps legal + renderer only "
        f"({VENDOR.relative_to(APP_ROOT)})"
    )


if __name__ == "__main__":
    main()