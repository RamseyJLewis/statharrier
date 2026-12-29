import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { previewFiles } from '../scripts/build-preview.mjs';

const read = name => readFile(new URL('../' + name, import.meta.url));
const page = String(await read('index.html')), sheets = await Promise.all(['instrument.css', 'tool.css', 'stat.css'].map(async name => String(await read(name))));
// Unchanged copies from the harrier-cx repository, which is their source: instrument.css as its build packages it, the rest from design/instrument/. Change them there first.
const shared = {
  'instrument.css': 'a88fa78f458e84107264ffb2afc859e1a2b3173d8ce874d72cd0af0b275bf57c',
  'harrier-icon.png': 'c6eedaeb2d7bbe5385cb2e75eb92160da628306ef1560751e0feb6b2d5d02634',
  'barlow-ofl.txt': '186d750eb496a4c17a76385f82be6aea2ac1cf2de074a811d63786cf374ea73f',
  'ibm-plex-mono-ofl.txt': '37784b44044a4ffd9256702b7c0982c37e5c8887ba90c6dca0479aea93dc898d',
};
test('the shared design files are the exact copies recorded here', async () => {
  for (const [name, digest] of Object.entries(shared)) assert.equal(createHash('sha256').update(await read(name)).digest('hex'), digest, name);
});

// The host sends .woff2 files with the wrong type, so the shared sheet carries them. These are the published files, unchanged.
test('the fonts inside the shared sheet are the exact published files', () => {
  const fonts = [...sheets[0].matchAll(/url\('data:font\/woff2;base64,([A-Za-z0-9+/=]+)'\)/g)].map(m => createHash('sha256').update(Buffer.from(m[1], 'base64')).digest('hex'));
  assert.deepEqual(fonts, [
    'ecda3dececea6918d19387ac89daa048fad345cbbb42abdbc8a151a6bdcf5e3a', // Barlow 400
    '2bb52fb4fc06f72bb4207d0ef3961530ae27fb9cddbda5581d70b14ba44e3d4e', // Barlow 500
    '87bea23eaaaeb69ed2a687734cdb54e8dd37f9abd02b19501d744a20e154e77a', // Barlow 600
    '8e78b2a9c6e08d97f5a6b1a8a3d1fd6859ee314e52eb23e5097e108e41128dbc', // IBM Plex Mono 400
  ]);
});

test('styles, fonts and pictures are local and packaged, and the policy allows nothing else', () => {
  const packaged = new Set(previewFiles.map(([, name]) => name));
  const used = [...page.matchAll(/(?:href|src)="\.\/([^"]+)"/g), ...sheets.join('').matchAll(/url\('?\.\/([^')]+)/g)].map(m => m[1]);
  assert.ok(used.length >= 5); for (const name of used) assert.ok(packaged.has(name), name);
  assert.doesNotMatch(sheets.join(''), /url\((?!'data:font\/woff2;base64,)|@import/);
  assert.match(page, /style-src 'self';/); assert.match(page, /font-src data:;/); assert.match(page, /img-src 'self'/); assert.match(page, /connect-src 'none'/);
  assert.doesNotMatch(page, /unsafe-inline|<style|\sstyle=/);
});

test('every color comes from the shared design, and every drawn symbol exists and stays out of the way of screen readers', () => {
  for (const css of sheets.slice(1)) assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b(?=[;} ,])|rgba?\(|hsl/i);
  const defined = new Set([...sheets[0].matchAll(/(--[\w-]+):/g)].map(m => m[1]));
  for (const [, name] of sheets.join('').matchAll(/var\((--[\w-]+)/g)) assert.ok(defined.has(name), name);
  for (const [, id] of page.matchAll(/<use href="#([^"]+)"/g)) assert.ok(page.includes(`<symbol id="${id}"`), id);
  for (const [svg] of page.matchAll(/<svg\b[^>]*>/g)) assert.match(svg, /aria-hidden="true"/);
  assert.doesNotMatch(page, /<img\b/);
});
