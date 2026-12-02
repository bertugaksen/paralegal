"""
Paralegal - Merkezi Yardımcı Modüller, Loglama ve Türkçe Font Desteği
%100 Yerel, Sıfır İnternet, Sıfır Telemetri.
"""

import logging
import os
import shutil
import tempfile
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Optional, Tuple

_LOGGER_INITIALIZED = False
_TR_FONT_CACHE: Optional[Tuple[str, str]] = None


def get_log_dir() -> Path:
    """Yerel dönen log dosyaları için yazılabilir dizini döndürür."""
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        log_dir = Path(local_app_data) / "Paralegal" / "logs"
    else:
        log_dir = Path(tempfile.gettempdir()) / "Paralegal" / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    return log_dir


def get_logger(name: str = "paralegal") -> logging.Logger:
    """Dönen yerel dosya loglayıcısını (2 MB x 3 yedek) döndürür."""
    global _LOGGER_INITIALIZED
    root_logger = logging.getLogger("paralegal")
    if not _LOGGER_INITIALIZED:
        root_logger.setLevel(logging.INFO)
        try:
            log_file = get_log_dir() / "paralegal.log"
            handler = RotatingFileHandler(
                str(log_file),
                maxBytes=2 * 1024 * 1024,
                backupCount=3,
                encoding="utf-8",
            )
            formatter = logging.Formatter(
                "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
                datefmt="%Y-%m-%d %H:%M:%S",
            )
            handler.setFormatter(formatter)
            root_logger.addHandler(handler)
        except Exception:
            # Salt-okunur ortamlarda NullHandler ile sessiz kal
            root_logger.addHandler(logging.NullHandler())
        _LOGGER_INITIALIZED = True

    return logging.getLogger(name if name.startswith("paralegal") else f"paralegal.{name}")


def format_size(size_bytes: int) -> str:
    """Bayt cinsinden dosya boyutunu okunabilir formata dönüştürür."""
    if not size_bytes or size_bytes <= 0:
        return "0 B"
    units = ["B", "KB", "MB", "GB"]
    size = float(size_bytes)
    unit_idx = 0
    while size >= 1024.0 and unit_idx < len(units) - 1:
        size /= 1024.0
        unit_idx += 1
    return f"{size:.1f} {units[unit_idx]}" if unit_idx > 0 else f"{int(size)} B"


def find_libreoffice() -> Optional[str]:
    """Sistemde kurulu LibreOffice (soffice) çalıştırılabilir dosyasını bulur."""
    soffice_in_path = shutil.which("soffice") or shutil.which("libreoffice")
    if soffice_in_path:
        return soffice_in_path

    windows_paths = [
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
        r"C:\Program Files\LibreOffice\program\soffice.com",
        os.path.expandvars(r"%LOCALAPPDATA%\Programs\LibreOffice\program\soffice.exe"),
    ]
    for path in windows_paths:
        if os.path.exists(path):
            return path
    return None


def register_turkish_reportlab_font() -> Tuple[str, str]:
    """
    ReportLab için Türkçe Unicode karakterleri (ğ, ş, ı, İ, ö, ç, ü) tam destekleyen
    TrueType font çiftini (normal, kalın) kaydeder ve adlarını döndürür.
    """
    global _TR_FONT_CACHE
    if _TR_FONT_CACHE is not None:
        return _TR_FONT_CACHE

    try:
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont

        win_fonts = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
        candidates = [
            (win_fonts / "arial.ttf", win_fonts / "arialbd.ttf"),
            (win_fonts / "segoeui.ttf", win_fonts / "segoeuib.ttf"),
            (win_fonts / "tahoma.ttf", win_fonts / "tahomabd.ttf"),
            (win_fonts / "calibri.ttf", win_fonts / "calibrib.ttf"),
            (Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
             Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")),
        ]

        for reg_path, bold_path in candidates:
            if reg_path.exists():
                reg_name = "ParalegalTR"
                bold_name = "ParalegalTR-Bold" if bold_path.exists() else reg_name
                if reg_name not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont(reg_name, str(reg_path)))
                if bold_name != reg_name and bold_name not in pdfmetrics.getRegisteredFontNames():
                    pdfmetrics.registerFont(TTFont(bold_name, str(bold_path)))
                _TR_FONT_CACHE = (reg_name, bold_name)
                return _TR_FONT_CACHE
    except Exception as exc:
        get_logger("utils").warning("ReportLab Türkçe font kaydı yapılamadı: %s", exc)

    _TR_FONT_CACHE = ("Helvetica", "Helvetica-Bold")
    return _TR_FONT_CACHE
