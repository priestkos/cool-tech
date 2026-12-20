"""Local JSON API for the vendored Anagram Ettin detector."""

from __future__ import annotations

import json
import logging
import os
import sys
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

# Vendored upstream package (import graph pruned to detect-only).
VENDOR = Path(__file__).resolve().parents[1] / "vendor" / "anagram" / "src"
if str(VENDOR) not in sys.path:
    sys.path.insert(0, str(VENDOR))

from server.analyze import analyze_text, health_payload  # noqa: E402

LOG = logging.getLogger("anagram-lab")
MAX_TEXT_LEN = 20_000
GENERIC_ERROR = "Analysis failed. Check server logs for details."
HOST = os.environ.get("ANAGRAM_LAB_API_HOST", "127.0.0.1")
PORT = int(os.environ.get("ANAGRAM_LAB_API_PORT", "5199"))


def _read_json_body(handler: BaseHTTPRequestHandler) -> dict[str, Any] | None:
    length = int(handler.headers.get("Content-Length", "0"))
    if length <= 0:
        return None
    raw = handler.rfile.read(length)
    try:
        parsed = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    if not isinstance(parsed, dict):
        return None
    return parsed


def _send_json(handler: BaseHTTPRequestHandler, status: int, payload: dict[str, Any]) -> None:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


class Handler(BaseHTTPRequestHandler):
    server_version = "anagram-detector-lab/1.0"

    def log_message(self, fmt: str, *args: object) -> None:
        LOG.info("%s - %s", self.address_string(), fmt % args)

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/health":
            _send_json(self, 200, health_payload())
            return
        _send_json(self, 404, {"error": "Not found"})

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path != "/api/analyze":
            _send_json(self, 404, {"error": "Not found"})
            return
        data = _read_json_body(self)
        if data is None:
            _send_json(self, 400, {"error": "Expected a JSON object body."})
            return
        text = data.get("text")
        if not isinstance(text, str) or not text.strip():
            _send_json(self, 400, {"error": "Field \"text\" must be a non-empty string."})
            return
        if len(text) > MAX_TEXT_LEN:
            _send_json(
                self,
                400,
                {"error": f"Text exceeds maximum length of {MAX_TEXT_LEN} characters."},
            )
            return
        try:
            started = time.perf_counter()
            result = analyze_text(text)
            result["timing_ms"] = {
                **result.get("timing_ms", {}),
                "total": round((time.perf_counter() - started) * 1000, 2),
            }
            _send_json(self, 200, result)
        except Exception:
            LOG.error("analyze failed\n%s", traceback.format_exc())
            _send_json(self, 500, {"error": GENERIC_ERROR})


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    LOG.info("Anagram lab API listening on http://%s:%s", HOST, PORT)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()