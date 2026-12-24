import hashlib
import pymupdf as fitz

from core.email_html import sanitize_email_html
from core.kvkk_detector import KVKKDetector
from core.redactor import PDFRedactor


class TestPacket1SecurityHardening:
    def test_eight_locations_all_scrubbed_and_honest_summary(self, tmp_path):
        src = str(tmp_path / "secret_source_mehmet.pdf")
        out = str(tmp_path / "sanitized_out.pdf")

        doc = fitz.open()
        page = doc.new_page(width=595, height=842)
        page.insert_text((72, 100), "Davacı: MEHMET YILMAZ beyan sunmuştur.")
        page.insert_text((72, 140), "İlgili kişi MEHMET YILMAZ olarak kayıtlıdır.")

        # Yorum (annotation)
        page.add_text_annot((300, 200), "Gizli not: MEHMET YILMAZ")

        # Form alanı (widget)
        widget = fitz.Widget()
        widget.rect = fitz.Rect(72, 240, 260, 265)
        widget.field_name = "taraf_mehmet"
        widget.field_value = "MEHMET YILMAZ"
        widget.field_type = fitz.PDF_WIDGET_TYPE_TEXT
        page.add_widget(widget)

        # Yer imi (TOC)
        doc.set_toc([[1, "MEHMET YILMAZ Dilekçesi", 1]])

        # Ek dosya (embedded file — içinde TCKN ve isim)
        doc.embfile_add("ek_mehmet.txt", "TCKN 10000000146 MEHMET YILMAZ".encode("utf-8"))

        # Standart üstveri + XMP üstveri
        doc.set_metadata({"author": "MEHMET YILMAZ", "title": "MEHMET YILMAZ Dosyası"})
        xmp = (
            '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>'
            '<x:xmpmeta xmlns:x="adobe:ns:meta/">'
            '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
            '<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/">'
            '<dc:creator>MEHMET YILMAZ</dc:creator>'
            '</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>'
        )
        doc.set_xml_metadata(xmp)
        doc.save(src)
        doc.close()

        # Yalnızca sayfa gövdesindeki 2 "MEHMET YILMAZ" kutusunu bul (form alanına kutu çizmeden scrub ile silindiğini doğrula)
        with fitz.open(src) as scan_doc:
            rects = [r for r in scan_doc[0].search_for("MEHMET YILMAZ") if r.y0 < 200]
        assert len(rects) == 2

        redactions = [
            {"page_number": 0, "rect": (r.x0, r.y0, r.x1, r.y1), "value": "MEHMET YILMAZ", "approved": True}
            for r in rects
        ]

        res = PDFRedactor.apply_redactions_to_pdf(
            input_pdf_path=src,
            output_pdf_path=out,
            redaction_items=redactions,
            attach_certificate=True,
        )

        assert res["success"] is True
        assert res["verification_passed"] is True
        assert res["leaked_words"] == []
        assert res["leaked_locations"] == {}

        # Gerçek SHA-256 doğrulaması
        expected_in = hashlib.sha256(open(src, "rb").read()).hexdigest()
        expected_out = hashlib.sha256(open(out, "rb").read()).hexdigest()
        assert res["input_sha256"] == expected_in
        assert res["output_sha256"] == expected_out

        # 8 yüzeyin hiçbirinde isim / ek dosya / yorum / form / yer imi / XMP kalmamalı
        with fitz.open(out) as clean_doc:
            assert len(clean_doc) == 2  # 1 asıl sayfa + 1 sade İşlem Özeti sayfası
            assert clean_doc.get_toc() == []
            assert list(clean_doc.embfile_names()) == []
            assert not clean_doc.get_xml_metadata()
            assert not any("MEHMET" in str(v).upper() for v in (clean_doc.metadata or {}).values())
            for p in clean_doc:
                assert list(p.annots() or []) == []
                assert list(p.widgets() or []) == []
                assert "MEHMET YILMAZ" not in p.get_text().upper()

            summary_text = clean_doc[1].get_text()
            # İddialı ve yanıltıcı ifadeler yok, dosya adı yok, gerçek SHA-256 var
            assert "T.C." not in summary_text
            assert "DoD" not in summary_text
            assert "5220.22-M" not in summary_text
            assert "secret_source_mehmet.pdf" not in summary_text
            assert expected_in in summary_text
            assert "GECTI" in summary_text

    def test_verify_redacted_pdf_detects_non_body_leaks(self, tmp_path):
        src = str(tmp_path / "leaky.pdf")
        doc = fitz.open()
        page = doc.new_page()
        page.insert_text((72, 100), "Temiz sayfa metni.")
        page.add_text_annot((200, 200), "Yorum içinde SELCUK KARAMAN")
        doc.set_toc([[1, "SELCUK KARAMAN Yer İmi", 1]])
        doc.embfile_add("gizli_ek.txt", b"Ek icinde SELCUK KARAMAN")
        doc.save(src)
        doc.close()

        check = PDFRedactor.verify_redacted_pdf(src, ["SELCUK KARAMAN"])
        assert check["all_cleared"] is False
        assert "SELCUK KARAMAN" in check["leaked_words"]
        locs = set(check["leaked_locations"]["SELCUK KARAMAN"])
        assert {"yorumlar", "yer_imleri", "ek_dosyalar"}.issubset(locs)

    def test_email_html_sanitizer_blocks_unquoted_remote_urls(self):
        raw = '<img src=https://evil.example/pixel.png><a href=http://evil.example/track>Link</a><img src="https://evil2.example/a.gif">'
        cleaned = sanitize_email_html(raw)
        assert "evil.example" not in cleaned
        assert "evil2.example" not in cleaned

    def test_scan_pdf_page_with_diagnostics_reports_unlocated(self, tmp_path):
        src = str(tmp_path / "diag.pdf")
        doc = fitz.open()
        page = doc.new_page()
        page.insert_text((72, 100), "Siradan metin.")
        doc.save(src)
        doc.close()

        with fitz.open(src) as d:
            ents, unlocated, partial = KVKKDetector.scan_pdf_page_with_diagnostics(
                d[0], page_index=0, custom_keywords=["Siradan"]
            )
            assert any(e.value == "Siradan" for e in ents)
            assert isinstance(unlocated, list)
            assert isinstance(partial, list)
