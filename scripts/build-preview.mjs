// Deliberate allowlist: package the synthetic preview, never legacy source.
import { mkdir, lstat, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Every file sits beside index.html, because GitHub Pages serves this folder as it is. The licenses must ship with the fonts.
export const previewFiles = [
  'index.html', 'instrument.css', 'tool.css', 'stat.css', 'app.mjs', 'stats-core.mjs', 'finite-sample.mjs', 'examples.mjs', 'plan-link.mjs', 'report.mjs', 'scale.mjs', 'harrier-icon.png',
  'barlow-latin-400-normal.woff2', 'barlow-latin-500-normal.woff2', 'barlow-latin-600-normal.woff2', 'ibm-plex-mono-latin-400-normal.woff2', 'barlow-ofl.txt', 'ibm-plex-mono-ofl.txt',
].map(name => [name, name]);
export async function buildPreview(output = join(root, 'dist-preview')) {
  const entries = [];
  for (const [source, name] of previewFiles) {
    const path = join(root, source);
    const stat = await lstat(path);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Unsafe preview source: ' + source);
    const bytes = await readFile(path);
    entries.push({ name, bytes, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
  // Refuse existing directories (including symlinks); no recursive deletion.
  await mkdir(output);
  for (const { name, bytes } of entries) {
    await writeFile(join(output, name), bytes, { flag: 'wx' });
  }
  await writeFile(join(output, 'preview-manifest.json'), JSON.stringify({
    product: 'StatHarrier', kind: 'synthetic-preview', productionReady: false,
    files: entries.map(({ name, sha256, bytes }) => ({ name, sha256, size: bytes.length }))
  }, null, 2) + '\n', { flag: 'wx' });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildPreview();
  console.log('Synthetic preview built; not a release artifact.');
}
