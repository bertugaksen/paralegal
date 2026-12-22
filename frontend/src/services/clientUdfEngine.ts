/**
 * Paralegal Web Client-Side UDF (.udf) -> PDF Engine
 * %100 tarayıcıda (0 sunucu çağrısı): fflate ile ZIP/content.xml okuma + pdf-lib A4 PDF üretimi.
 *
 * Gerçek UYAP .udf (format_id="1.8") desteği:
 * - <properties><bgImage bgImageData="...">: Tam sayfa antet/logo arka planı (her sayfaya çizilir)
 * - <pageFormat>: Gerçek sol/sağ/üst/alt kenar boşlukları
 * - <paragraph> / <content>: Alignment, LeftIndent, FirstLineIndent, LineSpacing, Bulleted,
 *   bold, italic, size ve font ailesi (Times New Roman / Arial)
 * - <header> / <footer> içi base64 imageData görselleri
 */

import { unzipSync } from 'fflate';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import type { PdfOperationResult } from './clientPdfEngine';

const TR_WINANSI_MAP: Record<string, string> = {
  'ğ': 'g',
  'Ğ': 'G',
  'ş': 's',
  'Ş': 'S',
  'ı': 'i',
  'İ': 'I',
};

function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[ğĞşŞıİ]/g, (ch) => TR_WINANSI_MAP[ch] || ch)
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

function getAttr(attrStr: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i');
  const m = attrStr.match(re);
  return m ? decodeXmlEntities(m[1]) : null;
}

function parseNum(val: string | null, fallback: number): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : fallback;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(',') && b64.trim().startsWith('data:')
    ? b64.split(',', 2)[1].trim()
    : b64.trim();
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(clean, 'base64'));
}

export interface ParsedParagraphRun {
  text: string;
  bold: boolean;
  italic: boolean;
  size: number;
}

export interface ParsedParagraph {
  runs: ParsedParagraphRun[];
  alignment: 0 | 1 | 2 | 3;
  leftIndent: number;
  rightIndent: number;
  firstLineIndent: number;
  lineSpacing: number;
  bulleted: boolean;
  size: number;
  family: string;
}

export interface ParsedUdfData {
  contentText: string;
  headerImages: string[];
  bodyImages: string[];
  bgImage?: {
    data: string;
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
  pageFormat: {
    leftMargin: number;
    rightMargin: number;
    topMargin: number;
    bottomMargin: number;
  };
  paragraphs: ParsedParagraph[];
}

export function extractUdfFromZipBytes(zipBytes: Uint8Array): ParsedUdfData {
  const entries = unzipSync(zipBytes);
  const contentKey = Object.keys(entries).find((k) => k.toLowerCase().endsWith('content.xml'));
  if (!contentKey) {
    throw new Error('Geçersiz UDF dosyası: Arşiv içinde content.xml bulunamadı.');
  }

  const decoder = new TextDecoder('utf-8');
  const xmlText = decoder.decode(entries[contentKey]);

  // <content><![CDATA[...]]></content>
  let contentText = '';
  const cdataMatch = xmlText.match(/<content[^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/content>/i);
  if (cdataMatch) {
    contentText = cdataMatch[1];
  } else {
    const plainMatch = xmlText.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
    if (plainMatch) {
      contentText = decodeXmlEntities(plainMatch[1]);
    }
  }

  // <pageFormat ... />
  const pageFormat = {
    leftMargin: 70.87,
    rightMargin: 70.87,
    topMargin: 70.87,
    bottomMargin: 70.87,
  };
  const pfMatch = xmlText.match(/<pageFormat\s+([^>]*?)\/?>/i);
  if (pfMatch) {
    pageFormat.leftMargin = Math.max(20, Math.min(160, parseNum(getAttr(pfMatch[1], 'leftMargin'), 70.87)));
    pageFormat.rightMargin = Math.max(20, Math.min(160, parseNum(getAttr(pfMatch[1], 'rightMargin'), 70.87)));
    pageFormat.topMargin = Math.max(20, Math.min(200, parseNum(getAttr(pfMatch[1], 'topMargin'), 70.87)));
    pageFormat.bottomMargin = Math.max(20, Math.min(160, parseNum(getAttr(pfMatch[1], 'bottomMargin'), 70.87)));
  }

  // <bgImage bgImageData="..." ... />
  let bgImage: ParsedUdfData['bgImage'] = undefined;
  const bgMatch = xmlText.match(/<bgImage\s+([^>]*?)\/?>/i);
  if (bgMatch) {
    const data = getAttr(bgMatch[1], 'bgImageData') || getAttr(bgMatch[1], 'data');
    if (data) {
      bgImage = {
        data,
        left: parseNum(getAttr(bgMatch[1], 'bgImageLeftMargin'), 0),
        right: parseNum(getAttr(bgMatch[1], 'bgImageRightMargin') || getAttr(bgMatch[1], 'bgImageRigtMargin'), 0),
        top: parseNum(getAttr(bgMatch[1], 'bgImageUpMargin') || getAttr(bgMatch[1], 'bgImageTopMargin'), 0),
        bottom: parseNum(getAttr(bgMatch[1], 'bgImageBottomMargin'), 0),
      };
    }
  }

  // <header> ve gövde içi imageData
  const headerImages: string[] = [];
  const bodyImages: string[] = [];
  const headerBlock = xmlText.match(/<header[^>]*>([\s\S]*?)<\/header>/i);
  if (headerBlock) {
    const imgRe = /imageData\s*=\s*"([^"]+)"/gi;
    let m: RegExpExecArray | null;
    while ((m = imgRe.exec(headerBlock[1])) !== null) {
      if (m[1]) headerImages.push(m[1]);
    }
  }

  const bodySource = headerBlock ? xmlText.replace(headerBlock[0], '') : xmlText;
  const imgRe = /imageData\s*=\s*"([^"]+)"/gi;
  let im: RegExpExecArray | null;
  while ((im = imgRe.exec(bodySource)) !== null) {
    if (im[1]) bodyImages.push(im[1]);
  }

  // <elements> içindeki <paragraph> blokları
  const paragraphs: ParsedParagraph[] = [];
  const elementsMatch = xmlText.match(/<elements[^>]*>([\s\S]*?)<\/elements>/i);
  if (elementsMatch) {
    const pRe = /<paragraph\s*([^>]*)>([\s\S]*?)<\/paragraph>/gi;
    let pm: RegExpExecArray | null;
    while ((pm = pRe.exec(elementsMatch[1])) !== null) {
      const pAttrs = pm[1] || '';
      const pInner = pm[2] || '';
      const alignRaw = parseInt(getAttr(pAttrs, 'Alignment') || '0', 10);
      const alignment = (alignRaw >= 0 && alignRaw <= 3 ? alignRaw : 0) as 0 | 1 | 2 | 3;
      const pSize = Math.max(7, Math.min(32, parseNum(getAttr(pAttrs, 'size'), 11.5)));
      const pFamily = getAttr(pAttrs, 'family') || 'Times New Roman';
      const leftIndent = Math.max(0, parseNum(getAttr(pAttrs, 'LeftIndent'), 0));
      const rightIndent = Math.max(0, parseNum(getAttr(pAttrs, 'RightIndent'), 0));
      const firstLineIndent = parseNum(getAttr(pAttrs, 'FirstLineIndent'), 0);
      const lineSpacing = Math.max(0, Math.min(1.5, parseNum(getAttr(pAttrs, 'LineSpacing'), 0.15)));
      const bulleted = (getAttr(pAttrs, 'Bulleted') || '').toLowerCase() === 'true';

      const runs: ParsedParagraphRun[] = [];
      const cRe = /<(content|space)\s*([^>]*?)\/?>/gi;
      let cm: RegExpExecArray | null;
      while ((cm = cRe.exec(pInner)) !== null) {
        const cAttrs = cm[2] || '';
        const off = parseInt(getAttr(cAttrs, 'startOffset') || '-1', 10);
        const len = parseInt(getAttr(cAttrs, 'length') || '0', 10);
        if (off >= 0 && len > 0 && contentText) {
          const text = contentText.slice(off, off + len);
          if (text) {
            runs.push({
              text,
              bold: (getAttr(cAttrs, 'bold') || getAttr(pAttrs, 'bold') || '').toLowerCase() === 'true',
              italic: (getAttr(cAttrs, 'italic') || getAttr(pAttrs, 'italic') || '').toLowerCase() === 'true',
              size: Math.max(7, Math.min(32, parseNum(getAttr(cAttrs, 'size'), pSize))),
            });
          }
        }
      }

      paragraphs.push({
        runs,
        alignment,
        leftIndent,
        rightIndent,
        firstLineIndent,
        lineSpacing,
        bulleted,
        size: pSize,
        family: pFamily,
      });
    }
  }

  return {
    contentText,
    headerImages,
    bodyImages,
    bgImage,
    pageFormat,
    paragraphs,
  };
}

function wrapPlainText(text: string, font: any, fontSize: number, maxWidth: number): string[] {
  const safe = toWinAnsiSafe(text);
  const words = safe.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export async function convertUdfBytesToPdf(
  zipBytes: Uint8Array,
  outputFilename: string
): Promise<PdfOperationResult> {
  const parsed = extractUdfFromZipBytes(zipBytes);
  const pdfDoc = await PDFDocument.create();

  const timesReg = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const timesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const timesItal = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const timesBI = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic);

  const helvReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helvBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helvItal = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const helvBI = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);

  const pickFont = (family: string, bold: boolean, italic: boolean) => {
    const useSans = /arial|helvetica|sans|dialog/i.test(family);
    if (useSans) {
      if (bold && italic) return helvBI;
      if (bold) return helvBold;
      if (italic) return helvItal;
      return helvReg;
    }
    if (bold && italic) return timesBI;
    if (bold) return timesBold;
    if (italic) return timesItal;
    return timesReg;
  };

  // Arka plan antet görseli (<bgImage>) varsa bir kez göm, her sayfaya çiz
  let embeddedBg: any = null;
  if (parsed.bgImage?.data) {
    try {
      const bgBytes = base64ToBytes(parsed.bgImage.data);
      try {
        embeddedBg = await pdfDoc.embedPng(bgBytes);
      } catch {
        embeddedBg = await pdfDoc.embedJpg(bgBytes);
      }
    } catch {
      embeddedBg = null;
    }
  }

  const [pageW, pageH] = PageSizes.A4;
  const pf = parsed.pageFormat;

  const paintBg = (p: any) => {
    if (!embeddedBg || !parsed.bgImage) return;
    const bg = parsed.bgImage;
    p.drawImage(embeddedBg, {
      x: bg.left,
      y: bg.bottom,
      width: Math.max(10, pageW - bg.left - bg.right),
      height: Math.max(10, pageH - bg.top - bg.bottom),
    });
  };

  let page = pdfDoc.addPage(PageSizes.A4);
  paintBg(page);
  let y = pageH - pf.topMargin;

  const ensureSpace = (needed: number) => {
    if (y - needed < pf.bottomMargin) {
      page = pdfDoc.addPage(PageSizes.A4);
      paintBg(page);
      y = pageH - pf.topMargin;
    }
  };

  // Varsa <header> içi görselleri ilk sayfanın üstüne çiz
  for (const b64 of parsed.headerImages) {
    try {
      const bytes = base64ToBytes(b64);
      let img;
      try {
        img = await pdfDoc.embedPng(bytes);
      } catch {
        img = await pdfDoc.embedJpg(bytes);
      }
      const availW = pageW - pf.leftMargin - pf.rightMargin;
      const scale = Math.min(1, availW / img.width, 110 / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ensureSpace(drawH + 8);
      page.drawImage(img, { x: pf.leftMargin, y: y - drawH, width: drawW, height: drawH });
      y -= drawH + 8;
    } catch {
      // Bozuk görsel atlanır
    }
  }

  if (parsed.paragraphs.length > 0) {
    for (const para of parsed.paragraphs) {
      const rawJoined = (para.bulleted ? '- ' : '') + para.runs.map((r) => r.text).join('');
      const cleaned = rawJoined.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n+$/, '');
      const lineHeight = Math.max(para.size * (1.15 + para.lineSpacing), para.size + 2);

      if (!cleaned.trim()) {
        y -= lineHeight * 0.75;
        ensureSpace(lineHeight);
        continue;
      }

      const baseBold = para.runs.length > 0 && para.runs.every((r) => r.bold);
      const baseItal = para.runs.length > 0 && para.runs.every((r) => r.italic);
      const font = pickFont(para.family, baseBold, baseItal);
      const usableWidth = Math.max(
        100,
        pageW - pf.leftMargin - pf.rightMargin - para.leftIndent - para.rightIndent
      );

      const lines = wrapPlainText(cleaned, font, para.size, usableWidth);
      for (let li = 0; li < lines.length; li++) {
        ensureSpace(lineHeight);
        const line = lines[li];
        const textW = font.widthOfTextAtSize(line, para.size);
        let x = pf.leftMargin + para.leftIndent + (li === 0 ? para.firstLineIndent : 0);
        if (para.alignment === 1) {
          x = pf.leftMargin + para.leftIndent + (usableWidth - textW) / 2;
        } else if (para.alignment === 2) {
          x = pf.leftMargin + para.leftIndent + (usableWidth - textW);
        }
        page.drawText(line, {
          x: Math.max(12, x),
          y: y - para.size,
          size: para.size,
          font,
          color: rgb(0.07, 0.08, 0.09),
        });
        y -= lineHeight;
      }
      y -= 2;
    }
  } else {
    const availW = pageW - pf.leftMargin - pf.rightMargin;
    const rawLines = parsed.contentText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    for (const para of rawLines) {
      if (!para.trim()) {
        y -= 10;
        ensureSpace(14);
        continue;
      }
      const wrapped = wrapPlainText(para, timesReg, 11.5, availW);
      for (const line of wrapped) {
        ensureSpace(15);
        page.drawText(line, {
          x: pf.leftMargin,
          y: y - 11.5,
          size: 11.5,
          font: timesReg,
          color: rgb(0.07, 0.08, 0.09),
        });
        y -= 15;
      }
    }
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
  const finalName = outputFilename.toLowerCase().endsWith('.pdf')
    ? outputFilename
    : `${outputFilename.replace(/\.udf$/i, '')}.pdf`;

  return {
    blob,
    totalPages: pdfDoc.getPageCount(),
    sizeBytes: pdfBytes.byteLength,
    filename: finalName,
  };
}

export async function convertUdfFileClientSide(file: File): Promise<PdfOperationResult> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const outName = `${file.name.replace(/\.udf$/i, '')}.pdf`;
  return convertUdfBytesToPdf(buf, outName);
}

export function isUdfFile(fileOrName: File | string): boolean {
  const name = typeof fileOrName === 'string' ? fileOrName : fileOrName.name;
  return name.toLowerCase().endsWith('.udf');
}
