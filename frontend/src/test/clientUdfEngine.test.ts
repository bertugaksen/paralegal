import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import {
  extractUdfFromZipBytes,
  convertUdfBytesToPdf,
  isUdfFile,
} from '../services/clientUdfEngine';

test('isUdfFile detects .udf extension case-insensitively', () => {
  assert.equal(isUdfFile('dilekce.udf'), true);
  assert.equal(isUdfFile('DILEKCE.UDF'), true);
  assert.equal(isUdfFile('dilekce.docx'), false);
});

test('extractUdfFromZipBytes extracts CDATA text and header imageData', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<template>
  <content><![CDATA[T.C. İstanbul Asliye Hukuk Mahkemesi
Davacı: Mehmet Yılmaz]]></content>
  <elements>
    <header>
      <paragraph><image imageData="iVBORw0KGgo=" /></paragraph>
    </header>
  </elements>
</template>`;
  const zip = zipSync({ 'content.xml': strToU8(xml) });
  const parsed = extractUdfFromZipBytes(zip);
  assert.match(parsed.contentText, /Mehmet Yılmaz/);
  assert.equal(parsed.headerImages.length, 1);
});

test('convertUdfBytesToPdf produces valid downloadable PDF bytes', async () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<template>
  <content><![CDATA[AKSEN HUKUK BUROSU
Bu bir test UDF belgesidir.]]></content>
</template>`;
  const zip = zipSync({ 'content.xml': strToU8(xml) });
  const result = await convertUdfBytesToPdf(zip, 'test_dilekce.udf');
  assert.equal(result.filename, 'test_dilekce.pdf');
  assert.ok(result.totalPages >= 1);
  assert.ok(result.sizeBytes > 200);
});

test('extractUdfFromZipBytes throws when content.xml is missing', () => {
  const zip = zipSync({ 'notes.txt': strToU8('empty') });
  assert.throws(() => extractUdfFromZipBytes(zip), /content\.xml/);
});
