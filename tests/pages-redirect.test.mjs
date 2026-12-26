import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const folder = new URL('../pages/', import.meta.url);
const source = await readFile(new URL('redirect.html', folder), 'utf8');
const [, settings, body] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
const target = settings.match(/^target: (\S+)$/m)?.[1];
const page = body.replaceAll('{{ page.target }}', target);

test('the redirect has a real StatHarrier address', () => {
  const url = new URL(target);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.href, target, 'write the address in full, with its closing slash');
  assert.doesNotMatch(url.hostname, /\.invalid$/, 'set `target` in pages/redirect.html to the confirmed address');
  assert.doesNotMatch(url.hostname, /\.github\.io$/, 'the redirect must not point back at GitHub Pages');
});

test('the redirect, the canonical address and the visible link all use the one setting', () => {
  assert.doesNotMatch(body, /https?:/, 'no address may be written outside `target`');
  assert.ok(page.includes(`<meta http-equiv="refresh" content="0; url=${target}">`));
  assert.ok(page.includes(`<link rel="canonical" href="${target}">`));
  assert.ok(page.includes(`<a href="${target}">Open StatHarrier at ${target}</a>`));
  assert.doesNotMatch(page, /\{\{|\{%/);
});

test('the redirect page is published as the site index and runs nothing', async () => {
  assert.match(settings, /^permalink: \/index\.html$/m);
  assert.match(settings, /^layout: null$/m);
  assert.deepEqual(await readdir(folder), ['redirect.html']);
  assert.match(page, /default-src 'none'/);
  assert.doesNotMatch(page, /<(?:script|form|iframe|img)\b/i);
});
