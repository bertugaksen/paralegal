# Paralegal — Onboarding Summary

**Date:** 2026-12-22
**Branch:** `main` (latest commit: `fc22520`)
**Workspace:** `c:\Users\Hp\Desktop\yazılım falan\Paralegal`

## Existing Planning State (Preserved)
- **Codebase map (`.planning/codebase/`):** All 7 documents present (`ARCHITECTURE.md`, `CONCERNS.md`, `CONVENTIONS.md`, `INTEGRATIONS.md`, `STACK.md`, `STRUCTURE.md`, `TESTING.md`).
- **Milestones:**
  - `v1.1` — Shipped & archived (`milestones/v1.1-ROADMAP.md`, `milestones/v1.1-REQUIREMENTS.md`).
  - `v1.2` — Phases 6–8 completed & Windows installer released (`v1.2.0`).
- **Core docs:** `PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`, `MILESTONES.md` present and untouched.

## Recent Features & Current Working Tree
- **Committed (`ff73bcd`, `fc22520`):**
  - Strict `9.8 MB` UYAP safe ceiling in `core/redactor.py` (metadata → color → grayscale).
  - Shared `core/pdf_splitter.py` with document-boundary plan, range parsing, bookmark shifting.
  - Visual boundary preview (`SplitBoundaryPreview.tsx`, `PageZoomModal`) + standalone `SplitterWorkspace`.
  - Smooth `motion/react` `Reorder` drag-and-drop (`ReorderablePdfCard.tsx`).
  - Responsive 4-card `LandingHub` + non-overlapping `flex-col` `MergerWorkspace` shell.
  - Removed floating `Hızlı İnceleme` bar from `RedactorWorkspace/index.tsx`.
  - Frontend tests aligned with `#18312B` / `#C4623D` / `#F6F4EF` forest green theme (**43/43 passing**).
- **Uncommitted (ready to review/commit):**
  - Local offline Turkish NER ONNX engine (`core/turkish_ner.py`, `scripts/download_ner_model.py`, `tests/test_turkish_ner.py`).
  - Pre-quantized model downloaded at `assets/models/turkish-ner-onnx/` (`177.6 MB`, `.onnx` gitignored).
  - Hybrid integration in `core/kvkk_detector.py` + `ner_available` flag in `core/routes.py` + PyInstaller bundling in `Paralegal.spec` (**178/178** NER + KVKK + redactor pytest tests passing).

## Recommended Next Command
1. Review and commit the local Turkish NER ONNX engine (`core/turkish_ner.py` + related files).
2. Run `/gsd-new-milestone` to formally track `v1.3` (UYAP 9.8 MB, PDF Splitter, Turkish NER ONNX) and build `v1.3.0` desktop installer.
