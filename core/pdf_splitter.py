"""
Paralegal - UYAP Uyumlu Akıllı PDF Ayırma (Bölme) Motoru
%100 Yerel, Sıfır İnternet, Sıfır Telemetri.

Özellikler:
1. Belge Sınırı Korumalı Grup Planı: Birleştirilmiş dava dosyalarında hiçbir belgeyi
   ortasından bölmeden, ardışık belgeleri UYAP güvenli tavanı (9.8 MB) altında gruplar.
2. Tekil Büyük Belge İçin Sayfa Aralığı Önerisi: Tek bir belgenin kendisi 9.8 MB
   sınırını aşıyorsa en verimli ardışık sayfa aralıklarını önerir.
3. Kullanıcı Onaylı Parçalama: Belge grupları veya özel sayfa aralıklarını (ör. "1-10, 11-22")
   ayrı PDF dosyalarına ayırır ve her parçayı UYAP 9.8 MB sınırı için doğrular.
"""

import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional
import pymupdf as fitz

from core.redactor import PDFRedactor
from core.utils import format_size, get_logger


class PDFSplitter:
    """Belge sınırı ve UYAP boyut limitine duyarlı PDF bölme motoru."""

    SAFE_MAX_BYTES = PDFRedactor.UYAP_SAFE_MAX_BYTES

    @staticmethod
    def _estimate_range_bytes(doc: fitz.Document, start_page: int, end_page: int) -> int:
        """
        1-tabanlı [start_page, end_page] aralığındaki sayfaların gerçek
        sıkıştırılmış PDF bayt boyutunu bellekte ölçer.
        """
        sub = fitz.open()
        try:
            sub.insert_pdf(doc, from_page=start_page - 1, to_page=end_page - 1)
            raw = sub.tobytes(garbage=3, deflate=True, clean=True)
            return len(raw)
        finally:
            sub.close()

    @classmethod
    def parse_page_ranges(cls, ranges_str: str, total_pages: int) -> List[Dict[str, Any]]:
        """
        "1-10, 11-22, 23" biçimindeki sayfa aralığı metnini doğrular ve
        [{"label": "Parça 1", "start_page": 1, "end_page": 10}, ...] döndürür.
        """
        if total_pages <= 0:
            raise ValueError("PDF belgesi boş veya geçersiz.")
        if not ranges_str or not ranges_str.strip():
            raise ValueError("Lütfen en az bir sayfa aralığı girin (ör. 1-10, 11-20).")

        groups: List[Dict[str, Any]] = []
        tokens = [t.strip() for t in re.split(r"[,;\n]+", ranges_str) if t.strip()]
        if not tokens:
            raise ValueError("Geçerli bir sayfa aralığı bulunamadı.")

        for idx, token in enumerate(tokens, start=1):
            match = re.fullmatch(r"(\d+)\s*(?:-\s*(\d+))?", token)
            if not match:
                raise ValueError(f"Geçersiz sayfa aralığı biçimi: '{token}' (ör. 1-10 veya 5).")
            start_p = int(match.group(1))
            end_p = int(match.group(2)) if match.group(2) else start_p
            if start_p < 1 or end_p > total_pages or start_p > end_p:
                raise ValueError(
                    f"Sayfa aralığı belge sınırları dışında: '{token}' (toplam {total_pages} sayfa)."
                )
            groups.append({
                "label": f"Parça {idx}",
                "start_page": start_p,
                "end_page": end_p,
                "page_count": end_p - start_p + 1,
            })

        return groups

    @classmethod
    def _suggest_range_groups_for_span(
        cls,
        doc: fitz.Document,
        span_start: int,
        span_end: int,
        max_bytes: int,
        label_prefix: str = "Parça",
    ) -> List[Dict[str, Any]]:
        """
        [span_start, span_end] aralığını ikili arama + gerçek boyut ölçümüyle
        max_bytes altında kalacak ardışık alt parçalara böler.
        """
        groups: List[Dict[str, Any]] = []
        cursor = span_start
        part_num = 1

        while cursor <= span_end:
            # Önce kalan tüm aralığın sığıp sığmadığını kontrol et
            full_size = cls._estimate_range_bytes(doc, cursor, span_end)
            if full_size <= max_bytes:
                groups.append({
                    "label": f"{label_prefix} {part_num}",
                    "start_page": cursor,
                    "end_page": span_end,
                    "page_count": span_end - cursor + 1,
                    "estimated_bytes": full_size,
                    "estimated_formatted": format_size(full_size),
                    "oversized": False,
                })
                break

            # Ortalama sayfa boyutundan güvenli başlangıç tahmini yap
            total_span_pages = span_end - cursor + 1
            avg_per_page = max(1, full_size / total_span_pages)
            guess_pages = max(1, min(total_span_pages, int((max_bytes * 0.92) / avg_per_page)))
            candidate_end = cursor + guess_pages - 1

            # İkili arama ile sığan en büyük bitiş sayfasını bul
            lo = cursor
            hi = span_end
            best_end = cursor
            best_size = cls._estimate_range_bytes(doc, cursor, cursor)

            if best_size > max_bytes:
                # Tek sayfa bile sınırı aşıyor
                groups.append({
                    "label": f"{label_prefix} {part_num}",
                    "start_page": cursor,
                    "end_page": cursor,
                    "page_count": 1,
                    "estimated_bytes": best_size,
                    "estimated_formatted": format_size(best_size),
                    "oversized": True,
                })
                cursor += 1
                part_num += 1
                continue

            # İlk tahmini hızlı kontrol olarak kullan
            if cursor <= candidate_end <= span_end:
                cand_size = cls._estimate_range_bytes(doc, cursor, candidate_end)
                if cand_size <= max_bytes:
                    best_end = candidate_end
                    best_size = cand_size
                    lo = candidate_end + 1
                else:
                    hi = candidate_end - 1

            while lo <= hi:
                mid = (lo + hi) // 2
                sz = cls._estimate_range_bytes(doc, cursor, mid)
                if sz <= max_bytes:
                    best_end = mid
                    best_size = sz
                    lo = mid + 1
                else:
                    hi = mid - 1

            groups.append({
                "label": f"{label_prefix} {part_num}",
                "start_page": cursor,
                "end_page": best_end,
                "page_count": best_end - cursor + 1,
                "estimated_bytes": best_size,
                "estimated_formatted": format_size(best_size),
                "oversized": False,
            })
            cursor = best_end + 1
            part_num += 1

        return groups

    @classmethod
    def suggest_page_splits(
        cls,
        pdf_path: str,
        max_bytes: int = SAFE_MAX_BYTES,
    ) -> Dict[str, Any]:
        """Tekil bir PDF dosyası için UYAP 9.8 MB sınırına uygun sayfa bölme planı üretir."""
        if not os.path.exists(pdf_path):
            raise FileNotFoundError(f"PDF dosyası bulunamadı: {pdf_path}")

        size_bytes = os.path.getsize(pdf_path)
        doc = fitz.open(pdf_path)
        try:
            total_pages = len(doc)
            if total_pages == 0:
                return {
                    "path": str(Path(pdf_path).resolve()),
                    "filename": Path(pdf_path).name,
                    "total_pages": 0,
                    "size_bytes": size_bytes,
                    "size_formatted": format_size(size_bytes),
                    "uyap_limit_bytes": max_bytes,
                    "under_uyap_limit": size_bytes <= max_bytes,
                    "suggested_groups": [],
                }

            if size_bytes <= max_bytes:
                suggested = [{
                    "label": "Parça 1",
                    "start_page": 1,
                    "end_page": total_pages,
                    "page_count": total_pages,
                    "estimated_bytes": size_bytes,
                    "estimated_formatted": format_size(size_bytes),
                    "oversized": False,
                }]
            else:
                suggested = cls._suggest_range_groups_for_span(doc, 1, total_pages, max_bytes)

            return {
                "path": str(Path(pdf_path).resolve()),
                "filename": Path(pdf_path).name,
                "total_pages": total_pages,
                "size_bytes": size_bytes,
                "size_formatted": format_size(size_bytes),
                "uyap_limit_bytes": max_bytes,
                "under_uyap_limit": size_bytes <= max_bytes,
                "suggested_groups": suggested,
            }
        finally:
            doc.close()

    @classmethod
    def build_document_boundary_plan(
        cls,
        pdf_path: str,
        doc_entries: List[Dict[str, Any]],
        max_bytes: int = SAFE_MAX_BYTES,
    ) -> Dict[str, Any]:
        """
        Birleştirilmiş PDF içindeki belge sınırlarını bozmadan (doc_entries)
        max_bytes altında kalacak önerilen Parça gruplarını döndürür.
        Tek bir belgenin kendisi sınırı aşıyorsa oversized=True ve alt sayfa
        aralığı önerisi üretir.
        """
        if not os.path.exists(pdf_path) or not doc_entries:
            return {"groups": [], "documents": [], "has_oversized_document": False}

        doc = fitz.open(pdf_path)
        try:
            total_pages = len(doc)
            measured_docs: List[Dict[str, Any]] = []
            for entry in doc_entries:
                start_p = max(1, int(entry["start_page"]))
                page_cnt = max(0, int(entry["page_count"]))
                end_p = min(total_pages, start_p + page_cnt - 1)
                if page_cnt == 0 or start_p > end_p:
                    continue
                est_bytes = cls._estimate_range_bytes(doc, start_p, end_p)
                oversized = est_bytes > max_bytes
                measured_docs.append({
                    "index": entry["index"],
                    "title": entry["title"],
                    "start_page": start_p,
                    "end_page": end_p,
                    "page_count": end_p - start_p + 1,
                    "estimated_bytes": est_bytes,
                    "estimated_formatted": format_size(est_bytes),
                    "oversized": oversized,
                })

            groups: List[Dict[str, Any]] = []
            current_docs: List[Dict[str, Any]] = []
            current_bytes = 0
            part_num = 1
            has_oversized = False

            def flush_current():
                nonlocal current_docs, current_bytes, part_num
                if not current_docs:
                    return
                s_page = current_docs[0]["start_page"]
                e_page = current_docs[-1]["end_page"]
                groups.append({
                    "label": f"Parça {part_num}",
                    "start_page": s_page,
                    "end_page": e_page,
                    "page_count": e_page - s_page + 1,
                    "estimated_bytes": current_bytes,
                    "estimated_formatted": format_size(current_bytes),
                    "documents": [d["title"] for d in current_docs],
                    "oversized": current_bytes > max_bytes,
                })
                part_num += 1
                current_docs = []
                current_bytes = 0

            for m_doc in measured_docs:
                if m_doc["oversized"]:
                    flush_current()
                    has_oversized = True
                    sub_ranges = cls._suggest_range_groups_for_span(
                        doc,
                        m_doc["start_page"],
                        m_doc["end_page"],
                        max_bytes,
                        label_prefix=f"Parça {part_num} (Alt",
                    )
                    for sr in sub_ranges:
                        sr["label"] = f"Parça {part_num}"
                        sr["documents"] = [f"{m_doc['title']} (s. {sr['start_page']}-{sr['end_page']})"]
                        groups.append(sr)
                        part_num += 1
                    continue

                if current_docs and (current_bytes + m_doc["estimated_bytes"] > max_bytes):
                    flush_current()

                current_docs.append(m_doc)
                current_bytes += m_doc["estimated_bytes"]

            flush_current()

            return {
                "groups": groups,
                "documents": measured_docs,
                "has_oversized_document": has_oversized,
                "uyap_limit_bytes": max_bytes,
            }
        finally:
            doc.close()

    @classmethod
    def split_by_groups(
        cls,
        source_pdf_path: str,
        groups: List[Dict[str, Any]],
        output_dir: Optional[str] = None,
        base_name: Optional[str] = None,
        max_bytes: int = SAFE_MAX_BYTES,
    ) -> Dict[str, Any]:
        """
        Kullanıcının onayladığı [{label, start_page, end_page}, ...] gruplarını
        ayrı PDF dosyalarına kaydeder ve her parçayı UYAP 9.8 MB sınırına göre kontrol eder.
        """
        src_path = Path(source_pdf_path)
        if not src_path.exists():
            raise FileNotFoundError(f"Kaynak PDF bulunamadı: {source_pdf_path}")
        if not groups:
            raise ValueError("Bölme için en az bir parça grubu belirtilmelidir.")

        target_dir = Path(output_dir) if output_dir else src_path.parent
        target_dir.mkdir(parents=True, exist_ok=True)
        stem = (base_name or src_path.stem).strip()

        src_doc = fitz.open(str(src_path))
        parts: List[Dict[str, Any]] = []
        logger = get_logger("pdf_splitter")

        try:
            total_pages = len(src_doc)
            src_toc = []
            try:
                src_toc = src_doc.get_toc() or []
            except Exception:
                src_toc = []

            for idx, grp in enumerate(groups, start=1):
                start_p = int(grp["start_page"])
                end_p = int(grp["end_page"])
                if start_p < 1 or end_p > total_pages or start_p > end_p:
                    raise ValueError(
                        f"Geçersiz sayfa aralığı: {start_p}-{end_p} (toplam {total_pages} sayfa)."
                    )

                label = str(grp.get("label") or f"Parça {idx}").strip()
                out_path = str(target_dir / f"{stem}_parca_{idx}.pdf")

                part_doc = fitz.open()
                try:
                    part_doc.insert_pdf(src_doc, from_page=start_p - 1, to_page=end_p - 1)
                    # Bu aralık içine düşen yer imlerini kaydırarak koru
                    part_toc = []
                    for item in src_toc:
                        lvl, title, pnum = item[0], item[1], item[2]
                        if start_p <= pnum <= end_p:
                            part_toc.append([lvl, title, pnum - start_p + 1])
                    if part_toc:
                        try:
                            part_doc.set_toc(part_toc)
                        except Exception:
                            pass

                    part_doc.save(out_path, garbage=4, deflate=True, clean=True)
                finally:
                    part_doc.close()

                # Her parça için UYAP 9.8 MB optimizasyonu ve doğrulaması
                opt_info = PDFRedactor.optimize_for_uyap_if_needed(out_path, max_bytes=max_bytes)
                final_size = os.path.getsize(out_path) if os.path.exists(out_path) else 0
                if not opt_info.get("under_uyap_limit", final_size <= max_bytes):
                    logger.warning("Bölünen parça UYAP sınırını aşıyor: %s (%s)", out_path, format_size(final_size))

                parts.append({
                    "index": idx,
                    "label": label,
                    "output_path": out_path,
                    "filename": Path(out_path).name,
                    "start_page": start_p,
                    "end_page": end_p,
                    "page_count": end_p - start_p + 1,
                    "size_bytes": final_size,
                    "size_formatted": format_size(final_size),
                    "under_uyap_limit": final_size <= max_bytes,
                    "compression_tier": opt_info.get("compression_tier", "none"),
                })
        finally:
            src_doc.close()

        return {
            "success": True,
            "source_path": str(src_path.resolve()),
            "output_dir": str(target_dir.resolve()),
            "part_count": len(parts),
            "parts": parts,
            "all_under_uyap_limit": all(p["under_uyap_limit"] for p in parts),
            "uyap_limit_bytes": max_bytes,
        }

    @classmethod
    def split_by_ranges(
        cls,
        source_pdf_path: str,
        ranges_str: str,
        output_dir: Optional[str] = None,
        base_name: Optional[str] = None,
        max_bytes: int = SAFE_MAX_BYTES,
    ) -> Dict[str, Any]:
        """Özel sayfa aralığı metnine göre (ör. '1-10, 11-22') PDF'i böler."""
        if not os.path.exists(source_pdf_path):
            raise FileNotFoundError(f"Kaynak PDF bulunamadı: {source_pdf_path}")
        doc = fitz.open(source_pdf_path)
        try:
            total_pages = len(doc)
        finally:
            doc.close()

        groups = cls.parse_page_ranges(ranges_str, total_pages)
        return cls.split_by_groups(
            source_pdf_path=source_pdf_path,
            groups=groups,
            output_dir=output_dir,
            base_name=base_name,
            max_bytes=max_bytes,
        )
