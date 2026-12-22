"""
Paralegal - High-Fidelity UYAP Document Format (.udf) to PDF Converter
%100 Yerel, Sıfır İnternet, Sıfır Telemetri, Sıfır Java/UYAP Editörü Bağımlılığı.

Gerçek UYAP .udf (format_id="1.8") şemasını birebir destekler:
1. <properties><bgImage bgImageData="...">: Tam sayfa antet / logo arka planı (her sayfaya çizilir;
   UYAP'ın kendi yazım hatası olan bgImageRigtMargin dâhil kenar boşlukları desteklenir).
2. <pageFormat>: Gerçek sol/sağ/üst/alt kenar boşlukları ve sayfa yönü (dikey/yatay A4).
3. <styles>: hvl-default / gövde varsayılan yazı tipi, boyut ve renk kalıtımı.
4. Gerçek TrueType Türkçe Font Aileleri: Times New Roman, Arial, Calibri (kalın/italik/kalın-italik).
5. <paragraph>: LeftIndent, RightIndent, FirstLineIndent (asılı girinti dâhil), LineSpacing,
   SpaceAbove/SpaceBelow, Alignment (sol/orta/sağ/iki yana yaslı), Bulleted (madde işareti).
6. <content> / <space> / <tab>: bold, italic, underline, size, foreground, family.
7. <table>/<row>/<cell>, <header>, <footer>, gömülü <image>, <pageBreak>.
8. Çıktı dosyasını güvenli UYAP 9.8 MB sınırı için otomatik optimize eder.
"""

import base64
import io
import os
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from xml.sax.saxutils import escape as xml_escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Image as RLImage,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from core.utils import get_logger, register_turkish_reportlab_font

_LOGGER = get_logger("udf_converter")

_ALIGN_MAP = {
    "0": TA_LEFT,
    "1": TA_CENTER,
    "2": TA_RIGHT,
    "3": TA_JUSTIFY,
    "left": TA_LEFT,
    "center": TA_CENTER,
    "right": TA_RIGHT,
    "justify": TA_JUSTIFY,
}

# Windows TrueType Font Ailesi Eşleşmeleri (Türkçe karakterler tam destekli)
_FONT_FAMILY_FILES: Dict[str, Tuple[str, str, str, str]] = {
    "times": ("times.ttf", "timesbd.ttf", "timesi.ttf", "timesbi.ttf"),
    "arial": ("arial.ttf", "arialbd.ttf", "ariali.ttf", "arialbi.ttf"),
    "calibri": ("calibri.ttf", "calibrib.ttf", "calibrii.ttf", "calibriz.ttf"),
}
_REGISTERED_FAMILIES: Dict[str, Tuple[str, str, str, str]] = {}


def _get_font_dir() -> Path:
    win_dir = os.environ.get("WINDIR", r"C:\Windows")
    return Path(win_dir) / "Fonts"


def _resolve_font_family(family_name: Optional[str]) -> Tuple[str, str, str, str]:
    """
    UDF'teki yazı tipi adına göre (regular, bold, italic, boldItalic) ReportLab font
    isimlerini kaydeder ve döndürür.
    """
    key = "times"
    if family_name:
        low = family_name.strip().lower()
        if "arial" in low or "helvetica" in low or "sans" in low or "dialog" in low:
            key = "arial"
        elif "calibri" in low:
            key = "calibri"
        elif "times" in low or "serif" in low or "georgia" in low:
            key = "times"

    if key in _REGISTERED_FAMILIES:
        return _REGISTERED_FAMILIES[key]

    font_dir = _get_font_dir()
    files = _FONT_FAMILY_FILES.get(key)
    if files and all((font_dir / f).is_file() for f in files):
        reg_n = f"UDF_{key}_Reg"
        bold_n = f"UDF_{key}_Bold"
        ital_n = f"UDF_{key}_Ital"
        bi_n = f"UDF_{key}_BoldItal"
        try:
            if reg_n not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont(reg_n, str(font_dir / files[0])))
                pdfmetrics.registerFont(TTFont(bold_n, str(font_dir / files[1])))
                pdfmetrics.registerFont(TTFont(ital_n, str(font_dir / files[2])))
                pdfmetrics.registerFont(TTFont(bi_n, str(font_dir / files[3])))
                pdfmetrics.registerFontFamily(
                    reg_n,
                    normal=reg_n,
                    bold=bold_n,
                    italic=ital_n,
                    boldItalic=bi_n,
                )
            _REGISTERED_FAMILIES[key] = (reg_n, bold_n, ital_n, bi_n)
            return _REGISTERED_FAMILIES[key]
        except Exception as exc:
            _LOGGER.warning("TTF font ailesi kaydedilemedi (%s): %s", key, exc)

    reg_fb, bold_fb = register_turkish_reportlab_font()
    _REGISTERED_FAMILIES[key] = (reg_fb, bold_fb, reg_fb, bold_fb)
    return _REGISTERED_FAMILIES[key]


def _strip_ns(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1]
    return tag


def _parse_int(val: Any, default: int = 0) -> int:
    try:
        return int(float(str(val).strip()))
    except (TypeError, ValueError):
        return default


def _parse_float(val: Any, default: float = 0.0) -> float:
    try:
        return float(str(val).strip())
    except (TypeError, ValueError):
        return default


def _parse_bool(val: Any) -> bool:
    return str(val).strip().lower() in ("true", "1", "yes")


def _parse_color_hex(val: Any) -> Optional[str]:
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    if s.startswith("#") and len(s) in (4, 7):
        return s
    try:
        rgb = int(s) & 0xFFFFFF
        return f"#{rgb:06x}"
    except ValueError:
        return None


def _decode_base64_bytes(b64_data: str) -> Optional[bytes]:
    if not b64_data or not b64_data.strip():
        return None
    try:
        clean = b64_data.strip()
        if "," in clean and clean.lower().startswith("data:"):
            clean = clean.split(",", 1)[1]
        return base64.b64decode(clean)
    except Exception as exc:
        _LOGGER.warning("UDF base64 görsel çözümlenemedi: %s", exc)
        return None


def _decode_image_flowable(b64_data: str, max_width: float = 490.0, max_height: float = 180.0) -> Optional[RLImage]:
    raw = _decode_base64_bytes(b64_data)
    if not raw:
        return None
    try:
        img = RLImage(io.BytesIO(raw))
        if img.drawWidth <= 0 or img.drawHeight <= 0:
            return None
        scale = min(1.0, max_width / float(img.drawWidth), max_height / float(img.drawHeight))
        img.drawWidth *= scale
        img.drawHeight *= scale
        return img
    except Exception as exc:
        _LOGGER.warning("UDF görsel flowable oluşturulamadı: %s", exc)
        return None


def _render_inline_text(
    text: str,
    bold: bool = False,
    italic: bool = False,
    underline: bool = False,
    size: Optional[float] = None,
    color_hex: Optional[str] = None,
    font_tuple: Optional[Tuple[str, str, str, str]] = None,
) -> str:
    safe = xml_escape(text).replace("\r\n", "\n").replace("\r", "\n").replace("\n", "<br/>")
    if not safe:
        return ""

    if font_tuple:
        reg_f, bold_f, ital_f, bi_f = font_tuple
        if bold and italic:
            safe = f'<font name="{bi_f}">{safe}</font>'
        elif bold:
            safe = f'<font name="{bold_f}">{safe}</font>'
        elif italic:
            safe = f'<font name="{ital_f}">{safe}</font>'
        else:
            safe = f'<font name="{reg_f}">{safe}</font>'
    else:
        if bold:
            safe = f"<b>{safe}</b>"
        if italic:
            safe = f"<i>{safe}</i>"

    if underline:
        safe = f"<u>{safe}</u>"

    attrs = []
    if size and 6 <= size <= 48:
        attrs.append(f'size="{size:.1f}"')
    if color_hex:
        attrs.append(f'color="{color_hex}"')
    if attrs:
        safe = f'<font {" ".join(attrs)}>{safe}</font>'
    return safe


class UDFConverter:
    """UYAP Doküman Formatı (.udf) dosyalarını yüksek sadakatle PDF'e dönüştüren motor."""

    SUPPORTED_EXTENSIONS = {".udf"}

    @classmethod
    def is_supported(cls, file_path: str) -> bool:
        return Path(file_path).suffix.lower() in cls.SUPPORTED_EXTENSIONS

    @classmethod
    def _read_content_xml(cls, udf_path: str) -> Tuple[str, Dict[str, bytes]]:
        if not zipfile.is_zipfile(udf_path):
            raise ValueError(f"Geçersiz UDF dosyası (ZIP arşivi değil): {udf_path}")

        xml_bytes: Optional[bytes] = None
        extra_files: Dict[str, bytes] = {}
        with zipfile.ZipFile(udf_path, "r") as zf:
            for name in zf.namelist():
                lower = name.lower()
                if lower.endswith("content.xml") and xml_bytes is None:
                    xml_bytes = zf.read(name)
                elif lower.endswith((".png", ".jpg", ".jpeg", ".bmp", ".gif")):
                    extra_files[name] = zf.read(name)

        if not xml_bytes:
            raise ValueError("UDF arşivi içinde content.xml bulunamadı.")

        try:
            xml_text = xml_bytes.decode("utf-8")
        except UnicodeDecodeError:
            xml_text = xml_bytes.decode("cp1254", errors="replace")

        return xml_text, extra_files

    @classmethod
    def _extract_paragraph_flowable(
        cls,
        elem: ET.Element,
        content_text: str,
        default_style: Dict[str, Any],
        max_img_width: float = 490.0,
        extra_files: Optional[Dict[str, bytes]] = None,
    ) -> List[Any]:
        attrib = elem.attrib
        align_key = str(attrib.get("Alignment") or attrib.get("alignment") or "0").lower()
        alignment = _ALIGN_MAP.get(align_key, TA_LEFT)

        p_family = attrib.get("family") or default_style.get("family") or "Times New Roman"
        p_font_tuple = _resolve_font_family(p_family)

        base_size = _parse_float(attrib.get("size") or attrib.get("fontSize"), default_style.get("size", 11.5))
        if base_size < 6 or base_size > 36:
            base_size = 11.5

        left_indent = max(0.0, _parse_float(attrib.get("LeftIndent"), 0.0))
        right_indent = max(0.0, _parse_float(attrib.get("RightIndent"), 0.0))
        first_line_indent = _parse_float(attrib.get("FirstLineIndent"), 0.0)
        line_spacing = _parse_float(attrib.get("LineSpacing"), 0.15)
        # UYAP LineSpacing genelde ek boşluk oranı (0.0 -> 1.15x, 0.25 -> 1.40x, 0.5 -> 1.65x)
        leading = max(base_size * (1.15 + max(0.0, min(1.5, line_spacing))), base_size + 2.0)

        space_before = max(0.0, _parse_float(attrib.get("SpaceAbove"), 0.0))
        space_after = max(0.0, _parse_float(attrib.get("SpaceBelow"), 2.0))

        is_bulleted = _parse_bool(attrib.get("Bulleted"))
        default_color_hex = _parse_color_hex(attrib.get("foreground")) or default_style.get("color") or "#121316"

        style = ParagraphStyle(
            "UDFParagraph",
            fontName=p_font_tuple[0],
            fontSize=base_size,
            leading=leading,
            textColor=colors.HexColor(default_color_hex),
            alignment=alignment,
            leftIndent=left_indent,
            rightIndent=right_indent,
            firstLineIndent=first_line_indent,
            spaceBefore=space_before,
            spaceAfter=space_after,
            bulletFontName=p_font_tuple[0],
            bulletFontSize=base_size,
        )

        markup_parts: List[str] = []
        flowables: List[Any] = []

        if is_bulleted:
            markup_parts.append("•&nbsp;&nbsp;")

        for child in elem:
            ctag = _strip_ns(child.tag).lower()
            c_attr = child.attrib

            if ctag == "image":
                if markup_parts:
                    joined = "".join(markup_parts).strip()
                    if joined:
                        flowables.append(Paragraph(joined, style))
                    markup_parts = []
                img_b64 = c_attr.get("imageData") or c_attr.get("data") or (child.text or "")
                img_w = _parse_float(c_attr.get("width"), max_img_width)
                img_h = _parse_float(c_attr.get("height"), 180.0)
                if img_b64:
                    rl_img = _decode_image_flowable(
                        img_b64,
                        max_width=min(max_img_width, img_w if img_w > 0 else max_img_width),
                        max_height=min(280.0, img_h if img_h > 0 else 180.0),
                    )
                    if rl_img:
                        rl_img.hAlign = "CENTER" if alignment == TA_CENTER else ("RIGHT" if alignment == TA_RIGHT else "LEFT")
                        flowables.append(rl_img)
                elif extra_files and c_attr.get("name"):
                    raw_extra = extra_files.get(c_attr["name"])
                    if raw_extra:
                        rl_img = _decode_image_flowable(
                            base64.b64encode(raw_extra).decode("ascii"),
                            max_width=max_img_width,
                        )
                        if rl_img:
                            flowables.append(rl_img)
                continue

            if ctag in ("content", "space", "tab"):
                offset = _parse_int(c_attr.get("startOffset"), -1)
                length = _parse_int(c_attr.get("length"), 0)
                if ctag == "tab":
                    markup_parts.append("&nbsp;&nbsp;&nbsp;&nbsp;")
                    continue

                if offset >= 0 and length > 0 and content_text:
                    chunk = content_text[offset : offset + length]
                else:
                    chunk = child.text or ""

                if not chunk:
                    continue

                c_family = c_attr.get("family") or p_family
                c_font_tuple = _resolve_font_family(c_family) if c_family != p_family else p_font_tuple
                is_bold = _parse_bool(c_attr.get("bold") or attrib.get("bold"))
                is_italic = _parse_bool(c_attr.get("italic") or attrib.get("italic"))
                is_underline = _parse_bool(c_attr.get("underline") or attrib.get("underline"))
                c_size = _parse_float(c_attr.get("size") or c_attr.get("fontSize"), base_size)
                c_color = _parse_color_hex(c_attr.get("foreground") or c_attr.get("color")) or default_color_hex

                markup_parts.append(
                    _render_inline_text(
                        chunk,
                        bold=is_bold,
                        italic=is_italic,
                        underline=is_underline,
                        size=c_size,
                        color_hex=c_color,
                        font_tuple=c_font_tuple,
                    )
                )

        if not list(elem):
            offset = _parse_int(attrib.get("startOffset"), -1)
            length = _parse_int(attrib.get("length"), 0)
            direct_text = content_text[offset : offset + length] if (offset >= 0 and length > 0 and content_text) else (elem.text or "")
            if direct_text:
                markup_parts.append(
                    _render_inline_text(
                        direct_text,
                        bold=_parse_bool(attrib.get("bold")),
                        italic=_parse_bool(attrib.get("italic")),
                        underline=_parse_bool(attrib.get("underline")),
                        size=base_size,
                        color_hex=default_color_hex,
                        font_tuple=p_font_tuple,
                    )
                )

        if markup_parts:
            joined = "".join(markup_parts)
            while joined.endswith("<br/>"):
                joined = joined[:-5]
            plain_check = joined.replace("•&nbsp;&nbsp;", "").replace("&nbsp;", "").strip()
            if plain_check:
                flowables.append(Paragraph(joined, style))
            else:
                # Gerçek boş paragraf satırını koru
                flowables.append(Spacer(1, max(leading * 0.8, base_size)))

        return flowables

    @classmethod
    def _extract_table_flowable(
        cls,
        table_elem: ET.Element,
        content_text: str,
        default_style: Dict[str, Any],
        avail_width: float = 490.0,
        extra_files: Optional[Dict[str, bytes]] = None,
    ) -> Optional[Table]:
        rows_data: List[List[Any]] = []
        max_cols = 0
        for row_el in table_elem:
            if _strip_ns(row_el.tag).lower() != "row":
                continue
            row_cells: List[Any] = []
            for cell_el in row_el:
                if _strip_ns(cell_el.tag).lower() != "cell":
                    continue
                cell_flows: List[Any] = []
                for inner in cell_el:
                    itag = _strip_ns(inner.tag).lower()
                    if itag == "paragraph":
                        cell_flows.extend(
                            cls._extract_paragraph_flowable(
                                inner, content_text, default_style, max_img_width=avail_width / 2.2, extra_files=extra_files
                            )
                        )
                    elif itag == "image":
                        img_b64 = inner.attrib.get("imageData") or inner.attrib.get("data") or (inner.text or "")
                        rl_img = _decode_image_flowable(img_b64, max_width=avail_width / 2.5, max_height=90.0)
                        if rl_img:
                            cell_flows.append(rl_img)
                row_cells.append(cell_flows if cell_flows else "")
            if row_cells:
                max_cols = max(max_cols, len(row_cells))
                rows_data.append(row_cells)

        if not rows_data or max_cols == 0:
            return None

        for r in rows_data:
            while len(r) < max_cols:
                r.append("")

        col_spans_raw = table_elem.attrib.get("columnSpans", "")
        col_widths: List[float] = []
        if col_spans_raw:
            parts = [p for p in col_spans_raw.split(",") if p.strip()]
            parsed_spans = [_parse_float(p, 0.0) for p in parts]
            if len(parsed_spans) == max_cols and sum(parsed_spans) > 0:
                total_s = sum(parsed_spans)
                col_widths = [avail_width * (s / total_s) for s in parsed_spans]
        if not col_widths:
            col_widths = [avail_width / float(max_cols)] * max_cols

        border_attr = str(table_elem.attrib.get("border", "")).lower()
        has_border = border_attr not in ("none", "0", "false", "bordercell=none", "bordernone")

        t_style = [
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("RIGHTPADDING", (0, 0), (-1, -1), 4),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]
        if has_border:
            t_style.append(("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#2D3748")))

        table = Table(rows_data, colWidths=col_widths, repeatRows=0)
        table.setStyle(TableStyle(t_style))
        return table

    @classmethod
    def _collect_section_flowables(
        cls,
        section_elem: Optional[ET.Element],
        content_text: str,
        default_style: Dict[str, Any],
        avail_width: float = 490.0,
        extra_files: Optional[Dict[str, bytes]] = None,
        skip_header_footer: bool = False,
    ) -> List[Any]:
        if section_elem is None:
            return []
        flows: List[Any] = []
        for child in section_elem:
            tag = _strip_ns(child.tag).lower()
            if skip_header_footer and tag in ("header", "footer"):
                continue
            if tag == "paragraph":
                flows.extend(
                    cls._extract_paragraph_flowable(
                        child, content_text, default_style, max_img_width=avail_width, extra_files=extra_files
                    )
                )
            elif tag == "table":
                tbl = cls._extract_table_flowable(
                    child, content_text, default_style, avail_width=avail_width, extra_files=extra_files
                )
                if tbl:
                    flows.append(tbl)
                    flows.append(Spacer(1, 4))
            elif tag in ("pagebreak", "page-break"):
                flows.append(PageBreak())
            elif tag == "image":
                img_b64 = child.attrib.get("imageData") or child.attrib.get("data") or (child.text or "")
                rl_img = _decode_image_flowable(img_b64, max_width=avail_width, max_height=200.0)
                if rl_img:
                    flows.append(rl_img)
                    flows.append(Spacer(1, 4))
        return flows

    @classmethod
    def parse_udf(cls, udf_path: str) -> Dict[str, Any]:
        xml_text, extra_files = cls._read_content_xml(udf_path)
        root = ET.fromstring(xml_text)

        content_text = ""
        header_elem: Optional[ET.Element] = None
        footer_elem: Optional[ET.Element] = None
        elements_elem: Optional[ET.Element] = None

        page_format = {
            "left_margin": 70.87,
            "right_margin": 70.87,
            "top_margin": 70.87,
            "bottom_margin": 70.87,
            "header_offset": 20.0,
            "footer_offset": 20.0,
            "orientation": 1,  # 1=portrait, 2=landscape
        }
        bg_image: Optional[Dict[str, Any]] = None
        default_style: Dict[str, Any] = {
            "family": "Times New Roman",
            "size": 12.0,
            "color": "#121316",
        }

        for child in root:
            tag = _strip_ns(child.tag).lower()
            if tag == "content":
                content_text = child.text or ""
            elif tag == "properties":
                for prop in child:
                    ptag = _strip_ns(prop.tag).lower()
                    if ptag == "pageformat":
                        page_format["left_margin"] = _parse_float(prop.attrib.get("leftMargin"), page_format["left_margin"])
                        page_format["right_margin"] = _parse_float(prop.attrib.get("rightMargin"), page_format["right_margin"])
                        page_format["top_margin"] = _parse_float(prop.attrib.get("topMargin"), page_format["top_margin"])
                        page_format["bottom_margin"] = _parse_float(prop.attrib.get("bottomMargin"), page_format["bottom_margin"])
                        page_format["header_offset"] = _parse_float(prop.attrib.get("headerFOffset"), page_format["header_offset"])
                        page_format["footer_offset"] = _parse_float(prop.attrib.get("footerFOffset"), page_format["footer_offset"])
                        page_format["orientation"] = _parse_int(prop.attrib.get("paperOrientation"), 1)
                    elif ptag == "bgimage":
                        b64 = prop.attrib.get("bgImageData") or prop.attrib.get("data") or ""
                        raw_bg = _decode_base64_bytes(b64)
                        if raw_bg:
                            bg_image = {
                                "bytes": raw_bg,
                                "left": _parse_float(prop.attrib.get("bgImageLeftMargin"), 0.0),
                                # UYAP XML'de yaygın yazım hatası: bgImageRigtMargin
                                "right": _parse_float(
                                    prop.attrib.get("bgImageRightMargin") or prop.attrib.get("bgImageRigtMargin"),
                                    0.0,
                                ),
                                "top": _parse_float(prop.attrib.get("bgImageUpMargin") or prop.attrib.get("bgImageTopMargin"), 0.0),
                                "bottom": _parse_float(prop.attrib.get("bgImageBottomMargin"), 0.0),
                            }
            elif tag == "styles":
                for st in child:
                    if _strip_ns(st.tag).lower() == "style":
                        sname = st.attrib.get("name", "")
                        if sname in ("hvl-default", "default") or not default_style.get("_locked"):
                            fam = st.attrib.get("family")
                            if fam and fam.lower() != "dialog":
                                default_style["family"] = fam
                            sz = _parse_float(st.attrib.get("size"), 0.0)
                            if 6 <= sz <= 36:
                                default_style["size"] = sz
                            col = _parse_color_hex(st.attrib.get("foreground"))
                            if col:
                                default_style["color"] = col
                            if sname == "hvl-default":
                                default_style["_locked"] = True
            elif tag == "elements":
                elements_elem = child
                for sub in child:
                    stag = _strip_ns(sub.tag).lower()
                    if stag == "header" and header_elem is None:
                        header_elem = sub
                    elif stag == "footer" and footer_elem is None:
                        footer_elem = sub
            elif tag == "header" and header_elem is None:
                header_elem = child
            elif tag == "footer" and footer_elem is None:
                footer_elem = child

        return {
            "content_text": content_text,
            "header_elem": header_elem,
            "footer_elem": footer_elem,
            "elements_elem": elements_elem,
            "extra_files": extra_files,
            "page_format": page_format,
            "bg_image": bg_image,
            "default_style": default_style,
        }

    @classmethod
    def convert_to_pdf(cls, input_path: str, output_path: Optional[str] = None) -> str:
        src = Path(input_path)
        if not src.exists():
            raise FileNotFoundError(f"UDF dosyası bulunamadı: {input_path}")
        if not cls.is_supported(input_path):
            raise ValueError(f"Desteklenmeyen dosya formatı ({src.suffix}): {input_path}")

        if output_path is None:
            output_path = str(src.with_suffix(".pdf"))
        else:
            out_dir = os.path.dirname(output_path)
            if out_dir:
                os.makedirs(out_dir, exist_ok=True)

        parsed = cls.parse_udf(input_path)
        content_text = parsed["content_text"]
        extra_files = parsed["extra_files"]
        pf = parsed["page_format"]
        bg_image = parsed["bg_image"]
        default_style = parsed["default_style"]

        page_size = landscape(A4) if pf["orientation"] == 2 else A4
        page_w, page_h = page_size
        left_m = max(20.0, min(160.0, pf["left_margin"]))
        right_m = max(20.0, min(160.0, pf["right_margin"]))
        top_m = max(20.0, min(200.0, pf["top_margin"]))
        bottom_m = max(20.0, min(160.0, pf["bottom_margin"]))
        avail_w = max(200.0, page_w - left_m - right_m)

        bg_reader = None
        if bg_image and bg_image.get("bytes"):
            try:
                bg_reader = ImageReader(io.BytesIO(bg_image["bytes"]))
            except Exception as exc:
                _LOGGER.warning("Arka plan antet görseli okunamadı: %s", exc)

        def draw_page_background(canvas, doc_obj):
            if bg_reader is not None and bg_image is not None:
                canvas.saveState()
                bx = bg_image["left"]
                by = bg_image["bottom"]
                bw = max(10.0, page_w - bg_image["left"] - bg_image["right"])
                bh = max(10.0, page_h - bg_image["top"] - bg_image["bottom"])
                canvas.drawImage(
                    bg_reader,
                    bx,
                    by,
                    width=bw,
                    height=bh,
                    mask="auto",
                    preserveAspectRatio=False,
                )
                canvas.restoreState()

        story: List[Any] = []

        # <header> (varsa antet/üst bilgi)
        header_flows = cls._collect_section_flowables(
            parsed["header_elem"], content_text, default_style, avail_width=avail_w, extra_files=extra_files
        )
        if header_flows:
            story.extend(header_flows)
            story.append(Spacer(1, 6))

        # <elements> ana gövde (<header>/<footer/> tekrar çizilmesin)
        body_flows = cls._collect_section_flowables(
            parsed["elements_elem"],
            content_text,
            default_style,
            avail_width=avail_w,
            extra_files=extra_files,
            skip_header_footer=True,
        )
        if body_flows:
            story.extend(body_flows)
        elif content_text.strip():
            reg_f = _resolve_font_family(default_style.get("family"))[0]
            sz = default_style.get("size", 11.5)
            p_style = ParagraphStyle(
                "UDFFallback",
                fontName=reg_f,
                fontSize=sz,
                leading=sz * 1.35,
                textColor=colors.HexColor("#121316"),
                spaceAfter=3,
            )
            for line in content_text.replace("\r\n", "\n").split("\n"):
                if line.strip():
                    story.append(Paragraph(xml_escape(line), p_style))
                else:
                    story.append(Spacer(1, sz * 0.9))

        # <footer> (alt bilgi)
        footer_flows = cls._collect_section_flowables(
            parsed["footer_elem"], content_text, default_style, avail_width=avail_w, extra_files=extra_files
        )
        if footer_flows:
            story.append(Spacer(1, 8))
            story.extend(footer_flows)

        if not story:
            reg_f = _resolve_font_family(default_style.get("family"))[0]
            empty_style = ParagraphStyle("UDFEmpty", fontName=reg_f, fontSize=10, textColor=colors.HexColor("#575A65"))
            story.append(Paragraph("(Boş UDF belgesi)", empty_style))

        doc = SimpleDocTemplate(
            output_path,
            pagesize=page_size,
            leftMargin=left_m,
            rightMargin=right_m,
            topMargin=top_m,
            bottomMargin=bottom_m,
        )
        doc.build(story, onFirstPage=draw_page_background, onLaterPages=draw_page_background)

        # Güvenli UYAP 9.8 MB optimizasyonu
        try:
            from core.redactor import PDFRedactor
            PDFRedactor.optimize_for_uyap_if_needed(output_path)
        except Exception as exc:
            _LOGGER.warning("UDF->PDF UYAP optimizasyon hatası: %s", exc)

        return output_path
