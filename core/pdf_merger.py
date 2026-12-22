"""
Paralegal - High-Performance PDF Merger Module
%100 Yerel, Sıfır İnternet, Sıfır Telemetri.

Birden fazla PDF belgesini (taranmış deliller, tensip zabıtları, dava/cevap dilekçeleri,
bilirkişi raporları vb.) tek bir UYAP uyumlu dava dosyası halinde birleştirir.

Özellikler:
1. Akıllı İçindekiler / Yer İmleri (Hierarchical Table of Contents & Bookmarks):
   - Her orijinal belgenin dosya adından otomatik olarak ana yer imi (bookmark) üretir.
   - Kaynak belgelerin kendi iç yer imleri varsa sayfa numaralarını kaydırarak alt başlık olarak korur.
2. Düşük Bellek Tüketimi & Çerçeve Akışı:
   - Bellek tüketimini minimumda tutarak onlarca sayfalık dosyaları anlık işler.
3. UYAP 10 MB Otomatik Koruma:
   - Birleştirilen dosya UYAP'ın 10 MB sınırını aşarsa kalite kaybı olmadan optimize edilir.
"""

import os
from pathlib import Path
from typing import List, Optional, Callable, Dict, Any
import pymupdf as fitz

from core.utils import format_size as _shared_format_size, get_logger


class PDFMerger:
    """PDF belgelerini yüksek performans ve yer imi korumasıyla birleştiren motor."""

    SUPPORTED_EXTENSIONS = {".pdf"}

    @classmethod
    def is_supported(cls, file_path: str) -> bool:
        """Dosyanın desteklenen bir PDF formatı olup olmadığını denetler."""
        return Path(file_path).suffix.lower() in cls.SUPPORTED_EXTENSIONS

    @staticmethod
    def format_size(size_bytes: int) -> str:
        """Bayt cinsinden dosya boyutunu okunabilir formata dönüştürür."""
        return _shared_format_size(size_bytes)

    @classmethod
    def get_pdf_info(cls, pdf_path: str) -> Dict[str, Any]:
        """
        PDF belgesinin sayfa sayısı, boyutu ve yer imi gibi temel meta verilerini döndürür.
        """
        p = Path(pdf_path)
        if not p.exists():
            raise FileNotFoundError(f"PDF dosyası bulunamadı: {pdf_path}")

        if not cls.is_supported(pdf_path):
            raise ValueError(f"Desteklenmeyen dosya türü: {p.suffix}")

        size_bytes = os.path.getsize(pdf_path)

        try:
            doc = fitz.open(pdf_path)
            try:
                page_count = len(doc)
                is_encrypted = doc.is_encrypted
                has_toc = bool(doc.get_toc())
                title = doc.metadata.get("title") or ""
            finally:
                doc.close()

            return {
                "path": str(p.resolve()),
                "filename": p.name,
                "page_count": page_count,
                "size_bytes": size_bytes,
                "size_formatted": cls.format_size(size_bytes),
                "is_encrypted": is_encrypted,
                "has_toc": has_toc,
                "title": title
            }
        except Exception as e:
            return {
                "path": str(p.resolve()),
                "filename": p.name,
                "page_count": 0,
                "size_bytes": size_bytes,
                "size_formatted": cls.format_size(size_bytes),
                "is_encrypted": False,
                "has_toc": False,
                "error": str(e)
            }

    @classmethod
    def _build_index_cover_doc(cls, doc_entries: List[Dict[str, Any]], total_content_pages: int) -> fitz.Document:
        """Dava dosyası evrak fihristi kapağını Türkçe font destekli A4 PDF olarak üretir."""
        import io
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
        from core.utils import register_turkish_reportlab_font

        reg_font, bold_font = register_turkish_reportlab_font()
        buf = io.BytesIO()
        doc = SimpleDocTemplate(
            buf,
            pagesize=A4,
            leftMargin=42,
            rightMargin=42,
            topMargin=42,
            bottomMargin=42,
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "FihristTitle",
            parent=styles["Heading1"],
            fontName=bold_font,
            fontSize=15,
            leading=20,
            textColor=colors.HexColor("#0E254A"),
            spaceAfter=6,
        )
        sub_style = ParagraphStyle(
            "FihristSub",
            parent=styles["Normal"],
            fontName=reg_font,
            fontSize=9,
            leading=13,
            textColor=colors.HexColor("#575A65"),
            spaceAfter=14,
        )
        hdr_style = ParagraphStyle(
            "FihristHdr",
            parent=styles["Normal"],
            fontName=bold_font,
            fontSize=9,
            leading=12,
            textColor=colors.white,
        )
        cell_style = ParagraphStyle(
            "FihristCell",
            parent=styles["Normal"],
            fontName=reg_font,
            fontSize=9,
            leading=12,
            textColor=colors.HexColor("#121316"),
        )

        import datetime
        now_str = datetime.datetime.now().strftime("%d.%m.%Y %H:%M")

        elements = [
            Paragraph("DAVA DOSYASI EVRAK FİHRİSTİ", title_style),
            Paragraph(
                f"Düzenlenme Tarihi: {now_str} | Toplam Belge: {len(doc_entries)} | Toplam İçerik Sayfası: {total_content_pages}",
                sub_style,
            ),
        ]

        rows = [[
            Paragraph("Sıra", hdr_style),
            Paragraph("Belge / Delil Adı", hdr_style),
            Paragraph("Başlangıç", hdr_style),
            Paragraph("Sayfa", hdr_style),
        ]]
        for entry in doc_entries:
            rows.append([
                Paragraph(str(entry["index"]), cell_style),
                Paragraph(entry["title"], cell_style),
                Paragraph(f"Sayfa {entry['start_page']}", cell_style),
                Paragraph(f"{entry['page_count']}", cell_style),
            ])

        table = Table(rows, colWidths=[38, 320, 82, 70], repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0E254A")),
            ("GRID", (0, 0), (-1, -1), 0.6, colors.HexColor("#121316")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F4EFEA")]),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ]))
        elements.append(table)
        elements.append(Spacer(1, 14))
        elements.append(
            Paragraph(
                "Paralegal Yerel Hukuk İstasyonu tarafından %100 çevrimdışı olarak oluşturulmuştur.",
                sub_style,
            )
        )

        doc.build(elements)
        return fitz.open(stream=buf.getvalue(), filetype="pdf")

    @classmethod
    def merge_pdfs(
        cls,
        input_paths: List[str],
        output_path: Optional[str] = None,
        add_bookmarks: bool = True,
        progress_callback: Optional[Callable[[int, int, str], None]] = None,
        add_bates_numbers: bool = False,
        add_index_cover: bool = False,
        page_configs: Optional[Dict[str, Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """
        Birden fazla PDF belgesini sıralı olarak tek bir PDF dosyasında birleştirir.
        
        Args:
            input_paths: Birleştirilecek PDF dosyalarının mutlak yolları (sıralı liste).
            output_path: Kaydedilecek hedef PDF yolu. Belirtilmezse ilk dosyanın yanına oluşturulur.
            add_bookmarks: Her dosya için hiyerarşik yer imi (içindekiler) oluşturulsun mu?
            progress_callback: İlerleme durumunu bildiren callback fonksiyonu.

        Returns:
            Dict içeren: success, output_path, total_pages, file_count, size_bytes, size_formatted
        """
        if not input_paths:
            raise ValueError("Birleştirilecek PDF dosya listesi boş olamaz.")

        # Dosyaların varlığını ve formatını doğrula
        valid_paths: List[Path] = []
        for p_str in input_paths:
            p = Path(p_str)
            if not p.exists():
                raise FileNotFoundError(f"PDF dosyası bulunamadı: {p_str}")
            if not cls.is_supported(p_str):
                raise ValueError(f"Desteklenmeyen dosya formatı ({p.suffix}): {p_str}")
            valid_paths.append(p)

        if output_path is None:
            first_p = valid_paths[0]
            output_path = str(first_p.parent / f"{first_p.stem}_birlestirilmis.pdf")
        else:
            out_dir = os.path.dirname(output_path)
            if out_dir:
                os.makedirs(out_dir, exist_ok=True)

        merged_doc = fitz.open()
        combined_toc: List[List[Any]] = []
        doc_entries: List[Dict[str, Any]] = []
        current_page_offset = 0
        total_files = len(valid_paths)

        try:
            for idx, p in enumerate(valid_paths):
                if progress_callback:
                    progress_callback(
                        idx + 1,
                        total_files,
                        f"Dosya birleştiriliyor ({idx + 1}/{total_files}): {p.name}"
                    )

                src_doc = fitz.open(str(p))
                try:
                    src_page_count = len(src_doc)
                    if src_page_count == 0:
                        continue

                    cfg = (page_configs or {}).get(str(p)) or (page_configs or {}).get(input_paths[idx]) or {}
                    excluded_set = set(int(x) for x in cfg.get("excluded_pages", []) if isinstance(x, (int, str)))
                    rot_map = {int(k): int(v) for k, v in (cfg.get("rotations") or {}).items()}
                    included_indices = [i for i in range(src_page_count) if (i + 1) not in excluded_set]
                    if not included_indices:
                        continue

                    clean_stem = p.stem.replace("_", " ").strip()
                    doc_entries.append({
                        "index": idx + 1,
                        "title": clean_stem,
                        "start_page": current_page_offset + 1,
                        "page_count": len(included_indices),
                    })

                    # Otomatik hiyerarşik yer imi ekleme
                    if add_bookmarks:
                        file_bookmark_title = f"{idx + 1}. {clean_stem}"
                        combined_toc.append([1, file_bookmark_title, current_page_offset + 1])

                        # Kaynak belgenin kendi yer imleri varsa 2. ve sonraki seviye olarak koru
                        if not excluded_set:
                            try:
                                src_toc = src_doc.get_toc()
                                if src_toc:
                                    for item in src_toc:
                                        lvl, title, pnum = item[0], item[1], item[2]
                                        combined_toc.append([lvl + 1, title, current_page_offset + pnum])
                            except Exception:
                                pass

                    # Sayfaları tekil döndürme ve ayıklama ayarlarıyla hedef belgeye ekle
                    for p_i in included_indices:
                        merged_doc.insert_pdf(src_doc, from_page=p_i, to_page=p_i)
                        rot_deg = rot_map.get(p_i + 1, 0) % 360
                        if rot_deg:
                            inserted_page = merged_doc[-1]
                            inserted_page.set_rotation((inserted_page.rotation + rot_deg) % 360)
                    current_page_offset += len(included_indices)
                finally:
                    src_doc.close()

            # Otomatik Dava Dosyası Evrak Fihristi Kapağı (Sayfa 0)
            if add_index_cover and doc_entries:
                try:
                    shifted_entries = [
                        {**e, "start_page": e["start_page"] + 1} for e in doc_entries
                    ]
                    cover_doc = cls._build_index_cover_doc(shifted_entries, current_page_offset)
                    try:
                        merged_doc.insert_pdf(cover_doc, start_at=0)
                        current_page_offset += 1
                        if add_bookmarks:
                            combined_toc = [[1, "0. Dava Dosyası Evrak Fihristi", 1]] + [
                                [lvl, title, pnum + 1] for lvl, title, pnum in combined_toc
                            ]
                    finally:
                        cover_doc.close()
                except Exception as exc:
                    get_logger("pdf_merger").warning("Evrak fihristi kapağı eklenemedi: %s", exc)

            # Adli Bates Sayfa Numaralandırma (Sayfa X / Y)
            if add_bates_numbers and current_page_offset > 0:
                total_pages = len(merged_doc)
                for p_idx in range(total_pages):
                    page = merged_doc[p_idx]
                    rect = page.rect
                    label = f"Sayfa {p_idx + 1} / {total_pages}"
                    badge_rect = fitz.Rect(rect.width - 118, rect.height - 28, rect.width - 18, rect.height - 10)
                    page.draw_rect(
                        badge_rect,
                        color=(0.055, 0.145, 0.29),
                        fill=(0.985, 0.98, 0.965),
                        width=0.6,
                    )
                    page.insert_textbox(
                        badge_rect,
                        label,
                        fontsize=7.5,
                        fontname="helv",
                        color=(0.055, 0.145, 0.29),
                        align=fitz.TEXT_ALIGN_CENTER,
                    )

            # Yer imlerini birleştirilmiş belgeye kaydet
            if add_bookmarks and combined_toc:
                try:
                    merged_doc.set_toc(combined_toc)
                except Exception:
                    pass

            if progress_callback:
                progress_callback(total_files, total_files, "Birleştirilmiş PDF kaydediliyor...")

            # Sıkıştırma ve gereksiz nesneleri temizleme (deflate + garbage collection)
            merged_doc.save(
                output_path,
                garbage=4,
                deflate=True,
                clean=True
            )
        finally:
            merged_doc.close()

        # UYAP 9.8 MB Güvenli Dosya Boyutu Koruması (sonucu artık yutmuyoruz)
        uyap_opt: Dict[str, Any] = {
            "optimized": False,
            "final_size": os.path.getsize(output_path) if os.path.exists(output_path) else 0,
            "under_uyap_limit": True,
            "uyap_limit_bytes": 0,
            "compression_tier": "none",
        }
        try:
            from core.redactor import PDFRedactor
            uyap_opt = PDFRedactor.optimize_for_uyap_if_needed(output_path)
        except Exception as exc:
            get_logger("pdf_merger").warning("UYAP boyut optimizasyonu sırasında hata: %s", exc)

        final_size = os.path.getsize(output_path) if os.path.exists(output_path) else 0
        limit_bytes = uyap_opt.get("uyap_limit_bytes") or 0
        if not limit_bytes:
            from core.redactor import PDFRedactor
            limit_bytes = PDFRedactor.UYAP_SAFE_MAX_BYTES
        under_uyap_limit = final_size <= limit_bytes

        # Eğer evrak fihristi kapağı eklendiyse doc_entries sayfa numaraları 1 kaydırılmış olmalı
        final_doc_entries = (
            [{**e, "start_page": e["start_page"] + 1} for e in doc_entries]
            if add_index_cover and doc_entries
            else doc_entries
        )

        # Sınır hâlâ aşılıyorsa belge sınırlarını koruyan otomatik bölme planı hazırla
        split_plan = None
        if not under_uyap_limit and final_doc_entries:
            try:
                from core.pdf_splitter import PDFSplitter
                split_plan = PDFSplitter.build_document_boundary_plan(
                    pdf_path=output_path,
                    doc_entries=final_doc_entries,
                    max_bytes=limit_bytes,
                )
            except Exception as exc:
                get_logger("pdf_merger").warning("Belge sınırı bölme planı üretilemedi: %s", exc)

        return {
            "success": True,
            "output_path": output_path,
            "total_pages": current_page_offset,
            "file_count": len(valid_paths),
            "size_bytes": final_size,
            "size_formatted": cls.format_size(final_size),
            "under_uyap_limit": under_uyap_limit,
            "uyap_limit_bytes": limit_bytes,
            "uyap_limit_formatted": cls.format_size(limit_bytes),
            "compression_tier": uyap_opt.get("compression_tier", "none"),
            "uyap_optimized": uyap_opt.get("optimized", False),
            "doc_entries": final_doc_entries,
            "split_plan": split_plan,
        }
