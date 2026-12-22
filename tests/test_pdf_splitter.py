import io
import os
import pymupdf as fitz
import pytest
from PIL import Image

from core.pdf_merger import PDFMerger
from core.pdf_splitter import PDFSplitter
from core.redactor import PDFRedactor


def _make_text_pdf(path: str, pages: int, prefix: str = "Sayfa"):
    doc = fitz.open()
    for i in range(pages):
        page = doc.new_page()
        page.insert_text((72, 72), f"{prefix} {i + 1} - Hukuki delil metni")
    doc.save(path)
    doc.close()


def _make_noisy_image_pdf(path: str, pages: int = 3, width: int = 1200, height: int = 1600):
    """Sıkıştırılabilir ama büyük başlangıç boyutlu taranmış benzeri PDF üretir."""
    doc = fitz.open()
    for i in range(pages):
        img = Image.new("RGB", (width, height), (255, 255, 255))
        # Rastgele gürültü yerine PNG olarak büyük tutan deterministik gradyan + bantlar
        px = img.load()
        for y in range(0, height, 4):
            r = (y * 3 + i * 40) % 255
            g = (y * 5 + i * 20) % 255
            b = (y * 7 + i * 10) % 255
            for x in range(0, width, 4):
                px[x, y] = (r, g, b)
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        page = doc.new_page(width=595, height=842)
        page.insert_image(page.rect, stream=buf.getvalue())
    doc.save(path)
    doc.close()


class TestParsePageRanges:
    def test_valid_ranges_and_single_pages(self):
        groups = PDFSplitter.parse_page_ranges("1-3, 4, 5-8", total_pages=10)
        assert len(groups) == 3
        assert groups[0] == {"label": "Parça 1", "start_page": 1, "end_page": 3, "page_count": 3}
        assert groups[1] == {"label": "Parça 2", "start_page": 4, "end_page": 4, "page_count": 1}
        assert groups[2] == {"label": "Parça 3", "start_page": 5, "end_page": 8, "page_count": 4}

    def test_invalid_format_raises(self):
        with pytest.raises(ValueError):
            PDFSplitter.parse_page_ranges("1-abc", total_pages=10)

    def test_out_of_bounds_raises(self):
        with pytest.raises(ValueError):
            PDFSplitter.parse_page_ranges("1-15", total_pages=10)

    def test_reversed_range_raises(self):
        with pytest.raises(ValueError):
            PDFSplitter.parse_page_ranges("8-3", total_pages=10)


class TestPDFSplitterAndMerger:
    def test_split_by_ranges_creates_valid_parts_and_shifts_toc(self, tmp_path):
        src = str(tmp_path / "dava_dosyasi.pdf")
        _make_text_pdf(src, pages=6, prefix="Evrak")
        doc = fitz.open(src)
        doc.set_toc([[1, "Dilekçe", 1], [1, "Ek-1", 3], [1, "Ek-2", 5]])
        tmp_toc = str(tmp_path / "dava_dosyasi_toc.pdf")
        doc.save(tmp_toc)
        doc.close()

        res = PDFSplitter.split_by_ranges(
            tmp_toc,
            "1-2, 3-6",
            output_dir=str(tmp_path / "out"),
            base_name="dosya",
        )
        assert res["success"] is True
        assert res["part_count"] == 2
        assert res["all_under_uyap_limit"] is True

        p1 = fitz.open(res["parts"][0]["output_path"])
        p2 = fitz.open(res["parts"][1]["output_path"])
        try:
            assert len(p1) == 2
            assert len(p2) == 4
            assert p1.get_toc() == [[1, "Dilekçe", 1]]
            assert p2.get_toc() == [[1, "Ek-1", 1], [1, "Ek-2", 3]]
        finally:
            p1.close()
            p2.close()

    def test_document_boundary_plan_preserves_whole_documents(self, tmp_path):
        p1 = str(tmp_path / "belge1.pdf")
        p2 = str(tmp_path / "belge2.pdf")
        p3 = str(tmp_path / "belge3.pdf")
        _make_text_pdf(p1, pages=2, prefix="B1")
        _make_text_pdf(p2, pages=2, prefix="B2")
        _make_text_pdf(p3, pages=2, prefix="B3")

        merged_out = str(tmp_path / "merged.pdf")
        merged = PDFMerger.merge_pdfs([p1, p2, p3], output_path=merged_out)
        assert merged["success"] is True
        assert "under_uyap_limit" in merged
        assert "doc_entries" in merged
        assert len(merged["doc_entries"]) == 3

        # Tek bir belgenin sığacağı ama üçünün birlikte sığmayacağı küçük sınır kullan
        with fitz.open(merged_out) as m_doc:
            single_size = PDFSplitter._estimate_range_bytes(m_doc, 1, 2)
        plan = PDFSplitter.build_document_boundary_plan(
            merged_out,
            merged["doc_entries"],
            max_bytes=int(single_size * 1.4),
        )
        assert len(plan["groups"]) >= 2
        assert plan["has_oversized_document"] is False
        for grp in plan["groups"]:
            assert grp["page_count"] == 2
            assert len(grp["documents"]) == 1

    def test_optimize_for_uyap_reports_limit_exceeded_honestly(self, tmp_path):
        src = str(tmp_path / "img_test.pdf")
        _make_noisy_image_pdf(src, pages=2, width=800, height=1000)

        # Fiziksel olarak ulaşılamaz 1 KB tavan ile under_uyap_limit=False döndüğünü doğrula
        res = PDFRedactor.optimize_for_uyap_if_needed(src, max_bytes=1024)
        assert res["under_uyap_limit"] is False
        assert res["optimized"] is True
        assert res["final_size"] < res["original_size"]
        assert res["compression_tier"] in ("metadata", "color", "grayscale")
        assert os.path.exists(src)

    def test_suggest_page_splits_under_limit_returns_single_part(self, tmp_path):
        src = str(tmp_path / "small.pdf")
        _make_text_pdf(src, pages=4, prefix="Kucuk")
        preview = PDFSplitter.suggest_page_splits(src)
        assert preview["under_uyap_limit"] is True
        assert len(preview["suggested_groups"]) == 1
        assert preview["suggested_groups"][0]["start_page"] == 1
        assert preview["suggested_groups"][0]["end_page"] == 4
