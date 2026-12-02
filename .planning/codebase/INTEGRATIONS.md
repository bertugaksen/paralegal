---
last_mapped_commit: d82af90c722cc56756c4c6354a1980d79ec7086b
last_mapped_at: 2026-12-02
---
</Technology Stack>
<External Integrations>
**Analysis Date:** 2026-12-02

## APIs & External Services

**Cloud / Network APIs:**
- None. Paralegal is architected for 100% local, zero-internet, zero-telemetry execution (`run_paralegal.py`, `server.py`, `Paralegal_Setup.iss`).
- Local loopback HTTP API (`http://127.0.0.1:52410`) connects the React frontend (`frontend/src/api.ts`) to the Python backend (`server.py`, `core/routes.py`).

**Local OS & Desktop Software Integrations (Desktop Mode):**
- **Microsoft Office (Word & Outlook) via Windows COM** - Used as Tier 1/2 rendering engine for `.docx`/`.doc` (`core/word_converter.py`) and `.msg`/`.eml` (`core/msg_converter.py`) conversion to PDF.
  - SDK/Client: `pywin32` (`win32com.client.Dispatch`, `DispatchEx`, `pythoncom`)
  - Auth: None (local Windows COM automation)
- **LibreOffice Headless (`soffice`)** - Used as fallback/primary headless PDF converter for Excel (`core/excel_converter.py`), Word (`core/word_converter.py`), and Email (`core/msg_converter.py`) via `subprocess.run([soffice_bin, "--headless", "--convert-to", "pdf", ...])`.
  - Auth: None (local CLI binary discovery)
- **Windows Explorer (`explorer.exe`)** - Invoked via `subprocess.Popen` in `core/dialog_utils.py` (`open_directory_in_explorer`) to open output directories or highlight generated files.

## Data Storage

**Databases:**
- None. No relational, document, or embedded SQL database is used.

**File Storage:**
- Local filesystem only. Uploaded files in local server mode are stored in temporary directories and cleaned up on exit or via `/api/clean-temp-uploads` (`run_paralegal.py`, `core/routes.py`).
- Browser `LocalStorage` is enabled in `QWebEngineView` (`run_paralegal.py`).

**Caching:**
- None. API responses set `Cache-Control: no-cache, no-store, must-revalidate` (`server.py`, `frontend/vercel.json`).

## Authentication & Identity

**Auth Provider:**
- None. No user accounts, login flows, or session tokens exist.

## Monitoring & Observability

**Error Tracking:**
- None (zero telemetry design).

**Logs:**
- HTTP request logging is intentionally suppressed in `ParalegalAPIHandler.log_message` (`server.py`) and `stdout`/`stderr` are redirected to `os.devnull` when frozen with `--noconsole` (`run_paralegal.py`).

## CI/CD & Deployment

**Hosting:**
- **Web Demo / Landing:** Vercel static hosting configured in `frontend/vercel.json` (SPA fallback to `/index.html`, security headers `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection`, `Referrer-Policy`).
- **Desktop Installer Distribution:** GitHub Releases (`https://github.com/bertugaksen/paralegal/releases/download/v1.0.0/Paralegal_Setup.exe`) referenced by `frontend/vercel.json` redirects (`/downloads/*`).

**CI Pipeline:**
- Not detected (no `.github/workflows` directory present; builds are run locally via `scripts/build_exe.bat` and `scripts/build_installer.bat`).

## Environment Configuration

**Required env vars:**
- None. No `.env` files or external API keys are required.

**Secrets location:**
- Not applicable (no secrets or credentials used).

## Webhooks & Callbacks

**Incoming:**
- None.

**Outgoing:**
- None.

---

*Integration audit: 2026-12-02*
