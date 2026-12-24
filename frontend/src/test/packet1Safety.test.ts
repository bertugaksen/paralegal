import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcRoot = path.resolve(__dirname, '..');

function read(relPath: string): string {
  return fs.readFileSync(path.join(srcRoot, relPath), 'utf8');
}

test('RedactorWorkspace displays verification_passed leaks, preserves manual boxes, and reports scan errors', () => {
  const code = read('components/RedactorWorkspace/index.tsx');
  assert.match(code, /result\.verification_passed === false/);
  assert.match(code, /leaked_words/);
  assert.match(code, /leaked_locations/);
  assert.match(code, /r\.category === 'MANUEL' \|\| r\.id\.startsWith\('manual_'\)/);
  assert.match(code, /setScanDiagnosticsBanner/);
  assert.match(code, /res\.scanned_page_indices/);
  assert.match(code, /res\.unlocated_entities/);
  assert.match(code, /res\.ner_available === false/);
});

test('SealingModal removes overclaiming T.C., DoD, and official certificate wording', () => {
  const code = read('components/RedactorWorkspace/components/SealingModal.tsx');
  assert.doesNotMatch(code, /Adli KVKK İmha Beratı/);
  assert.doesNotMatch(code, /delil olarak sunulabilir/i);
  assert.doesNotMatch(code, /DoD/i);
  assert.doesNotMatch(code, /RESMİ ADLİ MÜHRÜ/);
  assert.match(code, /İşlem Özeti/);
  assert.match(code, /SHA-256/);
});
