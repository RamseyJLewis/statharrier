import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const assets = [["harrier-mark.png", "harrier-mark.png", 256], ["product-mark.png", "product-mark.png", 256]];
test('brand art is local, bounded, decorative and allowlisted', async () => {
  assert.match(page, /img-src 'self'/);
  assert.match(page, /connect-src 'none'/);
  for (const [path, name, pixels] of assets) {
    const bytes = await readFile(new URL('../'+path, import.meta.url));
    assert.equal(bytes.subarray(0,8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), pixels);
    assert.equal(bytes.readUInt32BE(20), pixels);
    assert.ok(bytes.length <= 150000);
    assert.ok(page.includes('src="./'+name+'"'));
  }
  const images = [...page.matchAll(/<img\b[^>]*>/gi)];
  assert.equal(images.length, assets.length);
  for (const [img] of images) {
    assert.match(img, /alt=""/);
    assert.match(img, /src="\.\/[a-z-]+\.png"/);
  }
  assert.match(page, /rel="icon" type="image\/png" href="\.\/[a-z-]+\.png"/);
});
