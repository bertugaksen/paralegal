---
last_mapped_commit: d82af90c722cc56756c4c6354a1980d79ec7086b
last_mapped_at: 2026-12-02
---
</Architecture>
<Codebase Structure>
**Analysis Date:** 2026-12-02

## Directory Layout

```
Paralegal/
├── core/                       # Python document processing, KVKK NLP/regex, and API routing
├── frontend/                   # React 19 + TypeScript + Vite + Tailwind CSS v4 SPA
│   ├── public/                 # Static logo & Muller font assets copied to dist/
│   ├── scripts/                # Custom Node test runner (`run-tests.mjs`)
│   └── src/
│       ├── components/         # Workspaces (`RedactorWorkspace/`, `ConverterWorkspace/`, `MergerWorkspace/`) & shared UI
│       ├── context/            # React context providers (`ToastContext.tsx`)
│       ├── services/           # Environment detection & client-side `pdf-lib` engine
│       ├── test/               # Frontend unit test files
│       └── utils/              # UI helpers (`zoomGuard.ts`)
├── tests/                      # Pytest suite for backend converters, KVKK detector, redactor, and API server
├── assets/                     # App icons (`.ico`, `.png`), logos, and `Muller-*` OTF fonts
├── scripts/                    # Windows PyInstaller (`build_exe.bat`) and Inno Setup (`build_installer.bat`) build scripts
├── samples/                    # Sample generator script and sample legal PDF/TIFF files (`ornekler/`)
├── docs/                       # Design system guides and UI/UX evaluation reports (Turkish)
├── run_paralegal.py            # Desktop PySide6 WebEngine entry point
├── server.py                   # Local `ThreadingHTTPServer` & static SPA server
├── Paralegal.spec              # PyInstaller bundle specification
├── Paralegal_Setup.iss         # Inno Setup Windows installer script
├── Paralegal.bat               # Windows quick-launch batch script
├── requirements.txt            # Python dependencies
└── pytest.ini                  # Pytest configuration (`pythonpath = .`, `testpaths = tests`)
```

## Directory Purposes

**`core/`:**
- Purpose: All backend domain logic, document format conversion, KVKK PII detection, permanent PDF redaction, native OS dialogs, and HTTP route handling.
- Contains: Python modules (`*.py`) organized by domain capability.
- Key files: `core/routes.py`, `core/kvkk_detector.py`, `core/scoring.py`, `core/gazetteer.py`, `core/redactor.py`, `core/pdf_merger.py`, `core/converter.py`, `core/excel_converter.py`, `core/word_converter.py`, `core/msg_converter.py`, `core/dialog_utils.py`.

**`frontend/src/`:**
- Purpose: Browser/WebEngine user interface for all three legal workflows (Redactor, Converter, Merger) plus the Landing Hub.
- Contains: TypeScript/TSX modules, Tailwind v4 CSS (`index.css`), hooks, services, and unit tests.
- Key files: `frontend/src/App.tsx`, `frontend/src/api.ts`, `frontend/src/types.ts`, `frontend/src/services/environment.ts`, `frontend/src/services/clientPdfEngine.ts`.

**`frontend/src/components/`:**
- Purpose: Feature workspaces and shared modals/toasts.
- Contains:
  - `RedactorWorkspace/` (`index.tsx`, `hooks/useRedactorState.ts`, `components/CommandPalette.tsx`, `components/SealingModal.tsx`, `components/Sidebar.tsx`, `components/ThumbnailStrip.tsx`, `components/Toolbar.tsx`)
  - `ConverterWorkspace/` (`index.tsx`, `hooks/useConverterState.ts`)
  - `MergerWorkspace/` (`index.tsx`)
  - Shared root components: `LandingHub.tsx`, `DesktopUpsellModal.tsx`, `Toast.tsx`.

**`tests/`:**
- Purpose: Automated backend verification using `pytest`.
- Contains: Unit, integration, and stress tests for every `core/*` module and `server.py`.
- Key files: `tests/conftest.py`, `tests/test_api_server.py`, `tests/test_kvkk_detector.py`, `tests/test_kvkk_scoring_engine.py`, `tests/test_redactor.py`, `tests/test_pdf_merger.py`.

**`scripts/` & Root Build Files:**
- Purpose: Packaging the Python backend + `frontend/dist` into a standalone Windows executable and installer.
- Contains: `scripts/build_exe.bat`, `scripts/build_installer.bat`, `Paralegal.spec`, `Paralegal_Setup.iss`.

**`assets/` & `frontend/public/`:**
- Purpose: Branding icons, logos, and `Muller` font family (`.otf`) used by both the PySide6 desktop window and the React frontend.
- Key files: `assets/paralegal_icon.ico`, `assets/paralegal_icon.png`, `frontend/public/logo.jpg`.

## Key File Locations

**Entry Points:**
- `run_paralegal.py`: Desktop PySide6 `QWebEngineView` launcher (also supports `--server-only`).
- `server.py`: Standalone `ThreadingHTTPServer` API + SPA static server.
- `frontend/src/main.tsx`: React 19 DOM mount point (`frontend/index.html`).

**Configuration:**
- `requirements.txt`: Python package dependencies.
- `pytest.ini`: Pytest root path and test discovery config.
- `frontend/package.json`: Frontend scripts (`dev`, `build`, `test`) and npm dependencies.
- `frontend/vite.config.ts`: Vite build (`outDir: 'dist'`, `base: './'`, `@` alias to `./src`, dev port `3000`).
- `frontend/tsconfig.json`: TypeScript compiler options.
- `frontend/vercel.json`: Vercel static hosting rewrites, security headers, and `.exe` download redirects.
- `Paralegal.spec`: PyInstaller bundling rules (`frontend/dist` and `assets` datas, hidden imports).

**Core Logic:**
- `core/routes.py`: Central HTTP endpoint dispatcher (`RouteHandler`).
- `core/kvkk_detector.py`: KVKK sensitive entity extraction (`KVKKDetector`, `KVKKEntity`).
- `core/redactor.py`: Physical PyMuPDF redaction engine (`PDFRedactor`).
- `frontend/src/api.ts`: Frontend-to-backend HTTP client (`api`).
- `frontend/src/services/clientPdfEngine.ts`: Client-side `pdf-lib` fallback engine.

**Testing:**
- `tests/`: Backend `pytest` suite (`test_*.py`).
- `frontend/scripts/run-tests.mjs`: Frontend test runner executing `frontend/src/test/*.test.ts`.
- `frontend/test_p1_t3_verification.mjs`, `frontend/test_p2_t1_verification.mjs`: Standalone frontend verification scripts.

## Naming Conventions

**Files:**
- Python modules: `snake_case.py` (e.g., `core/kvkk_detector.py`, `core/excel_converter.py`, `tests/test_pdf_merger.py`).
- React components: `PascalCase.tsx` (e.g., `LandingHub.tsx`, `SealingModal.tsx`), with workspace entry points using `FolderName/index.tsx`.
- React hooks: `camelCase` prefixed with `use` (`useRedactorState.ts`, `useConverterState.ts`).
- Frontend services, utilities, and tests: `camelCase.ts` / `camelCase.test.ts` (e.g., `clientPdfEngine.ts`, `zoomGuard.ts`, `undoRedo.test.ts`).

**Directories:**
- Backend & root: `lowercase` / `snake_case` (`core/`, `tests/`, `scripts/`, `samples/ornekler/`).
- Frontend feature workspaces: `PascalCase` (`RedactorWorkspace/`, `ConverterWorkspace/`, `MergerWorkspace/`), with nested `components/` and `hooks/` folders in `lowercase`.

## Where to Add New Code

**New Backend Document Converter or Processor:**
- Implementation: `core/<format>_converter.py` (export class in `core/__init__.py`)
- Route wiring: Register handler in `core/routes.py` (`get_post_routes()`) and expose client method in `frontend/src/api.ts`
- Tests: `tests/test_<format>_converter.py`

**New KVKK Detection Rule or Scoring Heuristic:**
- Gazetteer / morphology data: `core/gazetteer.py`
- Scoring / negative filter rules: `core/scoring.py`
- Regex / extraction pipeline: `core/kvkk_detector.py`
- Tests: `tests/test_kvkk_detector.py` or `tests/test_kvkk_scoring_engine.py`

**New Frontend Workspace or Feature:**
- Workspace folder: `frontend/src/components/<Feature>Workspace/index.tsx`
- Workspace state hook: `frontend/src/components/<Feature>Workspace/hooks/use<Feature>State.ts`
- Subcomponents: `frontend/src/components/<Feature>Workspace/components/<Component>.tsx`
- Mode registration: Add mode union to `WorkspaceMode` in `frontend/src/types.ts` and render branch in `frontend/src/App.tsx`
- Tests: `frontend/src/test/<feature>.test.ts`

**Shared Frontend Utilities / Services:**
- Shared helpers: `frontend/src/utils/<helper>.ts`
- Client-side / environment services: `frontend/src/services/<service>.ts`

## Special Directories

**`frontend/dist/`:**
- Purpose: Compiled Vite production bundle served by `server.py` and packaged by `Paralegal.spec`.
- Generated: Yes (`npm run build` inside `frontend/`).
- Committed: Check `.gitignore` (generated build artifact).

**`build/`, `dist/`, `dist_installer/`:**
- Purpose: PyInstaller and Inno Setup output directories for `Paralegal.exe` and `Paralegal_Setup.exe`.
- Generated: Yes (`scripts/build_exe.bat`, `scripts/build_installer.bat`).
- Committed: No (build output).

**`.planning/`:**
- Purpose: GSD planning and codebase analysis documents.
- Generated: Yes (by GSD workflows).
- Committed: Yes.

---

*Structure analysis: 2026-12-02*
