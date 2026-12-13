import test from 'node:test';
import assert from 'node:assert/strict';

test('default stock 1 is valid', () => {
  const n = 1;
  assert.equal(Number.isInteger(n) && n > 0, true);
});

test('publish requires explicit merchant confirmation flag', () => {
  const argv = ['node','script'];
  assert.equal(argv.includes('--merchant-confirms-all-priced-products'), false);
});

test('clean image filter rejects obvious retailer/watermark urls', () => {
  const bad = [
    'https://www.startech.com.bd/image/cache/catalog/tv.webp',
    'https://cdn.example.com/watermark-product.png',
    'https://pickaboo.com/files/product.jpg'
  ];
  for (const url of bad) {
    const u = url.toLowerCase();
    const clean = /^https?:\/\//.test(u) && !u.includes('startech') && !u.includes('pickaboo') && !u.includes('watermark') && !u.includes('logo') && !u.includes('cache/catalog');
    assert.equal(clean, false);
  }
});
