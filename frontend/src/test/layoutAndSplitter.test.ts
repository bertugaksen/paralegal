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

test('App.tsx allows hub scrolling and bounds merger in flex-col h-full shell', () => {
  const content = read('App.tsx');
  assert.match(content, /mode === 'merger'[\s\S]*?'overflow-hidden flex flex-col'/);
  assert.match(content, /key="hub"[\s\S]*?min-h-full/);
  assert.match(content, /key="merger"[\s\S]*?h-full flex flex-col overflow-hidden/);
  assert.match(content, /mode === 'splitter'/);
});

test('LandingHub.tsx supports responsive 4-card grid without clipping', () => {
  const content = read('components/LandingHub.tsx');
  assert.match(content, /min-h-full flex flex-col justify-between/);
  assert.match(content, /md:grid-cols-2 lg:grid-cols-4/);
  assert.match(content, /PDF Ayırıcı/);
  assert.match(content, /onSelectMode\('splitter'\)/);
});

test('MergerWorkspace uses non-overlapping shrink-0 bottom dock and Reorder.Group', () => {
  const content = read('components/MergerWorkspace/index.tsx');
  assert.doesNotMatch(content, /fixed bottom-0/);
  assert.match(content, /flex-1 min-h-0 overflow-y-auto/);
  assert.match(content, /shrink-0 z-40/);
  assert.match(content, /<Reorder\.Group/);
  assert.match(content, /<ReorderablePdfCard/);
  assert.doesNotMatch(content, /\bdraggable\b/);
});

test('ReorderablePdfCard isolates drag to handle and bounds expanded page list', () => {
  const content = read('components/MergerWorkspace/components/ReorderablePdfCard.tsx');
  assert.match(content, /useDragControls/);
  assert.match(content, /dragListener=\{false\}/);
  assert.match(content, /max-h-64 overflow-y-auto/);
  assert.match(content, /touch-none/);
});

test('SplitBoundaryPreview converts 1-indexed page numbers to 0-indexed API calls', () => {
  const preview = read('components/MergerWorkspace/components/SplitBoundaryPreview.tsx');
  assert.match(preview, /Math\.max\(0, pageNumber - 1\)/);
  assert.match(preview, /export const SplitBoundaryPreview/);
  assert.match(preview, /export const PageZoomModal/);

  const modal = read('components/MergerWorkspace/components/SplitPreviewModal.tsx');
  assert.match(modal, /<SplitBoundaryPreview/);
  assert.match(modal, /<PageZoomModal/);
  assert.match(modal, /shiftBoundary/);

  const splitter = read('components/SplitterWorkspace/index.tsx');
  assert.match(splitter, /<SplitBoundaryPreview/);
  assert.match(splitter, /<PageZoomModal/);
});
