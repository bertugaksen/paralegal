---
last_mapped_commit: d82af90c722cc56756c4c6354a1980d79ec7086b
last_mapped_at: 2026-12-02
---
</System Prompt>
<Technology Stack>
**Analysis Date:** 2026-12-02

## Languages

**Primary:**
- Python 3.12 (`3.12.10` observed) - Desktop shell (`run_paralegal.py`), local HTTP API server (`server.py`), document/PDF/KVKK processing engines (`core/*.py`), and backend test suite (`tests/*.py`)
- TypeScript `^7.0.2` - Web/desktop UI components, hooks, state management, API client, and client-side PDF engine (`frontend/src/**/*.ts`, `frontend/src/**/*.tsx`)

**Secondary:**
- CSS (Tailwind CSS v4) - Styling and custom `@font-face` declarations (`frontend/src/index.css`)
- JavaScript (ESM `.mjs`) - Frontend test runner and verification scripts (`frontend/scripts/run-tests.mjs`, `frontend/test_p1_t3_verification.mjs`, `frontend/test_p2_t1_verification.mjs`)
- Windows Batch & Inno Setup Script - Build and installer automation (`Paralegal.bat`, `scripts/build_exe.bat`, `scripts/build_installer.bat`, `Paralegal_Setup.iss`)

## Runtime

**Environment:**
- Python `3.12.10` (Windows desktop runtime; bundled via PyInstaller for distribution)
- PySide6 Qt WebEngine (`QMainWindow` + `QWebEngineView`) embedding a local `ThreadingHTTPServer` bound to `127.0.0.1:52410` (or dynamic free port) (`run_paralegal.py`, `server.py`)
- Node.js `v24.20.0` (frontend build, dev server, and frontend test execution)
- Browser / Static SPA runtime (Web Mode hosted on Vercel via `frontend/dist/`)

**Package Manager:**
- `pip` with `requirements.txt` (Python)
- `npm` with `frontend/package.json` (Node.js)
- Lockfile: `frontend/package-lock.json` present for frontend; `requirements.txt` uses minimum version bounds (`>=`) without a Python lockfile

## Frameworks

**Core:**
- `PySide6 >= 6.5.0` - Desktop GUI window, `QWebEngineView` browser host, and `QTextDocument` / `QPdfWriter` vector PDF generation (`run_paralegal.py`, `core/msg_converter.py`)
- Python `http.server.ThreadingHTTPServer` - Local REST/static file server (`server.py`, `core/routes.py`)
- `React ^19.0.1` & `react-dom ^19.0.1` - Frontend SPA UI (`frontend/src/App.tsx`, `frontend/src/main.tsx`)
- `Tailwind CSS ^4.1.14` (`@tailwindcss/vite ^4.1.14`) - Utility-first CSS framework (`frontend/src/index.css`, `frontend/vite.config.ts`)

**Testing:**
- `pytest >= 8.0.0` - Python unit and stress test suite (`pytest.ini`, `tests/test_*.py`)
- Node.js script runner (`node scripts/run-tests.mjs`) - Frontend unit tests (`frontend/src/test/*.test.ts`)

**Build/Dev:**
- `Vite ^6.2.3` + `@vitejs/plugin-react ^5.0.4` - Frontend bundler and dev server on port `3000` (`frontend/vite.config.ts`)
- `PyInstaller >= 6.0.0` - Packages Python backend, `frontend/dist`, and `assets/` into a standalone Windows directory/executable (`Paralegal.spec`, `scripts/build_exe.bat`)
- Inno Setup 6 (`ISCC.exe`) - Creates Windows installer `dist_installer/Paralegal_Kurulum_v1.0.0.exe` with LZMA2 Ultra64 compression (`Paralegal_Setup.iss`, `scripts/build_installer.bat`)

## Key Dependencies

**Critical:**
- `pymupdf >= 1.23.0` (`fitz`) - PDF parsing, page-to-JPEG rendering, text search, permanent redaction, PDF merging, and UYAP 10 MB size optimization (`core/routes.py`, `core/redactor.py`, `core/pdf_merger.py`, `core/kvkk_detector.py`)
- `pdf-lib ^1.17.1` - Pure client-side in-browser PDF merging and image-to-PDF conversion when running in Web Mode without the Python backend (`frontend/src/services/clientPdfEngine.ts`)
- `pillow >= 10.0.0` (`PIL`) - Image EXIF normalization, rotation, and multi-frame TIFF/JPEG/PNG/BMP/WebP-to-PDF conversion (`core/converter.py`)
- `openpyxl >= 3.1.0` - `.xlsx` workbook inspection and A4/landscape/fit-to-width print setup injection (`core/excel_converter.py`)
- `python-docx >= 1.1.0` - `.docx` document parsing for fallback conversion (`core/word_converter.py`)
- `reportlab >= 4.0.0` - Pure-Python fallback PDF generation engine for Word, Excel, and Email converters (`core/word_converter.py`, `core/excel_converter.py`, `core/msg_converter.py`)
- `extract-msg >= 0.50.0` & `libpff-python >= 20231206` (`pypff`) - Parsing Outlook `.msg`, `.oft`, `.pst`, and `.ost` files alongside Python stdlib `email` and `mailbox` (`.eml`, `.mbox`) (`core/msg_converter.py`)

**Infrastructure & UI:**
- `pywin32 >= 306` (`sys_platform == 'win32'`) - Windows COM automation (`win32com.client`, `pythoncom`) for Word and Outlook (`core/word_converter.py`, `core/msg_converter.py`)
- `tkinter` (Python stdlib) - Thread-locked native OS file/save/directory picker dialogs (`core/dialog_utils.py`)
- `lucide-react ^0.546.0` - UI icons (`frontend/src/components/`)
- `motion ^12.23.24` - UI animations (`frontend/src/components/DesktopUpsellModal.tsx`)

## Configuration

**Environment:**
- No `.env` files or environment-variable secrets are used; application operates offline with local configuration
- Dev proxy detection in `frontend/src/api.ts` and `frontend/src/services/environment.ts` routes port `3000` (Vite dev) requests to `http://127.0.0.1:52410`
- Web vs. Desktop mode detection in `frontend/src/services/environment.ts` checks `window.location.hostname` (`localhost`/`127.0.0.1`) and probes `/api/health`

**Build:**
- `frontend/tsconfig.json` - ES2020 target, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `strict: false`
- `frontend/vite.config.ts` - `base: './'`, `@` alias to `frontend/src`, outputs to `frontend/dist`
- `frontend/vercel.json` - Static SPA rewrite (`/(.*) -> /index.html`), security headers, and `/downloads/*` redirect
- `Paralegal.spec` - PyInstaller `COLLECT` bundle including `frontend/dist` and `assets/`
- `pytest.ini` - Sets `pythonpath = .` and `testpaths = tests`

## Platform Requirements

**Development:**
- Python 3.12+ with `requirements.txt` dependencies
- Node.js & npm for `frontend/` builds (`npm.cmd run build` on Windows)
- Optional: Microsoft Office (Word/Outlook) or LibreOffice (`soffice`) for Tier 1/2 Office-to-PDF rendering

**Production:**
- **Desktop:** Windows standalone package (`Paralegal.exe` via PyInstaller + Inno Setup 6 installer `Paralegal_Kurulum_v1.0.0.exe`), `PrivilegesRequired=lowest` (user-level install without admin prompt)
- **Web:** Static SPA deployed to Vercel (`frontend/vercel.json`) with client-side `pdf-lib` processing capped at 10 pages / 10 MB (`frontend/src/services/clientPdfEngine.ts`)

---

*Stack analysis: 2026-12-02*
