"""
Phase 1: Backend Güvenlik, Loglama, E-Posta HTML Temizliği ve Türkçe Font Testleri
"""

import json
import threading
import time
import urllib.error
import urllib.request

from core.msg_converter import MsgConverter
from core.utils import format_size, get_logger, register_turkish_reportlab_font
from server import start_server


def test_server_auth_token_and_strict_cors():
    port = 52429
    token = "test-secret-token-123"
    srv = start_server(port, auth_token=token)
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    time.sleep(0.3)

    try:
        # 1. /api/health works without token
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health") as resp:
            assert resp.status == 200

        # 2. Protected POST without token returns 401
        req_no_auth = urllib.request.Request(
            f"http://127.0.0.1:{port}/api/load-pdf",
            data=json.dumps({"path": "missing.pdf"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        try:
            urllib.request.urlopen(req_no_auth)
            assert False, "Expected 401 Unauthorized"
        except urllib.error.HTTPError as err:
            assert err.code == 401

        # 3. Protected POST with valid token passes auth (400/404 from handler, not 401)
        req_with_auth = urllib.request.Request(
            f"http://127.0.0.1:{port}/api/file-sizes",
            data=json.dumps({"paths": []}).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Paralegal-Token": token,
                "Origin": "https://evil.example.com",
            },
        )
        with urllib.request.urlopen(req_with_auth) as resp:
            assert resp.status == 200
            # Evil origin must NOT receive Access-Control-Allow-Origin
            assert resp.headers.get("Access-Control-Allow-Origin") is None

        # 4. Allowed origin receives exact origin (not *)
        req_local_origin = urllib.request.Request(
            f"http://127.0.0.1:{port}/api/file-sizes",
            data=json.dumps({"paths": []}).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Paralegal-Token": token,
                "Origin": f"http://127.0.0.1:{port}",
            },
        )
        with urllib.request.urlopen(req_local_origin) as resp:
            assert resp.status == 200
            assert resp.headers.get("Access-Control-Allow-Origin") == f"http://127.0.0.1:{port}"
    finally:
        srv.shutdown()


def test_sanitize_email_html_strips_external_uris():
    dirty = (
        '<html><body>'
        '<script>alert(1)</script>'
        '<link rel="stylesheet" href="https://tracker.test/a.css">'
        '<img src="https://tracker.test/pixel.png" />'
        '<a href="file:///C:/secret.txt">doc</a>'
        '<div style="background: url(http://evil.test/bg.jpg)">Merhaba</div>'
        '</body></html>'
    )
    cleaned = MsgConverter.sanitize_email_html(dirty)
    assert "<script" not in cleaned.lower()
    assert "<link" not in cleaned.lower()
    assert "https://tracker.test" not in cleaned
    assert "file:///C:/secret.txt" not in cleaned
    assert "http://evil.test" not in cleaned
    assert "Merhaba" in cleaned


def test_turkish_reportlab_font_and_utils():
    reg, bold = register_turkish_reportlab_font()
    assert reg
    assert bold
    assert format_size(0) == "0 B"
    assert format_size(1536) == "1.5 KB"
    logger = get_logger("test_phase1")
    logger.info("Phase 1 logger test")
