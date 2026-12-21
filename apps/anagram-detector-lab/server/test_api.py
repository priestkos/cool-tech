from __future__ import annotations

import json
import threading
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from unittest.mock import patch

from server.detector_stubs import install_detector_stubs

install_detector_stubs()

from server.app import GENERIC_ERROR, MAX_TEXT_LEN, Handler  # noqa: E402


class ApiValidationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.port = cls.httpd.server_address[1]

    @classmethod
    def tearDownClass(cls) -> None:
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join(timeout=2)

    def request(
        self,
        method: str,
        path: str,
        body: bytes | None = None,
        content_type: str | None = "application/json",
    ) -> tuple[int, dict]:
        conn = HTTPConnection("127.0.0.1", self.port, timeout=5)
        headers = {}
        if body is not None:
            headers["Content-Length"] = str(len(body))
            if content_type:
                headers["Content-Type"] = content_type
        conn.request(method, path, body=body, headers=headers)
        response = conn.getresponse()
        payload = json.loads(response.read().decode("utf-8"))
        status = response.status
        conn.close()
        return status, payload

    def post_json(self, payload: object) -> tuple[int, dict]:
        return self.request("POST", "/api/analyze", json.dumps(payload).encode("utf-8"))

    def test_unknown_routes_are_404(self) -> None:
        status, payload = self.request("GET", "/api/missing")
        self.assertEqual(status, 404)
        self.assertEqual(payload["error"], "Not found")
        status, payload = self.request("POST", "/api/health", b"{}")
        self.assertEqual(status, 404)

    def test_health_reports_unloaded_model_without_crashing(self) -> None:
        status, payload = self.request("GET", "/api/health")
        self.assertEqual(status, 200)
        self.assertFalse(payload["ok"])
        self.assertFalse(payload["weights_loaded"])
        self.assertEqual(payload["device"], "cpu")
        self.assertNotIn("Traceback", json.dumps(payload))

    def test_rejects_invalid_bodies(self) -> None:
        status, payload = self.request("POST", "/api/analyze", b"")
        self.assertEqual(status, 400)
        self.assertIn("JSON object", payload["error"])

        status, payload = self.request("POST", "/api/analyze", b"{")
        self.assertEqual(status, 400)

        status, payload = self.post_json(["text"])
        self.assertEqual(status, 400)

        status, payload = self.post_json({"text": 12})
        self.assertEqual(status, 400)
        self.assertIn("non-empty string", payload["error"])

        status, payload = self.post_json({"text": "   "})
        self.assertEqual(status, 400)

    def test_rejects_text_over_max_length(self) -> None:
        status, payload = self.post_json({"text": "a" * (MAX_TEXT_LEN + 1)})
        self.assertEqual(status, 400)
        self.assertIn(str(MAX_TEXT_LEN), payload["error"])

    def test_accepts_max_length_and_returns_stubbed_analysis(self) -> None:
        text = "a" * MAX_TEXT_LEN
        fake = {"verdict": "Human", "segments": [], "timing_ms": {"inference": 1.0}}
        with patch("server.app.analyze_text", return_value=fake) as mocked:
            status, payload = self.post_json({"text": text})
        self.assertEqual(status, 200)
        mocked.assert_called_once_with(text)
        self.assertEqual(payload["verdict"], "Human")
        self.assertIn("total", payload["timing_ms"])

    def test_analyze_failure_hides_internal_error(self) -> None:
        with patch("server.app.analyze_text", side_effect=RuntimeError("secret stack")):
            status, payload = self.post_json({"text": "Enough words to analyze here."})
        self.assertEqual(status, 500)
        self.assertEqual(payload["error"], GENERIC_ERROR)
        self.assertNotIn("secret stack", json.dumps(payload))


if __name__ == "__main__":
    unittest.main()
