import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');
const testDir = path.join(frontendRoot, 'src', 'test');

const testFiles = fs
  .readdirSync(testDir)
  .filter((f) => f.endsWith('.test.ts'))
  .map((f) => path.join(testDir, f));

if (testFiles.length === 0) {
  console.log('No test files found.');
  process.exit(0);
}

const outFiles = [];

try {
  for (const file of testFiles) {
    const base = '.tmp-' + path.basename(file, '.ts') + '.mjs';
    const outFile = path.join(testDir, base);
    await esbuild.build({
      entryPoints: [file],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: outFile,
      packages: 'external',
      logLevel: 'silent',
    });
    outFiles.push(outFile);
  }

  execFileSync(process.execPath, ['--test', ...outFiles], {
    stdio: 'inherit',
    cwd: frontendRoot,
  });
} finally {
  for (const outFile of outFiles) {
    fs.rmSync(outFile, { force: true });
  }
}
