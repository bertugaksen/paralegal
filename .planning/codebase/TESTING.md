---
last_mapped_commit: d82af90c722cc56756c4c6354a1980d79ec7086b
last_mapped_at: 2026-12-02
---
</Coding Conventions>
<Testing Patterns>
**Analysis Date:** 2026-12-02

## Test Framework

**Python Backend Runner:**
- `pytest` (`>=8.0.0` in `requirements.txt`)
- Config: `pytest.ini` (`pythonpath = .`, `testpaths = tests`)

**Frontend Runner:**
- Node.js built-in test runner (`node --test`) orchestrated by `frontend/scripts/run-tests.mjs`
- Bundles each `frontend/src/test/*.test.ts` file on the fly with `esbuild` (`platform: 'node'`, `format: 'esm'`, `packages: 'external'`), executes `node --test` over the temporary `.tmp-*.mjs` bundles, and cleans them up in a `finally` block.
- Note: Standalone verification scripts `frontend/test_p1_t3_verification.mjs` and `frontend/test_p2_t1_verification.mjs` also use `node:test` and `node:assert/strict` directly.

**Assertion Libraries:**
- Python: Native `pytest` `assert` statements and `pytest.raises(...)`.
- Frontend: Node.js `node:assert` / `node:assert/strict` (`assert.strictEqual`, `assert.equal`, `assert.ok`, `assert.match`).

**Run Commands:**
```bash
pytest -q                          # Run all Python backend unit & integration tests
pytest tests/test_kvkk_detector.py # Run a single Python test module
node frontend/scripts/run-tests.mjs # Run all frontend *.test.ts tests (or npm --prefix frontend test)
node --test frontend/test_p1_t3_verification.mjs # Run standalone UI logic verification script
```

## Test File Organization

**Location:**
- **Python:** Centralized in `tests/` at repo root, mirroring `core/` modules (`tests/test_converter.py`, `tests/test_redactor.py`, `tests/test_kvkk_detector.py`, `tests/test_dialog_utils.py`, `tests/test_api_server.py`). Shared fixtures live in `tests/conftest.py`.
- **Frontend:** Centralized in `frontend/src/test/` for TypeScript unit/hook/component tests (`*.test.ts`), plus root-level `frontend/test_*_verification.mjs` scripts for phase verification suites.

**Naming:**
- Python: `test_<module_or_feature>.py` with `Test<Feature>` classes and `test_<behavior>` methods or top-level `test_<behavior>` functions.
- Frontend: `<feature>.test.ts` with `test('...', ...)` blocks.

**Structure:**
```
tests/
├── conftest.py                  # Shared synthetic PIL/PyMuPDF fixtures
├── test_api_server.py           # Live ThreadingHTTPServer integration tests
├── test_kvkk_detector.py        # Unit & parametrized regex/TCKN tests
└── test_*.py                    # Per-module unit tests

frontend/
├── scripts/run-tests.mjs        # esbuild + node --test harness
└── src/test/
    ├── mockReact.ts             # Lightweight hook test harness (renderHook)
    ├── undoRedo.test.ts         # Hook state & history tests
    ├── sidebarFilters.test.ts   # SSR component markup tests
    ├── toolbar.test.ts          # SSR component attribute tests
    ├── clientPdfEngine.test.ts  # Browser PDF/image engine tests
    └── landingHubUpsell.test.ts # Static/config & UI upsell tests
```

## Test Structure

**Python Suite Organization (`tests/test_kvkk_detector.py`, `tests/test_converter.py`):**
```python
class TestTCKNValidation:
    """Tests the official Turkish Republic Identification Number (TCKN) checksum algorithm."""

    @pytest.mark.parametrize(
        "tckn",
        ["10000000146", "12345678950", "11111111110"],
    )
    def test_valid_tckn(self, tckn: str):
        assert KVKKDetector.validate_tckn(tckn) is True
```

**Python Integration Fixture (`tests/test_api_server.py`):**
```python
@pytest.fixture(scope="module")
def api_server():
    server = start_server(PORT)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    time.sleep(0.5)
    yield BASE_URL
    server.shutdown()
```

**Frontend Component SSR Test (`frontend/src/test/toolbar.test.ts`):**
```typescript
import test from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { Toolbar } from '../components/RedactorWorkspace/components/Toolbar';

test('Toolbar: Renders Undo/Redo buttons with disabled attribute when canUndo/canRedo are false', () => {
  const html = ReactDOMServer.renderToString(
    React.createElement(Toolbar, { /* props */ })
  );
  const geriAlMatch = html.match(/<button[^>]*title="Geri Al \(Ctrl\+Z\)"[^>]*>/);
  assert.ok(geriAlMatch, 'Geri Al button should be rendered');
  assert.match(geriAlMatch[0], /\bdisabled=""/);
});
```

**Frontend Hook Test (`frontend/src/test/undoRedo.test.ts`):**
```typescript
import test from 'node:test';
import assert from 'node:assert';
import { renderHook } from './mockReact';
import { useRedactorState } from '../components/RedactorWorkspace/hooks/useRedactorState';

test('Scenario 1: Initial state has canUndo=false and canRedo=false', () => {
  const { result } = renderHook(() => useRedactorState());
  assert.strictEqual(result.current.canUndo, false);
});
```

## Mocking

**Frameworks:**
- Python: `unittest.mock.patch` and `MagicMock` (`tests/test_dialog_utils.py`).
- Frontend: Custom hook harness `frontend/src/test/mockReact.ts` (intercepts React 19's `__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H` to run `useState`, `useRef`, `useCallback`, and `useEffect` deterministically in Node without jsdom).

**Python Mocking Pattern (`tests/test_dialog_utils.py`):**
```python
@patch("core.dialog_utils.filedialog.askopenfilename")
@patch("core.dialog_utils.tk.Tk")
def test_ask_open_filename(self, mock_tk_cls, mock_askopenfilename):
    mock_root = MagicMock()
    mock_tk_cls.return_value = mock_root
    mock_askopenfilename.return_value = "C:/test/sample.pdf"

    result = dialog_utils.ask_open_filename("pdf")
    assert result == "C:/test/sample.pdf"
    mock_root.destroy.assert_called_once()
```

**What to Mock:**
- OS/GUI dialogs and subprocesses (`tk.Tk`, `filedialog.*`, `subprocess.Popen` in `tests/test_dialog_utils.py`).
- React hook dispatcher when testing custom hooks outside a DOM (`frontend/src/test/mockReact.ts`).

**What NOT to Mock:**
- PDF generation/redaction (`fitz`), image conversion (`PIL`), and local HTTP API routing (`start_server` in `tests/test_api_server.py`); test against real synthetic files in `tmp_path` or `samples/`.
- Client-side PDF merging/conversion (`pdf-lib` in `frontend/src/test/clientPdfEngine.test.ts`).

## Fixtures and Factories

**Python Synthetic Fixtures (`tests/conftest.py`):**
- `sample_jpeg`, `sample_multiframe_tiff`, `sample_rgba_png`, `sample_bmp`: Generate real image files in `tmp_path` via Pillow `Image` / `ImageDraw`.
- `sample_sensitive_pdf_path`: Generates a synthetic A4 PDF via `fitz.open()` containing Turkish legal petition text (TCKN, IBAN, phone, plate, email, party names).

**Frontend Test Data Factories (`frontend/src/test/undoRedo.test.ts`, `frontend/src/test/clientPdfEngine.test.ts`):**
```typescript
function createMockRedaction(
  id: string,
  approved: boolean = true,
  category: string = 'TCKN',
  val: string = '12345678901'
): RedactionItem {
  return { id, category, value: val, page_number: 0, rect: [100, 100, 200, 150], confidence: 0.99, approved };
}
```
- Use `PDFDocument.create()` from `pdf-lib` and `new File(...)` in Node to build in-memory PDF and image `File` objects.

## Coverage

**Requirements:** None enforced (no coverage threshold or `pytest-cov` / `c8` configuration present).

**View Coverage:**
- Not configured in `pytest.ini` or `frontend/package.json`.

## Test Types

**Unit Tests:**
- Python: `tests/test_converter.py`, `tests/test_kvkk_detector.py`, `tests/test_kvkk_scoring_engine.py`, `tests/test_redactor.py`, `tests/test_excel_converter.py`, `tests/test_word_converter.py`, `tests/test_msg_converter.py`, `tests/test_pdf_merger.py`, `tests/test_dialog_utils.py`, `tests/test_scanned_pdf_detector.py`.
- Frontend: `frontend/src/test/undoRedo.test.ts`, `frontend/src/test/clientPdfEngine.test.ts`, `frontend/src/test/sidebarFilters.test.ts`, `frontend/src/test/toolbar.test.ts`, `frontend/src/test/landingHubUpsell.test.ts`.

**Integration & Stress Tests:**
- `tests/test_api_server.py`: Spins up a live `ThreadingHTTPServer` on port `52419` and exercises `/api/health`, `/api/load-pdf`, `/api/pdf-page-image`, `/api/scan-pdf`, `/api/search-text`, and `/api/apply-redactions` over HTTP.
- `tests/test_kvkk_10_out_of_10.py` and `tests/test_senior_attorney_stress.py`: High-bar accuracy and edge-case legal document stress tests for KVKK entity detection.

**E2E Tests:**
- Not used (no Playwright/Cypress browser E2E suite in repo; UI components are verified via `ReactDOMServer.renderToString` and `node --test`).

## Common Patterns

**Async Testing (Frontend):**
```typescript
test('inspectFiles: Normal compliant files (under 10 pages, under 10 MB)', async () => {
  const pdf1 = await createTestPdfFile('belge1.pdf', 3);
  const result = await inspectFiles([pdf1]);
  assert.equal(result.totalPages, 3);
  assert.equal(result.exceedsLimit, false);
});
```

**Error Testing:**
- Python: Use `pytest.raises(FileNotFoundError)` or `pytest.raises(ValueError)` on invalid paths/formats.
- Frontend: Use `await assert.rejects(() => mergePdfsClientSide([]), /.../ )` for async rejections.

---

*Testing analysis: 2026-12-02*
