import base64
import io
import zipfile
import pymupdf as fitz
import pytest
from PIL import Image

from core.udf_converter import UDFConverter


def _tiny_png_b64() -> str:
    img = Image.new("RGB", (60, 20), (24, 49, 43))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _write_udf_zip(path: str, xml_content: str) -> None:
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("content.xml", xml_content.encode("utf-8"))


class TestUDFConverter:
    def test_is_supported(self):
        assert UDFConverter.is_supported("dilekce.udf") is True
        assert UDFConverter.is_supported("DILEKCE.UDF") is True
        assert UDFConverter.is_supported("dilekce.docx") is False

    def test_convert_udf_with_letterhead_table_and_image(self, tmp_path):
        logo_b64 = _tiny_png_b64()
        content_text = (
            "AKSEN HUKUK BÜROSU\n"
            "T.C. İSTANBUL 5. ASLİYE HUKUK MAHKEMESİNE\n"
            "DAVACI: Ahmet Yılmaz\n"
            "AÇIKLAMALAR: İşbu dava dilekçesi Türkçe karakterler (çğıİöşü) içermektedir.\n"
            "Alt bilgi: İmza ve iletişim\n"
        )
        # Offsetleri hesapla
        o_header = 0
        l_header = len("AKSEN HUKUK BÜROSU")
        o_court = content_text.index("T.C.")
        l_court = len("T.C. İSTANBUL 5. ASLİYE HUKUK MAHKEMESİNE")
        o_party = content_text.index("DAVACI:")
        l_party = len("DAVACI: Ahmet Yılmaz")
        o_body = content_text.index("AÇIKLAMALAR:")
        l_body = len("AÇIKLAMALAR: İşbu dava dilekçesi Türkçe karakterler (çğıİöşü) içermektedir.")
        o_footer = content_text.index("Alt bilgi:")
        l_footer = len("Alt bilgi: İmza ve iletişim")

        xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<template format_id="1.8">
  <content><![CDATA[{content_text}]]></content>
  <elements>
    <header>
      <paragraph Alignment="1">
        <image imageData="{logo_b64}" width="60" height="20" />
      </paragraph>
      <paragraph Alignment="1">
        <content startOffset="{o_header}" length="{l_header}" bold="true" size="12" foreground="-15191765" />
      </paragraph>
    </header>
    <paragraph Alignment="1">
      <content startOffset="{o_court}" length="{l_court}" bold="true" size="11" />
    </paragraph>
    <table border="borderCell=single">
      <row>
        <cell>
          <paragraph Alignment="0">
            <content startOffset="{o_party}" length="{l_party}" bold="true" />
          </paragraph>
        </cell>
        <cell>
          <paragraph Alignment="2">
            <content startOffset="{o_party}" length="7" />
          </paragraph>
        </cell>
      </row>
    </table>
    <paragraph Alignment="3">
      <content startOffset="{o_body}" length="{l_body}" />
    </paragraph>
    <footer>
      <paragraph Alignment="1">
        <content startOffset="{o_footer}" length="{l_footer}" italic="true" size="9" />
      </paragraph>
    </footer>
  </elements>
</template>"""

        udf_path = str(tmp_path / "antetli_dilekce.udf")
        pdf_path = str(tmp_path / "antetli_dilekce.pdf")
        _write_udf_zip(udf_path, xml)

        out = UDFConverter.convert_to_pdf(udf_path, pdf_path)
        assert out == pdf_path

        with fitz.open(out) as doc:
            assert len(doc) >= 1
            text = "".join(page.get_text() for page in doc)
            images = doc[0].get_images()
            assert "AKSEN HUKUK" in text
            assert "Ahmet Yılmaz" in text
            assert "çğıİöşü" in text
            assert "Alt bilgi" in text
            assert len(images) >= 1

    def test_convert_minimal_content_only_udf(self, tmp_path):
        xml = '<?xml version="1.0" encoding="UTF-8"?><template><content><![CDATA[Basit metin satırı 1\nİkinci satır]]></content></template>'
        udf_path = str(tmp_path / "basit.udf")
        _write_udf_zip(udf_path, xml)

        out = UDFConverter.convert_to_pdf(udf_path)
        with fitz.open(out) as doc:
            text = doc[0].get_text()
            assert "Basit metin" in text
            assert "İkinci satır" in text

    def test_invalid_non_zip_raises_value_error(self, tmp_path):
        bad = tmp_path / "bozuk.udf"
        bad.write_text("not a zip", encoding="utf-8")
        with pytest.raises(ValueError):
            UDFConverter.convert_to_pdf(str(bad))

    def test_zip_without_content_xml_raises(self, tmp_path):
        bad = str(tmp_path / "eksik.udf")
        with zipfile.ZipFile(bad, "w") as zf:
            zf.writestr("other.txt", b"hello")
        with pytest.raises(ValueError):
            UDFConverter.convert_to_pdf(bad)

    def test_route_registered(self):
        from core.routes import RouteHandler
        handlers = RouteHandler(None)
        routes = handlers.get_post_routes()
        assert "/api/convert-udf" in routes
