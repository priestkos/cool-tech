"""Stub the vendored detector so API tests do not load model weights."""

from __future__ import annotations

import sys
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def install_detector_stubs() -> None:
    if "anagram.detector.checkpoints" in sys.modules:
        return

    anagram = types.ModuleType("anagram")
    detector = types.ModuleType("anagram.detector")
    checkpoints = types.ModuleType("anagram.detector.checkpoints")
    inference = types.ModuleType("anagram.detector.inference")

    checkpoints.REVISIONS = {
        "anagram-0.4b": "68493e3c88e4ff439c3d73a3d28a55f0ba00657c",
    }

    def load_model(*_args, **_kwargs):
        raise RuntimeError("detector weights are not loaded in unit tests")

    def detect(*_args, **_kwargs):
        raise RuntimeError("detect() is not available in unit tests")

    checkpoints.load_model = load_model
    inference.detect = detect

    sys.modules["anagram"] = anagram
    sys.modules["anagram.detector"] = detector
    sys.modules["anagram.detector.checkpoints"] = checkpoints
    sys.modules["anagram.detector.inference"] = inference
