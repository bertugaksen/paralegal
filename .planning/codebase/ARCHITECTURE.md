---
last_mapped_commit: d82af90c722cc56756c4c6354a1980d79ec7086b
last_mapped_at: 2026-12-02
---
<!-- refreshed: 2026-12-02 -->
</External Integrations>
<Architecture>
**Analysis Date:** 2026-12-02

## System Overview

Paralegal is a dual-mode (Windows Desktop + Static Web) legal document processing application built for Turkish law practices (UYAP/KVKK workflows). In Desktop mode, a PySide6 `QWebEngineView` shell hosts a local `ThreadingHTTPServer` bound to `127.0.0.1:52410` (or next free port), serving the compiled React SPA and bridging requests to Python document engines. In Web mode (hosted on Vercel or any non-localhost origin), the React frontend bypasses the Python backend and runs pure client-side PDF operations via `pdf-lib` while gating desktop-only features behind an upsell modal.

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Presentation Layer (React 19 SPA)                  │
├──────────────────┬──────────────────┬────────────────────────────────┤
│  LandingHub      │ RedactorWorkspace│ Converter / Merger Workspaces  │
│ `frontend/src/   │ `frontend/src/   │ `frontend/src/components/      │
│  components/     │  components/     │  ConverterWorkspace/index.tsx` │
│  LandingHub.tsx` │  Redactor...`    │ `MergerWorkspace/index.tsx`    │
└────────┬─────────┴────────┬─────────┴──────────────┬─────────────────┘
         │                  │                        │
         ▼                  ▼                        ▼
┌──────────────────────────────────────────────────────────────────────┐
│              Environment & Dual-Engine Routing Layer                 │
│  `frontend/src/services/environment.ts` (`isWebMode`, `isBackend...`)│
├─────────────────────────────────┬────────────────────────────────────┤
│   Desktop Path (HTTP/JSON)      │   Web Path (Pure Browser)          │
│  `frontend/src/api.ts`          │  `frontend/src/services/           │
│  (`127.0.0.1:52410/api/*`)      │   clientPdfEngine.ts` (`pdf-lib`)  │
└────────┬────────────────────────┴────────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────────────────────────────────┐
│         Local HTTP API & Routing Layer (`server.py`, `core/`)        │
│  `ParalegalAPIHandler` (`server.py`) → `RouteHandler` (`core/routes`)│
└────────┬─────────────────────────┬──────────────────┬────────────────┘
         │                         │                  │
         ▼                         ▼                  ▼
┌───────────────────┐  ┌───────────────────┐  ┌────────────────────────┐
│ KVKK & Redaction  │  │ Format Converters │  │ PDF & OS Integration   │
│ `core/kvkk_       │  │ `core/converter`  │  │ `core/pdf_merger.py`   │
│  detector.py`     │  │ `core/excel_...`  │  │ `core/dialog_utils.py` │
│ `core/scoring.py` │  │ `core/word_...`   │  │ (Tkinter dialogs)      │
│ `core/gazetteer`  │  │ `core/msg_...`    │  │                        │
│ `core/redactor`   │  └───────────────────┘  └────────────────────────┘
└───────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Desktop Shell | Launches local HTTP server in daemon thread, embeds `QWebEngineView`, cleans temp uploads on exit | `run_paralegal.py` |
| HTTP Server | `ThreadingHTTPServer` + `SimpleHTTPRequestHandler` serving `frontend/dist` SPA and `/api/*` JSON/binary endpoints | `server.py` |
| API Router | Dispatches 3 GET and 22 POST routes to core engines, manages temp uploads in `%TEMP%/paralegal_uploads` | `core/routes.py` |
| KVKK Detector | Regex + NVI gazetteer + morphological + scoring pipeline to extract PII coordinates from PDF pages | `core/kvkk_detector.py` |
| Scoring & Gazetteer | Negative filters, person/address scoring heuristics, NVI name lists, Turkish province/district gazetteers | `core/scoring.py`, `core/gazetteer.py` |
| PDF Redactor | Applies permanent PyMuPDF redactions (`PDF_REDACT_IMAGE_PIXELS`), UYAP optimization, and certificate attachment | `core/redactor.py` |
| Document Converters | Converts images, Excel (`.xlsx`/`.xls`), Word (`.docx`/`.doc`), and email (`.msg`/`.eml`/`.pst`/`.ost`/`.mbox`) to PDF | `core/converter.py`, `core/excel_converter.py`, `core/word_converter.py`, `core/msg_converter.py` |
| PDF Merger | Merges multiple PDFs with optional bookmark generation and UYAP metadata inspection | `core/pdf_merger.py` |
| Native OS Dialogs | Thread-locked Tkinter file/folder pickers and Windows Explorer integration | `core/dialog_utils.py` |
| React SPA Shell | Root mode switcher (`hub` \| `redactor` \| `converter` \| `merger`) wrapped in `ToastProvider` | `frontend/src/App.tsx` |
| API Client | Typed `fetch` wrapper against `http://127.0.0.1:52410` (port 3000 dev) or relative `/api/*` | `frontend/src/api.ts` |
| Client PDF Engine | Browser-only PDF merging and image-to-PDF conversion via `pdf-lib` with 10 MB / 10 page UYAP limits | `frontend/src/services/clientPdfEngine.ts` |

## Pattern Overview

**Overall:** Local Client-Server Monolith (Embedded WebEngine Desktop App) with Dual-Engine Web Fallback

**Key Characteristics:**
- **Zero-Telemetry Offline Desktop Core:** All heavy document parsing, PII detection, and binary PDF redaction execute locally in Python (`PyMuPDF`, `Pillow`, `openpyxl`, `reportlab`, `extract-msg`, `pypff`, `win32com`).
- **Environment-Aware Dual Execution:** `frontend/src/services/environment.ts` distinguishes Web (`window.location.hostname` not `localhost`/`127.0.0.1`) from Desktop. Web mode delegates supported PDF/image merges to `clientPdfEngine.ts` and surfaces `DesktopUpsellModal.tsx` for KVKK redaction, Office/Outlook conversion, or >10 MB / >10 page files.
- **Stateless REST-over-Localhost:** `server.py` and `core/routes.py` hold no server-side document session state; the React frontend passes absolute filesystem paths (or uploads Base64 payloads to `%TEMP%/paralegal_uploads` when drag-dropped without a native `.path`).

## Layers

**Presentation & Workspace State Layer (Frontend):**
- Purpose: Renders the landing hub and three specialized workspaces (`redactor`, `converter`, `merger`), manages UI state, undo/redo history (`MAX_HISTORY = 30`), and zoom/coordinate transforms.
- Location: `frontend/src/App.tsx`, `frontend/src/components/`, `frontend/src/context/ToastContext.tsx`
- Contains: React 19 functional components, custom state hooks (`useRedactorState.ts`, `useConverterState.ts`), Tailwind CSS v4 styles, `motion/react` transitions.
- Depends on: `frontend/src/api.ts`, `frontend/src/services/environment.ts`, `frontend/src/services/clientPdfEngine.ts`, `frontend/src/types.ts`.
- Used by: End user via PySide6 `QWebEngineView` or web browser.

**Transport & Environment Bridge Layer:**
- Purpose: Routes operations either to the local Python HTTP server or to the in-browser `pdf-lib` engine.
- Location: `frontend/src/api.ts`, `frontend/src/services/environment.ts`, `frontend/src/services/clientPdfEngine.ts`
- Contains: `safeJson` response parser, `FileReader` Base64 upload bridge, `AbortController` health probe (800ms timeout), `pdf-lib` wrappers.
- Depends on: Browser `fetch`, `FileReader`, `pdf-lib`, and `server.py` endpoints.
- Used by: All workspace components and `LandingHub.tsx`.

**HTTP Server & Routing Layer (Backend):**
- Purpose: Exposes Python capabilities over HTTP on `127.0.0.1` and serves compiled SPA assets from `frontend/dist`.
- Location: `server.py`, `core/routes.py`
- Contains: `ParalegalAPIHandler(SimpleHTTPRequestHandler)`, `start_server()`, `RouteHandler` with explicit `get_get_routes()` and `get_post_routes()` dictionaries.
- Depends on: Python `http.server.ThreadingHTTPServer`, `core/*` modules.
- Used by: `run_paralegal.py` (desktop) and Vite dev server on port 3000 (`API_BASE = 'http://127.0.0.1:52410'`).

**Domain Processing Layer (Core Engines):**
- Purpose: Executes PDF rendering, KVKK entity extraction, permanent redaction, format conversion, and PDF merging.
- Location: `core/` (`kvkk_detector.py`, `scoring.py`, `gazetteer.py`, `redactor.py`, `converter.py`, `excel_converter.py`, `word_converter.py`, `msg_converter.py`, `pdf_merger.py`, `dialog_utils.py`).
- Contains: Class-method-driven stateless processors (`KVKKDetector`, `PDFRedactor`, `PDFMerger`, `*Converter`) and `@dataclass KVKKEntity`.
- Depends on: `pymupdf` (`fitz`), `Pillow`, `openpyxl`, `reportlab`, `python-docx`, `extract_msg`, `pypff`, `pywin32`, `tkinter`.
- Used by: `core/routes.py` and `tests/`.

## Data Flow

### Primary Request Path (KVKK Scan & Permanent Redaction)

1. User opens a PDF via native picker (`/api/choose-file`) or drag-and-drop (`api.uploadFile` in `frontend/src/api.ts:37`, which either forwards native `file.path` or Base64-encodes to `/api/upload-file` in `core/routes.py:372`).
2. Frontend calls `api.loadPDF(pdfPath)` → `RouteHandler.load_pdf` (`core/routes.py:122`) opens PDF with `fitz.open()`, extracts page dimensions, and runs `KVKKDetector.analyze_document_text_layer(doc)` to detect scanned vs. text-layer PDFs.
3. Workspace renders pages on demand via `<img src="/api/pdf-page-image?path=...&page=...&dpi=140">` (`core/routes.py:31`) and triggers `api.scanPDF(pdfPath, filters, customKeywords)` → `RouteHandler.scan_pdf` (`core/routes.py:146`).
4. `KVKKDetector.scan_pdf_page()` (`core/kvkk_detector.py`) runs regexes, NVI gazetteer lookups (`core/gazetteer.py`), and `NegativeFilterEngine` / `PersonScoringEngine` / `AddressScoringEngine` (`core/scoring.py`) per page, returning `KVKKEntity` bounding rects.
5. User reviews, toggles, draws manual boxes, or edits items in `RedactorWorkspace` (`useRedactorState.ts` tracks undo/redo stacks up to 30 snapshots).
6. User saves via `api.applyRedactions` → `RouteHandler.apply_redactions` (`core/routes.py:204`) → `PDFRedactor.apply_redactions_to_pdf` (`core/redactor.py:18`), which calls `page.add_redact_annot()` and `page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_PIXELS)` to permanently destroy underlying text, vectors, and image pixels.

### Hybrid Document Conversion Flow

1. User selects mixed files (`.docx`, `.xlsx`, `.msg`, `.eml`, images) in `ConverterWorkspace`.
2. In Desktop mode, `api.convertImages` posts to `/api/convert-images` (`core/routes.py:301`).
3. If `combine=True` and inputs are mixed types, `RouteHandler.convert_images` creates a temporary directory (`paralegal_hybrid_*`), dispatches each file to `ExcelConverter`, `WordConverter`, `MsgConverter`, or `ImageConverter`, merges intermediate PDFs via `fitz`, runs `PDFRedactor.optimize_for_uyap_if_needed()`, and cleans up the temp directory.

**State Management:**
- Frontend state is local to React component trees (`App.tsx` holds `mode`, `targetPdf`, `initialConverterFiles`, `initialMergerFiles`; `useRedactorState.ts` manages redactions, filters, history/future stacks, and zoom; `ToastContext.tsx` provides app-wide notifications).
- Backend is stateless per request; temporary uploaded files are persisted on disk under `tempfile.gettempdir() + "/paralegal_uploads"` and purged on app close (`run_paralegal.py:146-173`) or via `/api/clean-temp-uploads`.

## Key Abstractions

**`RouteHandler` (`core/routes.py:20`):**
- Purpose: Encapsulates all HTTP GET and POST route mappings and translates JSON/query parameters into core engine calls.
- Pattern: Route table dictionary (`get_get_routes()`, `get_post_routes()`) injected with `ParalegalAPIHandler`.

**`KVKKEntity` (`core/kvkk_detector.py:38`) & `RedactionItem` (`frontend/src/types.ts:3`):**
- Purpose: Shared contract representing a detected or manually drawn PII region (`category`, `value`, `page_number`, `rect: [x0, y0, x1, y1]`, `confidence`, `approved`).
- Pattern: Dataclass on Python side serialized to JSON; TypeScript interface on React side.

**Stateless Converter & Processor Classes (`core/*.py`):**
- Purpose: `ImageConverter`, `ExcelConverter`, `WordConverter`, `MsgConverter`, `PDFMerger`, `KVKKDetector`, `PDFRedactor` expose `@classmethod` / `@staticmethod` entry points plus `.is_supported(path)` predicates.
- Pattern: Utility/Service class pattern without instance state.

**`useRedactorState` (`frontend/src/components/RedactorWorkspace/hooks/useRedactorState.ts:50`):**
- Purpose: Centralizes PDF metadata, redaction list, 30-step undo/redo history, drawing coordinates, and filter/whitelist state.
- Pattern: Custom React hook.

## Entry Points

**Desktop Application (`run_paralegal.py`):**
- Location: `run_paralegal.py:83` (`run_desktop_app()`) and `run_paralegal.py:176` (`__main__`)
- Triggers: Launching `Paralegal.exe` (PyInstaller bundle), `Paralegal.bat`, or `python run_paralegal.py` (supports `--server-only [port]`).
- Responsibilities: Resolves frozen `_MEIPASS`/`_internal` paths, finds a free port starting at `52410`, starts `ThreadingHTTPServer` in a daemon thread, initializes `QApplication` + `ParalegalMainWindow(QMainWindow)` with `QWebEngineView`, and cleans temp uploads on exit.

**Standalone Local API Server (`server.py`):**
- Location: `server.py:119` (`start_server()`) and `server.py:124` (`__main__`)
- Triggers: `python server.py [port]` during frontend development (`npm run dev` on port 3000) or test harnesses.
- Responsibilities: Serves `frontend/dist` with SPA fallback to `index.html` and routes `/api/*` requests.

**Frontend SPA (`frontend/src/main.tsx` → `frontend/src/App.tsx`):**
- Location: `frontend/index.html`, `frontend/src/main.tsx`
- Triggers: Loaded by `QWebEngineView` (`http://127.0.0.1:52410`), Vite dev server (`http://localhost:3000`), or Vercel static hosting.
- Responsibilities: Mounts React 19 root inside `ToastProvider` and switches between `hub`, `redactor`, `converter`, and `merger` workspaces.

## Architectural Constraints

- **Threading & Tkinter GIL/Tcl Constraint (`core/dialog_utils.py:9`):** `ThreadingHTTPServer` handles requests concurrently across threads, but Tkinter's Tcl interpreter is not thread-safe. All file/folder dialogs MUST acquire `_DIALOG_LOCK = threading.Lock()` and destroy their temporary `tk.Tk()` root in a `finally` block.
- **Global Mutable State (`frontend/src/services/environment.ts:11`):** Module-level singleton `_isBackendReachable: boolean | null` caches the `/api/health` probe result for the lifetime of the page load.
- **PyInstaller `--noconsole` Stream Constraint (`run_paralegal.py:14-17`, `server.py:48-50`):** In frozen windowed mode, `sys.stdout` and `sys.stderr` can be `None`; `run_paralegal.py` redirects them to `os.devnull` and `ParalegalAPIHandler.log_message` is a no-op.
- **Frozen Path Resolution Duplication (`run_paralegal.py:19-35`, `server.py:18-34`):** Both files independently implement `get_base_dir()` to probe `_MEIPASS`, `_internal`, and `exe_dir` for `frontend/dist` and `assets`.
- **Windows COM / Office Dependency (`core/word_converter.py`, `core/excel_converter.py`):** `.doc`/`.docx` and `.xls`/`.xlsx` high-fidelity conversion relies on `win32com` / `pythoncom` when Microsoft Office is installed on Windows, with `reportlab`/`python-docx`/`openpyxl` fallbacks.

## Anti-Patterns

### In-Memory Base64 JSON Uploads for Large Files

**What happens:** `frontend/src/api.ts:45-69` reads browser `File` objects via `FileReader.readAsDataURL()` and sends the entire Base64 string inside a JSON `POST /api/upload-file` body (`server.py:71-79` calls `self.rfile.read(content_len)` + `json.loads`).
**Why it's wrong:** Base64 adds ~33% memory overhead and synchronous `json.loads` on large PDFs blocks the request thread and spikes RAM, whereas native desktop drag-and-drop with `file.path` avoids this.
**Do this instead:** Stream `multipart/form-data` or raw binary bodies directly to disk in `RouteHandler.upload_file` (which already has a partial `_raw_body` branch at `core/routes.py:385-397`) when `file.path` is unavailable.

### Un-throttled Silent Exception Swallowing in Cleanup & Optional Steps

**What happens:** Bare `except Exception: pass` blocks appear in `run_paralegal.py:151-172` and `core/routes.py:350-351, 452-453` during temp cleanup and UYAP optimization.
**Why it's wrong:** Failures in temp file deletion or post-merge UYAP optimization fail silently without any diagnostic log, making disk-space leaks or optimization skips hard to trace.
**Do this instead:** Log errors to a rotating local log file (safe under `--noconsole`) while preserving non-fatal continuation.

## Error Handling

**Strategy:** Try/except at route boundaries returning structured JSON `{"error": "<Turkish message>"}` with HTTP status codes (`400`, `404`, `500`), paired with `safeJson` in `frontend/src/api.ts:5-29` that throws `Error(msg)` for UI toast/banner display.

**Patterns:**
- Backend route handlers (`core/routes.py`) validate file existence (`404`) and input types (`400`) before invoking `core/*` engines, catching any `Exception` as `500`.
- Frontend `api.ts` centralizes HTTP error extraction in `safeJson<T>(res, defaultError)` and surfaces user-facing Turkish error messages via `ToastContext.tsx` or workspace `resultMessage` state.

## Cross-Cutting Concerns

**Logging:** Suppressed on `SimpleHTTPRequestHandler.log_message` (`server.py:48-50`) to prevent `--noconsole` crashes; no structured file logger is configured.
**Validation:** File extension and existence checks in `core/routes.py` and `core/*` (`is_supported`); TCKN checksum validation in `core/kvkk_detector.py`; UYAP 10 MB / 10 page threshold checks in `frontend/src/services/clientPdfEngine.ts:10-18`.
**Authentication:** Not applicable — 100% local single-user desktop application bound to `127.0.0.1` (CORS `*` enabled in `server.py:53` for local Vite dev server on port 3000).

---

*Architecture analysis: 2026-12-02*
