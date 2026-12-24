"""
Paralegal - Adli E-Posta HTML Oluşturma ve Güvenlik Temizleme Modülü
%100 Yerel, Sıfır İnternet, Sıfır Telemetri.
"""

import html
import re
from typing import Any, Dict, List


def sanitize_email_html(raw_html: str) -> str:
    """
    E-posta HTML gövdesindeki harici ağ/dosya kaynaklarını (http://, https://, file://,
    <script>, harici <link>) temizleyerek %100 çevrimdışı güvenliği garanti eder.
    """
    if not raw_html:
        return ""
    cleaned = re.sub(r"<script\b[^>]*>.*?</script>", "", raw_html, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r"<link\b[^>]*>", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(
        r"""(\b(?:src|href|background|poster)\s*=\s*["'])\s*(?:https?:|file:|//)[^"']*(["'])""",
        r"\1#\2",
        cleaned,
        flags=re.IGNORECASE,
    )
    # Tırnaksız uzak bağlantıları da (src=https://..., href=http://...) engelle
    cleaned = re.sub(
        r"""(\b(?:src|href|background|poster)\s*=\s*)(?!["'])(?:https?:|file:|//)[^\s>"']+""",
        r'\1"#"',
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(
        r"""url\(\s*["']?\s*(?:https?:|file:|//)[^)]*\)""",
        "none",
        cleaned,
        flags=re.IGNORECASE,
    )
    return cleaned


def build_single_email_section(msg_data: Dict[str, Any], email_index: int = 0) -> str:
    """Tek bir ileti için üstbilgi zarfı ve gövde HTML içeriğini üretir."""
    subject = html.escape(msg_data.get("subject") or "Konusuz İleti")
    sender = html.escape(msg_data.get("sender") or "Bilinmeyen Gönderici")
    to_recipients = html.escape(msg_data.get("to") or "Bilinmeyen Alıcı")
    cc_recipients = html.escape(msg_data.get("cc") or "")
    bcc_recipients = html.escape(msg_data.get("bcc") or "")
    date_str = html.escape(msg_data.get("date") or "Belirtilmemiş")
    attachments = msg_data.get("attachments") or []

    attach_html = ""
    if attachments:
        attach_items = [
            f"<span style='display:inline-block; margin-right:8px; margin-bottom:4px; padding:2px 6px; background:#E2E8F0; border-radius:3px; font-size:9pt; color:#0F172A; border:1px solid #CBD5E1;'>"
            f"<b>{html.escape(att['name'])}</b> ({html.escape(att['size_formatted'])})</span>"
            for att in attachments
        ]
        attach_html = f"""
            <tr>
              <td style="font-weight: bold; width: 95px; padding: 4px 0; color: #475569; vertical-align: top;">Ekler:</td>
              <td style="padding: 4px 0; color: #0F172A;">{' '.join(attach_items)}</td>
            </tr>
            """

    cc_html = ""
    if cc_recipients:
        cc_html = f"""
            <tr>
              <td style="font-weight: bold; width: 95px; padding: 4px 0; color: #475569;">Bilgi (CC):</td>
              <td style="padding: 4px 0; color: #1E293B;">{cc_recipients}</td>
            </tr>
            """

    bcc_html = ""
    if bcc_recipients:
        bcc_html = f"""
            <tr>
              <td style="font-weight: bold; width: 95px; padding: 4px 0; color: #475569;">Gizli (BCC):</td>
              <td style="padding: 4px 0; color: #1E293B;">{bcc_recipients}</td>
            </tr>
            """

    header_box = f"""
        <div style="border: 2px solid #1E3A8A; background-color: #F8FAFC; padding: 14px 18px; margin-bottom: 20px; font-family: 'Segoe UI', Tahoma, Arial, sans-serif;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid #CBD5E1; padding-bottom: 8px; margin-bottom: 12px;">
            <div style="font-size: 13.5pt; font-weight: bold; color: #1E3A8A;">
              {subject}
            </div>
            <div style="font-size: 8.5pt; font-weight: bold; color: #64748B; text-transform: uppercase; letter-spacing: 0.5px;">
              E-POSTA İLETİ DELİLİ
            </div>
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 9.5pt; line-height: 1.4;">
            <tr>
              <td style="font-weight: bold; width: 95px; padding: 4px 0; color: #475569;">Kimden:</td>
              <td style="padding: 4px 0; color: #0F172A; font-weight: 600;">{sender}</td>
            </tr>
            <tr>
              <td style="font-weight: bold; width: 95px; padding: 4px 0; color: #475569;">Kime:</td>
              <td style="padding: 4px 0; color: #1E293B;">{to_recipients}</td>
            </tr>
            {cc_html}
            {bcc_html}
            <tr>
              <td style="font-weight: bold; width: 95px; padding: 4px 0; color: #475569;">Tarih:</td>
              <td style="padding: 4px 0; color: #1E293B;">{date_str}</td>
            </tr>
            {attach_html}
          </table>
        </div>
        """

    body_html = msg_data.get("body_html") or ""
    body_text = msg_data.get("body_text") or ""

    if body_html:
        m = re.search(r"<body[^>]*>(.*?)</body>", body_html, re.IGNORECASE | re.DOTALL)
        clean_body = sanitize_email_html(m.group(1) if m else body_html)
        content_section = f'<div class="email-body">{clean_body}</div>'
    elif body_text:
        escaped_text = html.escape(body_text)
        content_section = f'<div class="email-text" style="white-space: pre-wrap; word-wrap: break-word; line-height: 1.6; font-family: \'Segoe UI\', Tahoma, Arial, sans-serif; font-size: 10pt; color: #1E293B;">{escaped_text}</div>'
    else:
        content_section = '<p style="font-style: italic; color: #64748B;">(İleti içeriği boş veya metin içermiyor)</p>'

    return f'<div class="email-item">\n{header_box}\n{content_section}\n</div>'


def build_emails_html(messages_data: List[Dict[str, Any]]) -> str:
    """
    Bir veya daha fazla iletiden adli delil standartlarına uygun tam bir HTML belgesi üretir.
    Birden çok ileti varsa her biri arasında sayfa sonu (page-break-before) oluşturur.
    """
    sections = []
    for idx, m_data in enumerate(messages_data):
        sec = build_single_email_section(m_data, email_index=idx)
        if idx > 0:
            sections.append(
                f'<div style="page-break-before: always; height: 1px; margin-top: 24px;"></div>\n{sec}'
            )
        else:
            sections.append(sec)

    joined_content = "\n".join(sections)

    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body {{
    font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
    font-size: 10pt;
    color: #0F172A;
    margin: 0;
    padding: 0;
  }}
  table {{ max-width: 100%; border-collapse: collapse; }}
  img {{ max-width: 100%; height: auto; }}
  pre {{ white-space: pre-wrap; word-wrap: break-word; }}
</style>
</head>
<body>
{joined_content}
</body>
</html>"""
