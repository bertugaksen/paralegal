"""
Paralegal - Local High-Performance API Server
%100 Yerel, sıfır telemetri ve sıfır internet bağımlılığı.
Frontend (React + Tailwind) ile Python motoru (PyMuPDF, KVKK Detector, Converter) arasında köprü kurar.
"""

import hmac
import json
import os
import sys
import urllib.parse
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Optional

from core.routes import RouteHandler
from core.utils import get_logger

MAX_REQUEST_BODY_BYTES = 100 * 1024 * 1024  # 100 MB
_LOGGER = get_logger("server")


def get_base_dir() -> Path:
    """PyInstaller dondurulmuş modu veya geliştirme ortamı temel dizinini döndürür."""
    if getattr(sys, "frozen", False):
        if hasattr(sys, "_MEIPASS"):
            p = Path(sys._MEIPASS)
            if (p / "frontend" / "dist").exists():
                return p
            if (p / "_internal" / "frontend" / "dist").exists():
                return p / "_internal"
        exe_dir = Path(sys.executable).resolve().parent
        if (exe_dir / "frontend" / "dist").exists():
            return exe_dir
        if (exe_dir / "_internal" / "frontend" / "dist").exists():
            return exe_dir / "_internal"
        if hasattr(sys, "_MEIPASS"):
            return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


BASE_DIR = get_base_dir()
DIST_DIR = BASE_DIR / "frontend" / "dist"


class ParalegalHTTPServer(ThreadingHTTPServer):
    """Opsiyonel oturum token'ı taşıyan yerel HTTP sunucusu."""

    def __init__(self, server_address, RequestHandlerClass, auth_token: Optional[str] = None):
        self.auth_token = auth_token
        super().__init__(server_address, RequestHandlerClass)


class ParalegalAPIHandler(SimpleHTTPRequestHandler):
    """Paralegal yerel API ve statik dosya sunucusu."""

    def __init__(self, *args, **kwargs):
        self.router = RouteHandler(self)
        self.get_routes = self.router.get_get_routes()
        self.post_routes = self.router.get_post_routes()
        super().__init__(*args, directory=str(DIST_DIR), **kwargs)

    def log_message(self, format, *args):
        """PyInstaller --noconsole modunda stdout/stderr None olabileceğinden dosya loglayıcısına yazar."""
        try:
            _LOGGER.debug(format, *args)
        except Exception:
            pass

    def _allowed_origin(self) -> Optional[str]:
        origin = self.headers.get("Origin")
        if not origin:
            return None
        port = self.server.server_address[1]
        allowed = {
            f"http://127.0.0.1:{port}",
            f"http://localhost:{port}",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        }
        return origin if origin in allowed else None

    def end_headers(self):
        allowed_origin = self._allowed_origin()
        if allowed_origin:
            self.send_header("Access-Control-Allow-Origin", allowed_origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Paralegal-Token")
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        super().end_headers()

    def _is_authorized(self, params: Optional[Dict[str, Any]] = None) -> bool:
        expected = getattr(self.server, "auth_token", None)
        if not expected:
            return True
        provided = self.headers.get("X-Paralegal-Token", "")
        if not provided and params and "token" in params:
            provided = params["token"][0]
        if not provided:
            return False
        return hmac.compare_digest(str(provided), str(expected))

    def do_OPTIONS(self):
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def _send_json(self, data: Any, status: int = 200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> Optional[Dict[str, Any]]:
        raw_len = self.headers.get("Content-Length", "0")
        try:
            content_len = int(raw_len)
        except (TypeError, ValueError):
            self._send_json({"error": "Geçersiz Content-Length başlığı"}, 400)
            return None

        if content_len < 0:
            self._send_json({"error": "Negatif Content-Length geçersiz"}, 400)
            return None

        if content_len > MAX_REQUEST_BODY_BYTES:
            self._send_json({"error": "İstek gövdesi azami 100 MB sınırını aşıyor"}, 413)
            return None

        if content_len == 0:
            return {}

        body = self.rfile.read(content_len)
        try:
            return json.loads(body.decode("utf-8"))
        except Exception:
            return {"_raw_body": body}

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        params = urllib.parse.parse_qs(parsed.query)

        # Route Match
        if path in self.get_routes:
            if path != "/api/health" and not self._is_authorized(params):
                self._send_json({"error": "Yetkisiz yerel API erişimi"}, 401)
                return
            self.get_routes[path](path, params)
            return

        if not DIST_DIR.exists():
            self._send_json({"error": "Arayüz derlemesi (frontend/dist) bulunamadı"}, 503)
            return

        # Statik dosya sunumu (SPA fallback)
        target_file = DIST_DIR / path.lstrip("/")
        if not target_file.exists() or target_file.is_dir():
            index_path = DIST_DIR / "index.html"
            if index_path.exists():
                with open(index_path, "rb") as f:
                    content = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(content)))
                self.end_headers()
                self.wfile.write(content)
                return

        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path in self.post_routes:
            if not self._is_authorized():
                self._send_json({"error": "Yetkisiz yerel API erişimi"}, 401)
                return
            data = self._read_json()
            if data is None:
                return
            self.post_routes[path](path, data)
            return

        self._send_json({"error": "Geçersiz API uç noktası"}, 404)


def start_server(port: int = 52410, auth_token: Optional[str] = None) -> ParalegalHTTPServer:
    """Yerel API sunucusunu başlatır."""
    server = ParalegalHTTPServer(("127.0.0.1", port), ParalegalAPIHandler, auth_token=auth_token)
    return server


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 52410
    print(f"Paralegal Local API Server dinleniyor: http://127.0.0.1:{port}")
    server = start_server(port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Sunucu kapatılıyor...")
        server.shutdown()
