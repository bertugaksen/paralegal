import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcRoot = path.resolve(__dirname, '..');
const frontendRoot = path.resolve(srcRoot, '..');

function read(relPath: string): string {
  return fs.readFileSync(path.join(srcRoot, relPath), 'utf8');
}

test('index.html has no inline scripts (strict CSP compatibility)', () => {
  const html = fs.readFileSync(path.join(frontendRoot, 'index.html'), 'utf8');
  const scriptTags = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const tag of scriptTags) {
    assert.match(tag, /\bsrc\s*=/i, 'All script tags must use external src for CSP compliance');
  }
});

test('ThemeContext respects system prefers-color-scheme and drives directional sweep', () => {
  const ctx = read('context/ThemeContext.tsx');
  assert.match(ctx, /prefers-color-scheme: dark/);
  assert.match(ctx, /startViewTransition/);
  assert.match(ctx, /next === 'dark' \? 'down' : 'up'/);
  assert.match(ctx, /theme-scanline-/);
  assert.match(ctx, /prefers-reduced-motion: reduce/);
});

test('index.css defines nocturnal forest dark palette, PDF page protection, and scanline keyframes', () => {
  const css = read('index.css');
  assert.match(css, /html\[data-theme="dark"\]/);
  assert.match(css, /\[data-pdf-page="true"\]/);
  assert.match(css, /@keyframes themeRevealDown/);
  assert.match(css, /@keyframes themeRevealUp/);
  assert.match(css, /@keyframes scanlineSweepDown/);
  assert.match(css, /@keyframes scanlineSweepUp/);
});

test('ThemeToggleButton is mounted top-right across all 5 screens', () => {
  assert.match(read('App.tsx'), /<ThemeProvider>/);
  assert.match(read('components/LandingHub.tsx'), /<ThemeToggleButton variant="onDark"/);
  assert.match(read('components/MergerWorkspace/index.tsx'), /<ThemeToggleButton/);
  assert.match(read('components/ConverterWorkspace/index.tsx'), /<ThemeToggleButton/);
  assert.match(read('components/SplitterWorkspace/index.tsx'), /<ThemeToggleButton/);
  assert.match(read('components/RedactorWorkspace/components/Toolbar.tsx'), /<ThemeToggleButton/);
  assert.match(read('components/RedactorWorkspace/index.tsx'), /data-pdf-page="true"/);
});
