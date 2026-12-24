"""
Paralegal - PyMuPDF Sanitized Redaction Engine
Fiziksel ve kalıcı KVKK anonimleştirme motoru.
Yalnızca siyah kutu çizmekle kalmaz; PDF'in ikili (binary) akışından
ilgili karakterleri, vektörleri ve resim piksellerini kalıcı olarak imha eder.
"""

import hashlib
import os
import re
from typing import List, Tuple, Optional, Dict, Any
import pymupdf as fitz

from core.utils import get_logger


def _compute_file_sha256(file_path: str) -> str:
    """Dosyanın gerçek SHA-256 özetini (hex) hesaplar."""
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class PDFRedactor:
    """PDF belgelerini adli düzeyde kalıcı olarak anonimleştiren motor."""

    @classmethod
    def apply_redactions_to_pdf(
        cls,
        input_pdf_path: str,
        output_pdf_path: str,
        redaction_items: List[Dict[str, Any]],
        fill_color: Tuple[float, float, float] = (0.0, 0.0, 0.0),  # Siyah
        text_overlay: Optional[str] = None,
        font_size: float = 8.0,
        attach_certificate: bool = False,
    ) -> Dict[str, Any]:
        """
        PDF belgesine onaylanan sansürleri kalıcı olarak uygular.
        
        Args:
            input_pdf_path: Kaynak PDF dosya yolu.
            output_pdf_path: Temizlenmiş PDF'in kaydedileceği yol.
            redaction_items: Sansürlenecek alanlar listesi:
                [
                    {
                        'page_number': 0,
                        'rect': (x0, y0, x1, y1),
                        'value': 'metin', # İsteğe bağlı
                        'approved': True
                    },
                    ...
                ]
            fill_color: Sansür kutusu dolgu rengi (R, G, B) 0.0-1.0 arası. Varsayılan siyah.
            text_overlay: Kutu üstüne yazılacak ibare (Örn: '[SANSÜRLENDİ]' veya None).
            font_size: Kutu üstü yazı font boyutu.
            
        Returns:
            Dict: İstatistikler ve başarı raporu.
        """
        if not os.path.exists(input_pdf_path):
            raise FileNotFoundError(f"PDF dosyası bulunamadı: {input_pdf_path}")

        out_dir = os.path.dirname(output_pdf_path)
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)

        input_sha256 = _compute_file_sha256(input_pdf_path)
        doc = fitz.open(input_pdf_path)
        original_page_count = len(doc)
        total_applied = 0

        # Sayfalara göre grupla
        pages_dict: Dict[int, List[Dict[str, Any]]] = {}
        for item in redaction_items:
            if not item.get("approved", True):
                continue
            p_idx = item.get("page_number", 0)
            if p_idx not in pages_dict:
                pages_dict[p_idx] = []
            pages_dict[p_idx].append(item)

        for p_idx, items in pages_dict.items():
            if p_idx < 0 or p_idx >= len(doc):
                continue

            page = doc[p_idx]

            for itm in items:
                rect_coords = itm.get("rect")
                if not rect_coords:
                    continue

                r = fitz.Rect(rect_coords)

                if text_overlay == "__CATEGORY__":
                    cat_label = str(itm.get("category") or "SANSÜRLENDİ").upper()
                    annot_text = f"[{cat_label}]"
                else:
                    annot_text = text_overlay if text_overlay else ""

                # Sansür açıklama (annotation) ekle
                annot = page.add_redact_annot(
                    r,
                    text=annot_text,
                    fontsize=font_size,
                    fill=fill_color,
                    align=fitz.TEXT_ALIGN_CENTER,
                )
                total_applied += 1

            # Sayfadaki tüm sansürleri FİZİKSEL olarak uygula
            # PDF_REDACT_IMAGE_PIXELS: Sansür kutusu altındaki görsel piksellerini de yakar
            page.apply_redactions(
                images=fitz.PDF_REDACT_IMAGE_PIXELS
            )

        # Sayfa metni dışındaki tüm kalıntı alanları temizle:
        # yorumlar (annots), form alanları (widgets), yer imleri (TOC), ek dosyalar, XMP, JS, linkler, küçük resimler
        for page in doc:
            for annot in list(page.annots() or []):
                try:
                    page.delete_annot(annot)
                except Exception:
                    pass
            for widget in list(page.widgets() or []):
                try:
                    page.delete_widget(widget)
                except Exception:
                    pass

        try:
            doc.set_toc([])
        except Exception:
            pass

        try:
            for emb_name in list(doc.embfile_names()):
                doc.embfile_del(emb_name)
        except Exception:
            pass

        try:
            doc.scrub(
                attached_files=True,
                clean_pages=True,
                embedded_files=True,
                hidden_text=True,
                javascript=True,
                metadata=True,
                redactions=True,
                redact_images=0,
                remove_links=True,
                reset_fields=True,
                reset_responses=True,
                thumbnails=True,
                xml_metadata=True,
            )
        except Exception as exc:
            get_logger("redactor").warning("PyMuPDF scrub sırasında uyarı: %s", exc)

        try:
            doc.del_xml_metadata()
        except Exception:
            pass
        doc.set_metadata({})

        # PDF'i tamamen temizleyip sıkıştırarak kaydet
        doc.save(
            output_pdf_path,
            garbage=4,
            deflate=True,
            deflate_images=True,
            deflate_fonts=True,
            clean=True,
        )
        doc.close()

        # UYAP 9.8 MB Dosya Boyutu Koruması
        uyap_opt = cls.optimize_for_uyap_if_needed(output_pdf_path)

        # Doğrulama: Kaydedilen dosyada sayfa metni ve ek alanların (yorum, form, yer imi, ek dosya, üstveri, XMP) temizliğini kontrol et
        approved_values = [
            it.get("value") for it in redaction_items if it.get("value") and it.get("approved", True)
        ]
        verification = cls.verify_redacted_pdf(output_pdf_path, approved_values)

        # Sade ve dürüst "İşlem Özeti" sayfası (yalnızca talep edilirse; kaynak dosya adı ve abartılı beyanlar yok)
        if attach_certificate:
            try:
                import datetime
                now_str = datetime.datetime.now().strftime("%d.%m.%Y %H:%M")
                verify_line = (
                    "GECTI (onaylanan kelimeler metin, ustveri, XMP, yer imi, yorum, form ve eklerde bulunamadi)"
                    if verification["all_cleared"]
                    else f"UYARI: {len(verification['leaked_words'])} deger dosyada hala tespit edildi ({', '.join(sorted(set(verification['leaked_words']))[:5])})"
                )
                summary_text = (
                    "PARALEGAL - ANONIMLESTIRME ISLEM OZETI\n\n"
                    f"ISLEM TARIHI: {now_str}\n"
                    f"KAYNAK DOSYA SHA-256: {input_sha256}\n"
                    "----------------------------------------------------------------------------------------\n\n"
                    f"ORIJINAL SAYFA SAYISI: {original_page_count} (+1 Islem Ozeti Sayfasi)\n"
                    f"UYGULANAN KAPATMA ALANI: {total_applied} Adet\n"
                    "UYGULANAN ISLEM: Secili alanlarin metin ve alt gorsel piksellerinin kaldirilmasi\n"
                    "TEMIZLENEN EK ALANLAR: Yorumlar, form alanlari, yer imleri, ek dosyalar, ustveri ve XMP\n\n"
                    f"KONTROL SONUCU: {verify_line}\n\n"
                    "NOT:\n"
                    "Bu sayfa yalnizca Paralegal yerel masaustu yaziliminin gerceklestirdigi islemlerin\n"
                    "teknik ozetidir. Resmi belge niteligi tasimaz. Gorsel olarak gomulu metinleri ve\n"
                    "yuklenen dosyanin son halini paylasmadan once gozle kontrol ediniz.\n"
                )
                tmp_cert_path = output_pdf_path + ".summary_tmp.pdf"
                doc_out = fitz.open(output_pdf_path)
                try:
                    cert_page = doc_out.new_page(width=595.32, height=841.92)
                    rect_outer = fitz.Rect(36, 36, 559.32, 805.92)
                    cert_page.draw_rect(rect_outer, color=(0.09, 0.19, 0.17), width=1.2)
                    cert_page.insert_textbox(
                        fitz.Rect(55, 60, 540, 780),
                        summary_text,
                        fontsize=10,
                        fontname="helv",
                        color=(0.08, 0.09, 0.1),
                    )
                    doc_out.set_metadata({})
                    try:
                        doc_out.del_xml_metadata()
                    except Exception:
                        pass
                    doc_out.save(
                        tmp_cert_path,
                        garbage=4,
                        deflate=True,
                        deflate_images=True,
                        deflate_fonts=True,
                        clean=True,
                    )
                finally:
                    doc_out.close()
                import shutil
                shutil.move(tmp_cert_path, output_pdf_path)
            except Exception as exc:
                get_logger("redactor").warning("İşlem özeti sayfası eklenemedi: %s", exc)

        final_size = os.path.getsize(output_pdf_path) if os.path.exists(output_pdf_path) else 0
        output_sha256 = _compute_file_sha256(output_pdf_path) if os.path.exists(output_pdf_path) else ""

        return {
            "success": True,
            "output_path": output_pdf_path,
            "total_redactions": total_applied,
            "verification_passed": verification["all_cleared"],
            "leaked_words": verification["leaked_words"],
            "leaked_locations": verification.get("leaked_locations", {}),
            "input_sha256": input_sha256,
            "output_sha256": output_sha256,
            "uyap_optimized": uyap_opt.get("optimized", False),
            "compression_tier": uyap_opt.get("compression_tier", "none"),
            "file_size": final_size,
            "under_uyap_limit": final_size <= PDFRedactor.UYAP_SAFE_MAX_BYTES,
        }

    # Kolaylık ve geriye dönük uyumluluk için alias
    redact_pdf = apply_redactions_to_pdf

    UYAP_MAX_BYTES = 10 * 1024 * 1024  # 10 MB UYAP yükleme sınırı
    UYAP_SAFE_MAX_BYTES = int(9.8 * 1024 * 1024)  # Güvenli pay bırakılmış 9.8 MB tavan

    @classmethod
    def _recompress_pdf_images(
        cls,
        src_path: str,
        dst_path: str,
        quality: int,
        max_dim: int,
        grayscale: bool = False,
    ) -> bool:
        """PDF içindeki görselleri yeniden boyutlandırıp JPEG olarak sıkıştırır."""
        import io
        from PIL import Image

        doc = fitz.open(src_path)
        processed_xrefs = set()
        modified = False
        try:
            for page in doc:
                for img_info in page.get_images(full=True):
                    xref = img_info[0]
                    if xref in processed_xrefs:
                        continue
                    processed_xrefs.add(xref)

                    try:
                        base_image = doc.extract_image(xref)
                        if not base_image or "image" not in base_image:
                            continue

                        raw_bytes = base_image["image"]
                        pil_img = Image.open(io.BytesIO(raw_bytes))

                        w, h = pil_img.size
                        if max(w, h) > max_dim:
                            scale = max_dim / float(max(w, h))
                            new_size = (max(1, int(w * scale)), max(1, int(h * scale)))
                            pil_img = pil_img.resize(new_size, Image.Resampling.LANCZOS)

                        if grayscale:
                            if pil_img.mode in ("RGBA", "LA", "P"):
                                bg = Image.new("RGB", pil_img.size, (255, 255, 255))
                                rgba = pil_img.convert("RGBA")
                                bg.paste(rgba, mask=rgba.split()[3])
                                pil_img = bg.convert("L")
                            elif pil_img.mode != "L":
                                pil_img = pil_img.convert("L")
                        else:
                            if pil_img.mode in ("RGBA", "LA", "P"):
                                bg = Image.new("RGB", pil_img.size, (255, 255, 255))
                                rgba = pil_img.convert("RGBA")
                                bg.paste(rgba, mask=rgba.split()[3])
                                pil_img = bg
                            elif pil_img.mode != "RGB":
                                pil_img = pil_img.convert("RGB")

                        out_buf = io.BytesIO()
                        pil_img.save(out_buf, format="JPEG", quality=quality, optimize=True)
                        new_bytes = out_buf.getvalue()

                        # Küçük görsellerin yeniden kodlama sonrası şişmesini önle
                        if len(new_bytes) < len(raw_bytes) or max(w, h) > max_dim or grayscale:
                            page.replace_image(xref, stream=new_bytes)
                            modified = True
                    except Exception:
                        continue

            if modified:
                doc.set_metadata({})
                doc.save(
                    dst_path,
                    garbage=4,
                    deflate=True,
                    deflate_images=True,
                    deflate_fonts=True,
                    clean=True,
                )
        finally:
            doc.close()

        return modified

    @classmethod
    def optimize_for_uyap_if_needed(
        cls,
        pdf_path: str,
        max_bytes: int = UYAP_SAFE_MAX_BYTES,
    ) -> Dict[str, Any]:
        """
        Eğer üretilen PDF dosyası güvenli UYAP sınırını (varsayılan 9.8 MB) aşıyorsa:
        1. Gereksiz nesne ve meta verileri temizler.
        2. Renkli JPEG kademeli sıkıştırma uygular.
        3. Hâlâ sınırı aşıyorsa adli okunabilirliği koruyarak gri tonlama kademesine geçer.
        Okunabilirlik alt sınırında hâlâ büyükse under_uyap_limit=False döndürür.
        """
        import shutil

        if not os.path.exists(pdf_path):
            return {
                "optimized": False,
                "original_size": 0,
                "final_size": 0,
                "under_uyap_limit": True,
                "uyap_limit_bytes": max_bytes,
                "compression_tier": "none",
            }

        initial_size = os.path.getsize(pdf_path)
        if initial_size <= max_bytes:
            return {
                "optimized": False,
                "original_size": initial_size,
                "final_size": initial_size,
                "under_uyap_limit": True,
                "uyap_limit_bytes": max_bytes,
                "compression_tier": "none",
            }

        temp_opt_path = pdf_path + ".uyap_tmp.pdf"
        current_size = initial_size
        applied_tier = "none"

        # Aşama 0: Meta veri & deflate temizliği (görsel kaybı sıfır)
        try:
            doc = fitz.open(pdf_path)
            try:
                doc.set_metadata({})
                doc.save(
                    temp_opt_path,
                    garbage=4,
                    deflate=True,
                    deflate_images=True,
                    deflate_fonts=True,
                    clean=True,
                )
            finally:
                doc.close()

            if os.path.exists(temp_opt_path):
                new_size = os.path.getsize(temp_opt_path)
                if new_size < current_size:
                    shutil.move(temp_opt_path, pdf_path)
                    current_size = new_size
                    applied_tier = "metadata"
        except Exception as exc:
            get_logger("redactor").warning("UYAP meta veri temizliğinde hata: %s", exc)
        finally:
            if os.path.exists(temp_opt_path):
                try:
                    os.remove(temp_opt_path)
                except OSError:
                    pass

        if current_size <= max_bytes:
            return {
                "optimized": current_size < initial_size,
                "original_size": initial_size,
                "final_size": current_size,
                "under_uyap_limit": True,
                "uyap_limit_bytes": max_bytes,
                "compression_tier": applied_tier,
            }

        # Kademeli sıkıştırma: Önce renkli, yetmezse okunabilir gri tonlama
        tiers = [
            ("color", False, 80, 1800),
            ("color", False, 70, 1500),
            ("color", False, 60, 1200),
            ("color", False, 50, 1100),
            ("grayscale", True, 65, 1400),
            ("grayscale", True, 55, 1200),
            ("grayscale", True, 45, 1000),
            ("grayscale", True, 38, 900),
        ]

        for tier_name, grayscale, quality, max_dim in tiers:
            try:
                modified = cls._recompress_pdf_images(
                    src_path=pdf_path,
                    dst_path=temp_opt_path,
                    quality=quality,
                    max_dim=max_dim,
                    grayscale=grayscale,
                )
                if not modified:
                    break

                if os.path.exists(temp_opt_path):
                    new_size = os.path.getsize(temp_opt_path)
                    if new_size < current_size:
                        shutil.move(temp_opt_path, pdf_path)
                        current_size = new_size
                        applied_tier = tier_name

                if current_size <= max_bytes:
                    break
            except Exception as exc:
                get_logger("redactor").warning("UYAP sıkıştırma adımında hata (%s/%s): %s", quality, max_dim, exc)
                break
            finally:
                if os.path.exists(temp_opt_path):
                    try:
                        os.remove(temp_opt_path)
                    except OSError:
                        pass

        return {
            "optimized": current_size < initial_size,
            "original_size": initial_size,
            "final_size": current_size,
            "under_uyap_limit": current_size <= max_bytes,
            "uyap_limit_bytes": max_bytes,
            "compression_tier": applied_tier,
        }

    @classmethod
    def verify_redacted_pdf(cls, pdf_path: str, sensitive_words: List[Optional[str]]) -> Dict[str, Any]:
        """
        Üretilen PDF'in tüm yüzeylerini denetleyerek sansürlenen kelimelerin
        gerçekten yok edildiğini test eder:
        - Sayfa metni
        - Standart üstveri (metadata)
        - XMP XML üstverisi
        - Yer imleri (TOC / bookmarks)
        - Yorum / not açıklamaları (annots)
        - Form alanları (widgets)
        - Ek dosyalar (embedded files — PDF ise iç metni dâhil)
        """
        surfaces: Dict[str, str] = {
            "sayfa_metni": "",
            "ustveri": "",
            "xmp": "",
            "yer_imleri": "",
            "yorumlar": "",
            "form_alanlari": "",
            "ek_dosyalar": "",
        }

        doc = fitz.open(pdf_path)
        try:
            page_texts: List[str] = []
            annot_texts: List[str] = []
            widget_texts: List[str] = []
            for page in doc:
                page_texts.append(page.get_text())
                for annot in list(page.annots() or []):
                    info = annot.info or {}
                    for k in ("content", "title", "subject"):
                        v = info.get(k)
                        if v:
                            annot_texts.append(str(v))
                for widget in list(page.widgets() or []):
                    if widget.field_name:
                        widget_texts.append(str(widget.field_name))
                    if widget.field_value:
                        widget_texts.append(str(widget.field_value))

            surfaces["sayfa_metni"] = " ".join(page_texts)
            surfaces["yorumlar"] = " ".join(annot_texts)
            surfaces["form_alanlari"] = " ".join(widget_texts)

            meta = doc.metadata or {}
            surfaces["ustveri"] = " ".join(str(v) for v in meta.values() if v)
            try:
                surfaces["xmp"] = doc.get_xml_metadata() or ""
            except Exception:
                surfaces["xmp"] = ""
            try:
                surfaces["yer_imleri"] = " ".join(str(item[1]) for item in (doc.get_toc() or []) if len(item) >= 2)
            except Exception:
                surfaces["yer_imleri"] = ""

            emb_parts: List[str] = []
            try:
                for emb_name in list(doc.embfile_names()):
                    emb_parts.append(str(emb_name))
                    raw = doc.embfile_get(emb_name)
                    if raw:
                        if raw[:4] == b"%PDF":
                            try:
                                sub_doc = fitz.open(stream=raw, filetype="pdf")
                                try:
                                    emb_parts.extend(p.get_text() for p in sub_doc)
                                finally:
                                    sub_doc.close()
                            except Exception:
                                pass
                        else:
                            emb_parts.append(raw.decode("utf-8", errors="ignore"))
            except Exception:
                pass
            surfaces["ek_dosyalar"] = " ".join(emb_parts)
        finally:
            doc.close()

        # Kesme işareti varyasyonlarını (', ’, ʼ, ‘, `, ´) standartlaştır
        norm_surfaces = {k: re.sub(r"['’ʼ‘`´]", "'", v) for k, v in surfaces.items()}

        leaked: List[str] = []
        leaked_locations: Dict[str, List[str]] = {}

        for word in sensitive_words:
            if not word or len(word.strip()) < 3:
                continue
            clean_word = word.strip()
            norm_word = re.sub(r"['’ʼ‘`´]", "'", clean_word)
            parts = [re.escape(p) for p in norm_word.split()]
            escaped_word = r"\s+".join(parts)
            prefix = r"(?<!\w)" if re.match(r"^\w", norm_word) else ""
            suffix = r"(?!\w)" if re.search(r"\w$", norm_word) else ""
            pattern = rf"{prefix}{escaped_word}{suffix}"

            found_in: List[str] = []
            for surf_name, surf_text in norm_surfaces.items():
                if surf_text and re.search(pattern, surf_text, flags=re.IGNORECASE):
                    found_in.append(surf_name)

            if found_in:
                leaked.append(clean_word)
                leaked_locations[clean_word] = found_in

        return {
            "all_cleared": len(leaked) == 0,
            "leaked_words": leaked,
            "leaked_locations": leaked_locations,
        }
