"""
Paralegal - %100 Yerel Windows OCR Motoru (Windows.Media.Ocr)
Taranmış (metin katmanı olmayan) PDF belgelerine internet bağlantısı olmadan
Windows yerleşik WinRT OCR API'si ile aranabilir görünmez metin katmanı ekler.
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List

import pymupdf as fitz

from core.utils import get_logger

_LOGGER = get_logger("ocr_engine")


class LocalOCREngine:
    """Windows 10/11 yerleşik Windows.Media.Ocr motoru ile yerel PDF OCR."""

    @staticmethod
    def is_available() -> bool:
        """Windows OCR motorunun kullanılabilir olup olmadığını denetler."""
        return sys.platform == "win32"

    @classmethod
    def ocr_pdf_to_searchable(
        cls,
        input_pdf_path: str,
        output_pdf_path: str,
        dpi: int = 200,
    ) -> Dict[str, Any]:
        """
        Taranmış PDF'in sayfalarını 200 DPI görsel olarak Windows.Media.Ocr'a verir
        ve tespit edilen kelimeleri görünmez metin katmanı (render_mode=3) olarak PDF'e gömer.
        """
        if not os.path.exists(input_pdf_path):
            raise FileNotFoundError(f"PDF dosyası bulunamadı: {input_pdf_path}")

        if not cls.is_available():
            raise RuntimeError("Yerel Windows OCR yalnızca Windows 10/11 üzerinde desteklenmektedir.")

        temp_dir = tempfile.mkdtemp(prefix="paralegal_ocr_")
        try:
            doc = fitz.open(input_pdf_path)
            image_entries: List[Dict[str, Any]] = []

            for page_idx in range(len(doc)):
                page = doc[page_idx]
                # Zaten yoğun metin katmanı varsa atla
                if len(page.get_text().strip()) >= 40:
                    continue
                pix = page.get_pixmap(dpi=dpi, alpha=False)
                img_path = os.path.join(temp_dir, f"page_{page_idx}.png")
                pix.save(img_path)
                image_entries.append({
                    "page_index": page_idx,
                    "img_path": img_path,
                    "pix_w": pix.width,
                    "pix_h": pix.height,
                    "page_w": page.rect.width,
                    "page_h": page.rect.height,
                })
                del pix

            if not image_entries:
                doc.save(output_pdf_path, garbage=4, deflate=True)
                doc.close()
                return {"success": True, "output_path": output_pdf_path, "ocr_pages": 0, "words_added": 0}

            manifest_path = os.path.join(temp_dir, "manifest.json")
            out_json_path = os.path.join(temp_dir, "ocr_result.json")
            with open(manifest_path, "w", encoding="utf-8") as mf:
                json.dump([{"page_index": e["page_index"], "img_path": e["img_path"]} for e in image_entries], mf)

            ps_script = os.path.join(temp_dir, "run_ocr.ps1")
            with open(ps_script, "w", encoding="utf-8") as pf:
                pf.write(f"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null
[Windows.Globalization.Language, Windows.Foundation, ContentType=WindowsRuntime] | Out-Null

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {{ $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' }})[0]
function Await($WinRtTask, $ResultType) {{
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    $netTask.Result
}}

$ocrEngine = $null
try {{
    $trLang = [Windows.Globalization.Language]::new("tr-TR")
    if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($trLang)) {{
        $ocrEngine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($trLang)
    }}
}} catch {{}}
if ($null -eq $ocrEngine) {{
    $ocrEngine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
}}
if ($null -eq $ocrEngine) {{
    throw "Windows OCR dil paketi bulunamadi."
}}

$manifest = Get-Content -Raw -Encoding UTF8 "{manifest_path}" | ConvertFrom-Json
$results = @()
foreach ($item in $manifest) {{
    $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($item.img_path)) ([Windows.Storage.StorageFile])
    $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $ocrRes = Await ($ocrEngine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $words = @()
    foreach ($line in $ocrRes.Lines) {{
        foreach ($w in $line.Words) {{
            $r = $w.BoundingRect
            $words += @{{ text = $w.Text; x = $r.X; y = $r.Y; w = $r.Width; h = $r.Height }}
        }}
    }}
    $results += @{{ page_index = $item.page_index; words = $words }}
    $stream.Dispose()
}}
$results | ConvertTo-Json -Depth 5 | Set-Content -Encoding UTF8 "{out_json_path}"
""")

            startupinfo = subprocess.STARTUPINFO()
            startupinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            proc = subprocess.run(
                ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps_script],
                capture_output=True,
                text=True,
                timeout=120,
                startupinfo=startupinfo,
            )
            if proc.returncode != 0 or not os.path.exists(out_json_path):
                raise RuntimeError(f"Windows OCR çalıştırılamadı: {proc.stderr.strip()}")

            with open(out_json_path, "r", encoding="utf-8-sig") as rf:
                parsed = json.load(rf)
            if isinstance(parsed, dict):
                parsed = [parsed]

            entry_by_page = {e["page_index"]: e for e in image_entries}
            words_added = 0
            for p_res in parsed:
                p_idx = int(p_res["page_index"])
                meta = entry_by_page.get(p_idx)
                if not meta:
                    continue
                page = doc[p_idx]
                sx = meta["page_w"] / float(meta["pix_w"])
                sy = meta["page_h"] / float(meta["pix_h"])
                for w in p_res.get("words", []):
                    txt = (w.get("text") or "").strip()
                    if not txt:
                        continue
                    x_pt = float(w["x"]) * sx
                    y_pt = (float(w["y"]) + float(w["h"]) * 0.85) * sy
                    fontsize = max(6.0, min(28.0, float(w["h"]) * sy * 0.85))
                    page.insert_text(
                        (x_pt, y_pt),
                        txt,
                        fontsize=fontsize,
                        fontname="helv",
                        render_mode=3,  # Görünmez, taranabilir OCR metin katmanı
                    )
                    words_added += 1

            doc.save(output_pdf_path, garbage=4, deflate=True)
            doc.close()
            return {
                "success": True,
                "output_path": output_pdf_path,
                "ocr_pages": len(image_entries),
                "words_added": words_added,
            }
        except Exception as exc:
            _LOGGER.warning("Yerel OCR hatası: %s", exc)
            raise
        finally:
            import shutil
            shutil.rmtree(temp_dir, ignore_errors=True)
