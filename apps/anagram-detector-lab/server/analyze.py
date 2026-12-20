"""Run vendored detect() and shape API responses."""

from __future__ import annotations

import os
import sys
import time
from functools import lru_cache
from pathlib import Path
from typing import Any

VENDOR = Path(__file__).resolve().parents[1] / "vendor" / "anagram" / "src"
if str(VENDOR) not in sys.path:
    sys.path.insert(0, str(VENDOR))

from anagram.detector.checkpoints import REVISIONS, load_model
from anagram.detector.inference import detect

MODEL_ALIAS = os.environ.get("ANAGRAM_MODEL", "anagram-0.4b")
MODEL_REVISION = REVISIONS.get(MODEL_ALIAS, "68493e3c88e4ff439c3d73a3d28a55f0ba00657c")


@lru_cache(maxsize=1)
def _model():
    started = time.perf_counter()
    model = load_model(MODEL_ALIAS, device="cpu", graphs=False)
    load_ms = round((time.perf_counter() - started) * 1000, 2)
    return model, load_ms


def _checkpoint_cached() -> bool:
    try:
        from huggingface_hub import constants, scan_cache_dir

        if constants.HF_HUB_CACHE is None:
            return False
        cache_info = scan_cache_dir()
        for repo in cache_info.repos:
            if repo.repo_id == "cal-data-audit/anagram-detector":
                for revision in repo.revisions:
                    if revision.commit_hash.startswith(MODEL_REVISION[:12]):
                        return True
        return False
    except Exception:
        return False


def health_payload() -> dict[str, Any]:
    loaded = False
    load_ms = None
    try:
        _, load_ms = _model()
        loaded = True
    except Exception:
        loaded = False
    return {
        "ok": loaded,
        "model": MODEL_ALIAS,
        "revision": MODEL_REVISION[:8],
        "device": "cpu",
        "weights_cached": _checkpoint_cached(),
        "weights_loaded": loaded,
        "model_load_ms": load_ms,
    }


def _flatten_segments(original: str, passages: list[dict]) -> list[dict[str, Any]]:
    segments: list[dict[str, Any]] = []
    for passage in passages:
        for segment in passage.get("segments", []):
            label = segment.get("label", "?")
            for start, end in segment.get("source_ranges", []):
                if start is None or end is None:
                    continue
                preview = original[start:end]
                if len(preview) > 120:
                    preview = preview[:117] + "…"
                segments.append(
                    {
                        "label": label,
                        "start": start,
                        "end": end,
                        "length": end - start,
                        "preview": preview,
                    }
                )
    segments.sort(key=lambda row: (row["start"], row["end"]))
    return segments


def _public_verdict(raw: dict[str, Any]) -> str | None:
    verdict = raw.get("verdict")
    status = raw.get("status")
    if verdict in ("Human", "Mixed", "AI"):
        return verdict
    if status == "not_applicable" or verdict is None:
        return "not_applicable"
    if status == "unsupported_language":
        return "not_applicable"
    return "not_applicable"


def analyze_text(text: str) -> dict[str, Any]:
    infer_started = time.perf_counter()
    model, _ = _model()
    raw = detect(model, text)
    infer_ms = round((time.perf_counter() - infer_started) * 1000, 2)

    coverage = raw.get("coverage") or {}
    word_count = int(coverage.get("model_words") or 0)
    segments = _flatten_segments(text, raw.get("passages") or [])
    verdict = _public_verdict(raw)

    return {
        "verdict": verdict,
        "ai_share": raw.get("ai_share"),
        "status": raw.get("status"),
        "language": raw.get("language"),
        "word_count": word_count,
        "character_counts": raw.get("character_counts"),
        "coverage": coverage,
        "findings": raw.get("findings"),
        "segments": segments,
        "passages": raw.get("passages"),
        "timing_ms": {"inference": infer_ms},
        "model": MODEL_ALIAS,
        "revision": MODEL_REVISION[:8],
        "device": "cpu",
        "raw": raw,
    }