import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { buildPreview, previewFiles } from '../scripts/build-preview.mjs';

test('preview packages only the intended web files and verifies checksums', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'harrier-preview-'));
  try {
    const output = join(temp, 'preview');
    await buildPreview(output);
    const expected = ["app.mjs", "barlow-latin-400-normal.woff2", "barlow-latin-500-normal.woff2", "barlow-latin-600-normal.woff2", "barlow-ofl.txt", "examples.mjs", "finite-sample.mjs", "harrier-icon.png", "ibm-plex-mono-latin-400-normal.woff2", "ibm-plex-mono-ofl.txt", "index.html", "instrument.css", "plan-link.mjs", "preview-manifest.json", "report.mjs", "scale.mjs", "stat.css", "stats-core.mjs", "tool.css"];
    assert.deepEqual((await readdir(output)).sort(), expected);
    const manifest = JSON.parse(await readFile(join(output, 'preview-manifest.json'), 'utf8'));
    assert.equal(manifest.kind, 'synthetic-preview');
    assert.equal(manifest.productionReady, false);
    assert.deepEqual(manifest.files.map(f => f.name).sort(), expected.filter(n => n !== 'preview-manifest.json'));
    for (const f of manifest.files) {
      const bytes = await readFile(join(output, f.name));
      assert.equal(bytes.length, f.size);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), f.sha256);
    }
    await assert.rejects(() => buildPreview(output), { code: 'EEXIST' });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

// GitHub Pages serves this repository's root, so everything outside the page itself must be excluded by name.
test('GitHub Pages is told to leave out everything that is not part of the page', async () => {
  const root = new URL('../', import.meta.url);
  const excluded = [...(await readFile(new URL('_config.yml', root), 'utf8')).matchAll(/^  - "?([^"\n]+)"?$/gm)].map(m => m[1]);
  // Jekyll skips names that start with a dot or an underscore. The rest are local build output, never committed.
  const served = (await readdir(root)).filter(name => !/^([._]|dist-preview$|browser-evidence)/.test(name) && !excluded.includes(name));
  assert.deepEqual(served.sort(), previewFiles.map(([source]) => source).sort());
});


test('preview exposes a contact-only access path without relaxing its CSP or free workflow', async () => {
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const access=html.match(/<section[^>]*class="[^"]*founder-access"[\s\S]*?<\/section>/)[0];
  assert.match(access,/free without an account/);
  assert.match(access,/href="https:\/\/ramseyjlewis\.com\/contact\/" target="_blank" rel="noopener">Request Founder Access \(opens in a new tab\)/);
  assert.doesNotMatch(access,/release gates|administrator/);
  assert.doesNotMatch(html,/\\n/);
  assert.doesNotMatch(access,/<(?:form|input|script|button)\b/i);
  assert.match(html,/connect-src 'none'/);
});
