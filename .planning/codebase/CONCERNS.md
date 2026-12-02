---
last_mapped_commit: d82af90c722cc56756c4c6354a1980d79ec7086b
last_mapped_at: 2026-12-02
---
</Testing Patterns>
<Codebase Concerns>
**Analysis Date:** 2026-12-02

## Tech Debt

**Monolithic Frontend Workspace Components:**
- Issue: Core UI workspaces combine layout rendering, drag-and-drop, keyboard shortcuts, canvas drawing, and API orchestration in single oversized files.
- Files: `frontend/src/components/RedactorWorkspace/index.tsx` (1801 lines), `frontend/src/components/ConverterWorkspace/index.tsx` (1031 lines), `frontend/src/components/MergerWorkspace/index.tsx` (863 lines), `frontend/src/components/RedactorWorkspace/components/Sidebar.tsx` (819 lines)
- Impact: High cognitive load, fragile state interactions, and difficult unit/component testing.
- Fix approach: Extract canvas interaction, keyboard shortcut listeners, and file-drop/upload orchestration into dedicated hooks (`usePdfCanvas`, `useWorkspaceShortcuts`) and split `Sidebar.tsx` into tab-specific subcomponents.

**Oversized Backend Modules & Duplicated Utilities:**
- Issue: Detection and conversion modules exceed 900–1100 lines, and helper functions such as `find_libreoffice()` and `format_size()` are duplicated across multiple modules.
- Files: `core/kvkk_detector.py` (1120 lines), `core/msg_converter.py` (1114 lines), `core/word_converter.py:81` (`find_libreoffice`), `core/excel_converter.py:50` (`find_libreoffice`), `core/routes.py:466` (`format_file_size`), `core/pdf_merger.py:35` (`format_size`), `core/msg_converter.py:92` (`format_size`)
- Impact: Bug fixes to LibreOffice discovery or size formatting must be applied in multiple places.
- Fix approach: Centralize shared utilities into `core/utils.py` and split `core/msg_converter.py` into parser (`.msg`/`.eml`/`.pst`/`.mbox`) and renderer (PySide6/COM/LibreOffice/ReportLab) modules.

**Pervasive Broad Exception Swallowing:**
- Issue: Dozens of `except Exception:` blocks silently return `False` or `pass` without logging, masking root causes in production.
- Files: `core/msg_converter.py` (28+ occurrences), `core/word_converter.py`, `core/excel_converter.py`, `core/redactor.py:131-132`, `core/redactor.py:266-267`, `server.py:48-50` (`log_message` is `pass`)
- Impact: Failures in forensic certificate attachment (`core/redactor.py:131`), UYAP optimization (`core/redactor.py:266`), or converter fallback tiers fail silently with no diagnostic trail.
- Fix approach: Introduce a rotating local file logger (e.g., in `%LOCALAPPDATA%/Paralegal/logs`) and surface non-fatal warnings (like skipped certificate generation) in API responses.

**Duplicate API Routes & Inline Imports:**
- Issue: `RouteHandler` registers duplicate kebab-case/snake_case and alias routes, and imports stdlib/core modules inside request handlers.
- Files: `core/routes.py:531-541` (`/api/convert-msg` vs `/api/convert-email`, `/api/upload-file` vs `/api/upload_file`, `/api/file-sizes` vs `/api/file_sizes`), `core/routes.py:323, 348, 392-394, 437-438`
- Impact: API surface drift and unnecessary import overhead per call.
- Fix approach: Move all imports to module top-level and standardize on kebab-case routes after updating any legacy callers.

**Disabled TypeScript Strictness & Missing Lint/Typecheck Gates:**
- Issue: TypeScript strict mode and unused-symbol checks are disabled, 37 explicit `any` annotations exist in `frontend/src/`, and `frontend/package.json` defines no `lint` or `typecheck` scripts.
- Files: `frontend/tsconfig.json:14-16`, `frontend/package.json:6-10`
- Impact: Type errors, null/undefined bugs, and dead code accumulate undetected at build time.
- Fix approach: Enable `"strict": true` incrementally, add `"typecheck": "tsc --noEmit"` to `frontend/package.json`, and replace `any` usages in `frontend/src/api.ts` and workspace components.

## Known Bugs

**Turkish Glyph Corruption in ReportLab Fallback Tiers:**
- Symptoms: Turkish characters (`ğ`, `ş`, `ı`, `İ`, `ö`, `ç`, `ü`) render as missing-glyph squares or corrupted characters when LibreOffice and MS Word are unavailable and conversion falls back to ReportLab.
- Files: `core/msg_converter.py:960, 968, 976`, `core/word_converter.py:349`, `core/excel_converter.py:303, 311`
- Trigger: Converting `.msg`, `.eml`, `.docx`, or `.xlsx` files on a machine without MS Office or LibreOffice (or when Tier 1–3 fail).
- Workaround: Install LibreOffice or Microsoft Office Word, or ensure PySide6 Tier 1 succeeds for `.msg`/`.eml`. Fix by bundling and registering a Unicode TrueType font (e.g., `DejaVuSans.ttf`) with `reportlab.pdfbase.pdfmetrics.registerFont`.

**Permanent Caching of Backend Reachability Check:**
- Symptoms: Frontend stays stuck in client-only/web fallback mode even if the local Python API server finishes starting after the initial health check.
- Files: `frontend/src/services/environment.ts:11-32`
- Trigger: Calling `isBackendAvailable()` before `server.py` is listening; `_isBackendReachable` is cached as `false` for the entire page lifetime.
- Workaround: Reload the page/window. Fix by caching only positive reachability or using a short TTL on failure.

**Hardcoded Dev Port Mismatch Fallback:**
- Symptoms: In Vite dev mode (`port 3000`), API requests fail if `run_paralegal.py` bound to a fallback port because `52410` was occupied.
- Files: `frontend/src/api.ts:3`, `frontend/src/services/environment.ts:24`, `run_paralegal.py:55-66`
- Trigger: Port `52410` is already in use when launching backend alongside Vite dev server.
- Workaround: Free port `52410` before starting. Fix by configuring a Vite dev proxy or passing the active port via query/env.

## Security Considerations

**Unauthenticated Local HTTP Server with Wildcard CORS & Arbitrary File Access:**
- Risk: Any website visited in the user's browser while Paralegal is running on `http://127.0.0.1:52410` can issue cross-origin requests to read arbitrary local PDFs/images (`/api/pdf-page-image`, `/api/image-thumbnail`), extract sensitive entities (`/api/scan-pdf`, `/api/search-text`), overwrite/redact files (`/api/apply-redactions`), or launch `explorer.exe` (`/api/open-directory`).
- Files: `server.py:53` (`Access-Control-Allow-Origin: *`), `core/routes.py:31-60, 122-220, 483-508`, `core/dialog_utils.py:154-162`
- Current mitigation: Server binds only to `127.0.0.1` (`server.py:121`). No Origin allowlist, CSRF/session token, or path allowlist is enforced.
- Recommendations: Generate a per-launch random bearer token in `run_paralegal.py` (passed to the Qt WebEngine view), restrict `Access-Control-Allow-Origin` to `http://127.0.0.1:{port}` (and `http://localhost:3000` in dev), and validate file paths against user-selected/uploaded paths.

**Static File Fallback Exposes Repo Root When `frontend/dist` Is Missing:**
- Risk: `ParalegalAPIHandler` falls back to serving `BASE_DIR` as the static root if `frontend/dist` does not exist, exposing Python source files and local config over HTTP.
- Files: `server.py:46`
- Current mitigation: `frontend/dist` exists in packaged builds.
- Recommendations: Return `503` or `404` when `DIST_DIR` is missing instead of falling back to `BASE_DIR`.

**Unbounded JSON/Upload Body Read in HTTP Server:**
- Risk: `_read_json()` reads `int(self.headers.get("Content-Length", 0))` bytes directly into memory without a size cap or header format validation, risking OOM or `ValueError` crashes on malformed requests.
- Files: `server.py:71-79`
- Current mitigation: None.
- Recommendations: Enforce a maximum request size, validate `Content-Length` as a non-negative integer, and stream multipart uploads to disk instead of base64-in-JSON.

**Unsanitized Email HTML in Local Converters (Network/File Leakage):**
- Risk: Malicious `.msg`/`.eml`/`.pst` files containing external `<img src="https://...">`, tracking pixels, or `file:///` references are written to `.html` and opened by Word COM / LibreOffice / `QTextDocument`, potentially triggering outbound network requests (violating the zero-internet guarantee) or local file inclusion.
- Files: `core/msg_converter.py:834-835, 859-872, 908-927`
- Current mitigation: None.
- Recommendations: Strip external `http://`/`https://` and `file://` resource URIs from email HTML bodies before rendering.

## Performance Bottlenecks

**Uncached Per-Request PDF Opening and Rasterization:**
- Problem: Every scroll/page-view or retry request in `RedactorWorkspace` triggers `/api/pdf-page-image`, which opens the PDF from disk, renders the page at 140 DPI, encodes JPEG, and closes the document—while `server.py:56` sets `Cache-Control: no-cache, no-store, must-revalidate` on all responses.
- Files: `core/routes.py:31-59`, `server.py:56`, `frontend/src/components/RedactorWorkspace/index.tsx:1379, 1391`
- Cause: No `fitz.Document` handle cache or rendered-page LRU cache on the backend, and aggressive `no-store` headers prevent browser caching.
- Improvement path: Cache rendered page JPEGs in an LRU cache keyed by `(path, mtime, page, dpi)` and allow caching on immutable page-render responses.

**Full-Memory Buffering of Multi-Page Images in `ImageConverter`:**
- Problem: Despite docstring claims of low-memory frame streaming, `convert_image_to_pdf` decodes and holds every RGB page `PIL.Image` in a Python list (`pages`) simultaneously before saving.
- Files: `core/converter.py:77-88`
- Cause: `PIL.Image.save(..., append_images=pages[1:])` requires all frames in memory.
- Improvement path: Stream each normalized frame individually into a `fitz.Document` (`pymupdf`) page-by-page and close each `PIL.Image` immediately.

**Base64-in-JSON File Upload Overhead:**
- Problem: Browser/drag-drop uploads read the entire file via `FileReader.readAsDataURL` (~33% size bloat), serialize it into JSON, and decode it in Python memory via `rfile.read` + `json.loads` + `base64.b64decode`.
- Files: `frontend/src/api.ts:45-70`, `server.py:71-79`, `core/routes.py:384-405`
- Cause: Lack of `multipart/form-data` or raw binary streaming upload support.
- Improvement path: Stream raw binary uploads directly to `tempfile` chunks on the server.

## Fragile Areas

**Cross-Thread GUI/Qt Calls Inside `ThreadingHTTPServer`:**
- Files: `core/dialog_utils.py:19, 68, 108, 136`, `core/msg_converter.py:824-844`, `server.py:121`
- Why fragile: `server.py` handles requests on worker threads (`ThreadingHTTPServer`), while `run_paralegal.py` runs PySide6 `QApplication` on the main thread. `core/dialog_utils.py` spawns `tkinter.Tk()` on worker threads (risking Tcl/Tk + Qt event loop deadlocks/crashes), and `MsgConverter._convert_via_pyside6` invokes `QTextDocument` / `QPdfWriter` (and `QApplication` in `--server-only` mode) from worker threads, violating Qt thread-affinity rules.
- Safe modification: Marshal Qt dialogs (`QFileDialog`) and `QTextDocument` PDF printing onto the main Qt thread via signals/slots (`QMetaObject.invokeMethod`), or isolate them in a dedicated subprocess.
- Test coverage: `tests/test_dialog_utils.py` mocks `tkinter`; cross-thread Qt/Tkinter behavior is untested.

**LibreOffice Headless Profile Contention:**
- Files: `core/word_converter.py:268-286`, `core/excel_converter.py:206-225`, `core/msg_converter.py:913-928`
- Why fragile: `soffice --headless --convert-to pdf` is invoked without `-env:UserInstallation=file:///...`. Concurrent conversions in `ThreadingHTTPServer` or an already-open desktop LibreOffice instance share the default user profile lock, causing silent failures or hangs.
- Safe modification: Pass a unique temporary `-env:UserInstallation` directory per invocation inside `temp_dir`.
- Test coverage: LibreOffice execution is mocked or skipped when `soffice` is absent in unit tests.

**Windows-Only Native Assumptions:**
- Files: `core/dialog_utils.py:158-160` (hardcodes `explorer.exe`), `core/word_converter.py`, `core/msg_converter.py` (`win32com`)
- Why fragile: `open_directory_in_explorer` raises `FileNotFoundError` on non-Windows platforms.
- Safe modification: Gate `explorer.exe` behind `sys.platform == "win32"` with `xdg-open`/`open` fallbacks.

## Scaling Limits

**Synchronous Full-Document KVKK Scanning:**
- Current capacity: Suitable for typical 1–30 page petitions; `scan_pdf` processes all pages sequentially in a single blocking HTTP POST request (`core/routes.py:159-169`).
- Limit: Large 100+ page scanned/text-heavy case files block the HTTP request for tens of seconds with no progress updates, cancellation, or client timeout handling.
- Scaling path: Add a background job endpoint with per-page progress polling or SSE streaming, plus `AbortController` cancellation on the frontend.

## Dependencies at Risk

**Unpinned Python Dependencies & Native Build Requirements:**
- Risk: `requirements.txt` uses open-ended `>=` constraints for all 11 packages, including `libpff-python>=20231206` (C extension for `.pst`/`.ost` files that can fail to build from source on newer Python versions without MSVC build tools) and `pywin32>=306`.
- Impact: Non-reproducible builds across developer machines and CI environments.
- Migration plan: Pin tested versions in a lockfile (`requirements.lock` / `pip freeze`) and document the target Python version.

**Unsigned Windows Installer & Executable:**
- Risk: `Paralegal.spec:78` sets `codesign_identity=None` and `Paralegal_Setup.iss` produces an unsigned installer.
- Impact: Windows SmartScreen and endpoint antivirus tools in law firms may quarantine or block execution.
- Migration plan: Add Authenticode code-signing to the release build pipeline.

## Test Coverage Gaps

**Frontend UI & Integration Coverage:**
- What's not tested: `RedactorWorkspace`, `ConverterWorkspace`, `MergerWorkspace`, `Sidebar`, and `api.ts` have no DOM/browser integration or E2E tests. Existing frontend tests (`frontend/scripts/run-tests.mjs`, 36 tests) run in Node using a custom React mock (`frontend/src/test/mockReact.ts`), not a real browser or `jsdom`.
- Files: `frontend/src/components/RedactorWorkspace/index.tsx`, `frontend/src/components/ConverterWorkspace/index.tsx`, `frontend/src/components/MergerWorkspace/index.tsx`, `frontend/src/api.ts`
- Risk: Regressions in canvas coordinate mapping, zoom/scroll behavior, drag-and-drop uploads, and multi-file conversion flows can ship undetected.
- Priority: High

**Converter External Engine Integration (COM & LibreOffice):**
- What's not tested: Real `win32com` Word automation and concurrent `soffice --headless` invocations under `ThreadingHTTPServer` are not exercised in automated tests.
- Files: `core/word_converter.py`, `core/excel_converter.py`, `core/msg_converter.py`
- Risk: Profile lock contention, COM apartment/thread cleanup leaks, and Turkish glyph regressions in fallback tiers.
- Priority: Medium

---

*Concerns audit: 2026-12-02*
