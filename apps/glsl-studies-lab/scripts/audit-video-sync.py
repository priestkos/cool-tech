#!/usr/bin/env python3
"""Fail if extracted demo frames show canvas pixels that don't match the active study segment."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    raise SystemExit("Install Pillow") from None


def crop_mean(img: Image.Image, box: tuple[int, int, int, int]) -> float:
    region = img.crop(box).convert("RGB")
    px = region.getdata()
    return sum(sum(p) for p in px) / (len(px) * 3)


def main() -> None:
    meta_path = Path(sys.argv[1])
    video_path = Path(sys.argv[2])
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    segments: list[dict] = meta.get("videoSegments") or []
    canvas_box = tuple(meta.get("canvasCropBox") or [700, 200, 1260, 560])
    if not segments:
        raise SystemExit("Missing videoSegments in capture meta")

    frames_dir = meta_path.parent / "_audit-frames"
    frames_dir.mkdir(exist_ok=True)
    pattern = str(frames_dir / "f-%04d.png")
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(video_path), "-vf", "fps=3", pattern],
        check=True,
        capture_output=True,
    )
    frames = sorted(frames_dir.glob("f-*.png"))
    if not frames:
        raise SystemExit("No frames extracted")

    fps = 3
    mismatches: list[str] = []
    for idx, frame_path in enumerate(frames):
        t = idx / fps
        active = None
        for seg in segments:
            start = seg["startSec"]
            end = seg["endSec"]
            if start <= t < end:
                active = seg
                break
        if not active:
            continue
        img = Image.open(frame_path)
        mean = crop_mean(img, canvas_box)  # type: ignore[arg-type]
        expected = active["canvasMean"]
        tol = max(18, expected * 0.22)
        for other in segments:
            if other is active:
                continue
            if abs(mean - other["canvasMean"]) < abs(mean - expected):
                mismatches.append(
                    f"t={t:.2f}s title={active['title']!r} canvas_mean={mean:.1f} "
                    f"closer to {other['title']!r} ({other['canvasMean']:.1f}) than "
                    f"expected {expected:.1f}"
                )
                break

    import shutil

    shutil.rmtree(frames_dir, ignore_errors=True)
    if mismatches:
        print("\n".join(mismatches[:20]), file=sys.stderr)
        raise SystemExit(f"{len(mismatches)} frame(s) fail title/canvas sync audit")
    print(f"video sync ok ({len(frames)} frames, {len(segments)} segments)")


if __name__ == "__main__":
    main()