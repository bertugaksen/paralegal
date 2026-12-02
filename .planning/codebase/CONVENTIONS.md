---
last_mapped_commit: d82af90c722cc56756c4c6354a1980d79ec7086b
last_mapped_at: 2026-12-02
---
</Codebase Structure>
<Coding Conventions>
**Analysis Date:** 2026-12-02

## Naming Patterns

**Files:**
- **Python modules (`core/`):** Use `snake_case.py` for all backend modules and entry points (`core/kvkk_detector.py`, `core/excel_converter.py`, `core/dialog_utils.py`, `run_paralegal.py`, `server.py`).
- **Python tests (`tests/`):** Prefix all test files with `test_` in `snake_case.py` (`tests/test_api_server.py`, `tests/test_kvkk_detector.py`, `tests/test_dialog_utils.py`).
- **React components (`frontend/src/components/`):** Use `PascalCase.tsx` for standalone components (`frontend/src/components/LandingHub.tsx`, `frontend/src/components/Toast.tsx`, `frontend/src/components/DesktopUpsellModal.tsx`). For multi-file workspace features, use a `PascalCase` directory with `index.tsx` as the entry point and `components/` + `hooks/` subdirectories (`frontend/src/components/RedactorWorkspace/index.tsx`, `frontend/src/components/ConverterWorkspace/index.tsx`).
- **TypeScript hooks, services, utilities, and tests:** Use `camelCase.ts` (`frontend/src/components/RedactorWorkspace/hooks/useRedactorState.ts`, `frontend/src/services/clientPdfEngine.ts`, `frontend/src/utils/zoomGuard.ts`, `frontend/src/test/undoRedo.test.ts`).

**Functions:**
- **Python:** Use `snake_case` for functions, methods, and module-level helpers (`tr_upper`, `ask_open_filename`, `apply_redactions_to_pdf`). Prefix private/internal helpers with a single underscore (`_normalize_frame`, `_send_json`, `_read_json`).
- **TypeScript/React:** Use `camelCase` for functions, event handlers (`handleSelectMode`, `handleOpenPdf`), and custom hooks (`useRedactorState`, `useConverterState`, `useToast`).

**Variables & Constants:**
- **Python:** Use `snake_case` for local variables and parameters (`input_pdf_path`, `total_applied`). Use `UPPER_SNAKE_CASE` for module-level and class-level constants, compiled regexes, and lookup tables (`BASE_DIR`, `DIST_DIR`, `SUPPORTED_EXTENSIONS`, `TR_UPPER_MAP`, `TCKN_PATTERN`).
- **TypeScript:** Use `camelCase` for state/variables (`pdfMeta`, `currentPage`) and `UPPER_SNAKE_CASE` for constants and configuration maps (`API_BASE`, `DEFAULT_FILTERS`, `CATEGORY_NAMES`, `MAX_HISTORY`, `MAX_CLIENT_PAGES`).

**Types & Classes:**
- **Python:** Use `PascalCase` for classes and dataclasses (`KVKKDetector`, `KVKKEntity`, `PDFRedactor`, `ImageConverter`, `RouteHandler`, `ParalegalAPIHandler`).
- **TypeScript:** Use `PascalCase` for interfaces, type aliases, and props interfaces (`RedactionItem`, `PDFMeta`, `FilterSettings`, `WorkspaceMode`, `RedactorWorkspaceProps`). Suffix component props interfaces with `Props`.

## Code Style

**Formatting:**
- **No automated formatter or linter config** (`.prettierrc*`, `eslint.config.*`, `ruff.toml`, `pyproject.toml`) is present in the repository. Maintain consistency manually:
- **Python:** 4-space indentation, double quotes for strings and docstrings, PEP 8 spacing around classes/functions.
- **TypeScript/React:** 2-space indentation, single quotes for strings/imports (`'react'`, `'./types'`), trailing commas in multi-line objects/arrays, semicolons at statement ends.

**TypeScript Compiler Settings (`frontend/tsconfig.json`):**
- `"strict": false`, `"noUnusedLocals": false`, `"noUnusedParameters": false`, `"noFallthroughCasesInSwitch": true`.
- Target `ES2020`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `allowImportingTsExtensions: false`.
- Always type exported functions, API methods, hook returns, and component props explicitly even though `strict` is disabled.

**Styling (`frontend/src/index.css`):**
- Tailwind CSS v4 (`@import "tailwindcss";`) via `@tailwindcss/vite` (`frontend/vite.config.ts`).
- Define semantic design tokens as CSS custom properties in `:root` (`--bg-app`, `--bg-canvas`, `--ink-primary`, `--ink-secondary`, `--ink-rule`) and reference exact hex values in utility classes (e.g., `bg-[#FBFBFA]`, `text-[#16171A]`, `border-[#1E3A8A]`).
- Local `@font-face` declarations for `'Muller'` weights 300–900 loaded from `/fonts/Muller-*.otf`.

## Import Organization

**Python Order:**
1. Standard library imports (`os`, `sys`, `json`, `re`, `pathlib.Path`, `typing.*`, `dataclasses.dataclass`).
2. Third-party imports (`pymupdf as fitz`, `PIL.Image`, `pytest`).
3. Local `core.*` absolute or package-relative imports (`from core.scoring import ...`, `from .converter import ImageConverter` in `core/__init__.py`).

**TypeScript Order:**
1. External packages (`react`, `lucide-react`, `motion/react`, `pdf-lib`).
2. Internal services, API client, hooks, and sibling components (`../../api`, `./hooks/useRedactorState`, `./components/Toolbar`).
3. Types and context (`../../types`, `../../context/ToastContext`).

**Path Aliases:**
- `frontend/vite.config.ts` defines `@` -> `./src`, though source files predominantly use explicit relative imports (`./types`, `../../api`, `../../../types`). Keep relative imports consistent within feature directories.

## Error Handling

**Python Backend:**
- Validate file existence and format upfront in `core/` methods and raise standard exceptions (`FileNotFoundError`, `ValueError`, `RuntimeError`) with Turkish user-facing messages:
```python
if not in_p.exists():
    raise FileNotFoundError(f"Girdi dosyası bulunamadı: {input_path}")
if not cls.is_supported(str(in_p)):
    raise ValueError(f"Desteklenmeyen dosya formatı: {in_p.suffix}")
```
- In HTTP route handlers (`core/routes.py`, `server.py`), catch exceptions, return structured JSON error payloads (`{"error": str(e)}`) with appropriate HTTP status codes (`400`, `404`, `500`), and guard resource cleanup in `finally:` blocks (closing PIL `Image` frames and PyMuPDF `fitz.Document` handles).
- For non-critical optional post-processing (e.g., UYAP 10 MB size optimization in `core/converter.py`), wrap in `try ... except Exception: pass` only when failure must not block the primary conversion.

**TypeScript Frontend:**
- Centralize HTTP response parsing and error extraction in `safeJson<T>` in `frontend/src/api.ts`:
```typescript
async function safeJson<T = any>(res: Response, defaultError: string = 'İşlem başarısız'): Promise<T> {
  const text = await res.text().catch(() => '');
  if (!res.ok) {
    let msg = defaultError;
    if (text && text.trim()) {
      try {
        const parsed = JSON.parse(text);
        if (parsed.error) msg = parsed.error;
      } catch {
        msg = `${defaultError} (${res.status})`;
      }
    } else {
      msg = `${defaultError} (${res.status})`;
    }
    throw new Error(msg);
  }
  if (!text || !text.trim()) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return {} as T;
  }
}
```
- Wrap async UI operations in `try/catch` and surface errors via `useToast()` (`frontend/src/context/ToastContext.tsx`).

## Logging

**Framework:** Standard output / silenced in frozen GUI mode (no external logging library).

**Patterns:**
- `server.py` overrides `ParalegalAPIHandler.log_message` with `pass` because PyInstaller `--noconsole` builds set `stdout`/`stderr` to `None`.
- Avoid `print()` inside `core/` library modules; reserve `print()` for CLI entry points (`server.py` `__main__` block).

## Comments

**When to Comment:**
- Write domain explanations, UI strings, and inline comments in **Turkish** for product/legal context (e.g., `# UYAP 10 MB Dosya Boyutu Koruması`, `# Sayfalara göre grupla`), and explain non-obvious invariants (e.g., PyInstaller `_MEIPASS` path resolution, `PDF_REDACT_IMAGE_PIXELS` behavior).
- Use section divider comments (`// ============================================================================`) in large test suites (`frontend/src/test/clientPdfEngine.test.ts`, `frontend/test_p2_t1_verification.mjs`).

**Docstrings:**
- Add module-level triple-quoted docstrings at the top of every Python file in `core/`, `tests/`, and `server.py` describing purpose and offline guarantees.
- Add class and public method docstrings with `Args:` and `Returns:` sections on core engine methods (`PDFRedactor.apply_redactions_to_pdf` in `core/redactor.py`).

## Function & Component Design

**Python:**
- Group stateless domain engines as `@classmethod` / `@staticmethod` methods on service classes (`ImageConverter`, `PDFRedactor`, `KVKKDetector`) so callers do not need to manage instance state.
- Use `typing` annotations (`List`, `Dict`, `Optional`, `Tuple`, `Callable`, `Any`) on all public method signatures and `@dataclass` for structured data records (`KVKKEntity` in `core/kvkk_detector.py`).

**React / TypeScript:**
- Extract complex workspace state (including undo/redo stacks and refs) into dedicated custom hooks (`useRedactorState` in `frontend/src/components/RedactorWorkspace/hooks/useRedactorState.ts`, `useConverterState` in `frontend/src/components/ConverterWorkspace/hooks/useConverterState.ts`).
- Define components as named `export const ComponentName: React.FC<Props> = ...` exports rather than default exports.
- Use `cloneRedactions` for immutable deep copies of `RedactionItem[]` before pushing to undo/redo history stacks.

## Module Design

**Exports:**
- `core/__init__.py` re-exports primary engine classes (`ImageConverter`, `ExcelConverter`, `WordConverter`, `MsgConverter`, `EmailConverter`, `PDFMerger`, `KVKKDetector`, `KVKKEntity`, `PDFRedactor`) via `__all__`.
- Frontend workspace folders expose their root component from `index.tsx` and keep subcomponents and hooks local to the workspace directory.

---

*Convention analysis: 2026-12-02*
