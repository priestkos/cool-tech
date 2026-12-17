#!/usr/bin/env python3
"""Vendor glsl-studies @ pin and emit catalog + assembled shader files (no preview JPGs)."""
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


def collect_glsl_paths(studies: dict, root: Path) -> set[str]:
    groups = {key.split("/")[0] for key in studies}
    files: set[str] = set()
    for group in groups:
        base = root / group
        if not base.is_dir():
            continue
        for path in base.rglob("*.glsl"):
            files.add(path.relative_to(root).as_posix())
    common = root / "common"
    if common.is_dir():
        for path in common.rglob("*.glsl"):
            files.add(path.relative_to(root).as_posix())
    for key in studies:
        item = studies[key]
        for field in ("path", "live"):
            rel = item.get(field)
            if rel and (root / rel).is_file():
                files.add(rel)
    return files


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


def main() -> None:
    ensure_upstream()

    studies = catalog()
    glsl_paths = collect_glsl_paths(studies, UPSTREAM)

    if VENDOR.exists():
        shutil.rmtree(VENDOR)
    VENDOR.mkdir(parents=True)

    for name in ("LICENSE", "THIRD_PARTY_NOTICES.md", "credit.md"):
        src = UPSTREAM / name
        if src.is_file():
            shutil.copy2(src, VENDOR / name)

    tools = VENDOR / "tools"
    tools.mkdir(parents=True)
    renderer_src = (UPSTREAM / "tools" / "renderer.js").read_text(encoding="utf-8")
    if "export" not in renderer_src:
        renderer_src = renderer_src.rstrip() + "\nexport { StudyRenderer };\n"
    (tools / "renderer.js").write_text(renderer_src, encoding="utf-8")

    for rel in sorted(glsl_paths):
        dest = VENDOR / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(UPSTREAM / rel, dest)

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
    catalog_path = META / "catalog.json"
    catalog_path.write_text(json.dumps(catalog_doc, ensure_ascii=False), encoding="utf-8")

    manifest = VENDOR / "VENDOR_MANIFEST.json"
    manifest.write_text(
        json.dumps(
            {
                "commit": PIN_COMMIT,
                "glslFileCount": len(glsl_paths),
                "studiesInCatalog": len(entries),
                "glslPaths": sorted(glsl_paths),
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Vendored {len(glsl_paths)} GLSL files, {len(entries)} studies -> {VENDOR.relative_to(APP_ROOT)}")


if __name__ == "__main__":
    main()