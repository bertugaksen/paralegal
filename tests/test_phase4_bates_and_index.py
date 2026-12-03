"""
Phase 4: Bates Sayfa Numaralandırma, Dava Evrak Fihristi Kapağı ve Yerel OCR Motor Testleri
"""

import pymupdf as fitz
from core.ocr_engine import LocalOCREngine
from core.pdf_merger import PDFMerger


def test_merge_with_bates_and_index_cover(tmp_path):
    pdf1 = tmp_path / "dava_dilekcesi.pdf"
    pdf2 = tmp_path / "kira_sozlesmesi.pdf"

    d1 = fitz.open()
    p1 = d1.new_page()
    p1.insert_text((72, 72), "DAVA DILEKCESI ICERIGI")
    d1.save(str(pdf1))
    d1.close()

    d2 = fitz.open()
    p2a = d2.new_page()
    p2a.insert_text((72, 72), "KIRA SOZLESMESI SAYFA 1")
    p2b = d2.new_page()
    p2b.insert_text((72, 72), "KIRA SOZLESMESI SAYFA 2")
    d2.save(str(pdf2))
    d2.close()

    out_pdf = tmp_path / "fihristli_bates.pdf"
    res = PDFMerger.merge_pdfs(
        [str(pdf1), str(pdf2)],
        output_path=str(out_pdf),
        add_bookmarks=True,
        add_bates_numbers=True,
        add_index_cover=True,
    )

    assert res["success"] is True
    # 1 cover + 1 + 2 = 4 pages
    assert res["total_pages"] == 4

    merged = fitz.open(str(out_pdf))
    try:
        assert len(merged) == 4
        cover_text = merged[0].get_text()
        assert "DAVA DOSYASI EVRAK" in cover_text
        assert "dava dilekcesi" in cover_text
        assert "Sayfa 1 / 4" in merged[0].get_text()
        assert "Sayfa 4 / 4" in merged[3].get_text()
        toc = merged.get_toc()
        assert toc[0][1] == "0. Dava Dosyası Evrak Fihristi"
        assert toc[0][2] == 1
        assert toc[1][2] == 2
    finally:
        merged.close()


def test_ocr_engine_availability():
    import sys
    assert LocalOCREngine.is_available() == (sys.platform == "win32")


def test_merge_with_page_configs_exclude_and_rotate(tmp_path):
    pdf1 = tmp_path / "doc1.pdf"
    d1 = fitz.open()
    for i in range(3):
        p = d1.new_page()
        p.insert_text((72, 72), f"SAYFA {i + 1}")
    d1.save(str(pdf1))
    d1.close()

    out_pdf = tmp_path / "edited.pdf"
    res = PDFMerger.merge_pdfs(
        [str(pdf1)],
        output_path=str(out_pdf),
        add_bookmarks=False,
        page_configs={
            str(pdf1): {
                "excluded_pages": [2],
                "rotations": {"3": 90},
            }
        },
    )
    assert res["total_pages"] == 2
    merged = fitz.open(str(out_pdf))
    try:
        assert "SAYFA 1" in merged[0].get_text()
        assert "SAYFA 3" in merged[1].get_text()
        assert merged[1].rotation == 90
    finally:
        merged.close()
