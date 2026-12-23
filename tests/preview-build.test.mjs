import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { buildPreview } from '../scripts/build-preview.mjs';

test('preview packages only the intended web files and verifies checksums', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'harrier-preview-'));
  try {
    const output = join(temp, 'preview');
    await buildPreview(output);
    const expected = ["app.mjs", "examples.mjs", "finite-sample.mjs", "harrier-mark.png", "index.html", "plan-link.mjs", "preview-manifest.json", "product-mark.png", "report.mjs", "stats-core.mjs"];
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
