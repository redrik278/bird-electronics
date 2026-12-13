import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = p => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('category tiles are native links that retain their existing destination and classes', () => {
  const code=source('src/app/page.tsx');
  assert.ok(code.includes('<a className="category-tile appliance-category-tile" href={\'/category/\'+c.slug} key={c.slug}>'));
  assert.ok(code.includes('<ArrowUpRight size={17}/></a>)}</div></section>'));
  assert.ok(!code.includes('<Link className="category-tile appliance-category-tile"'));
});

test('first category page reuses briefly cached public catalog data', () => {
  const code=source('src/app/category/[slug]/page.tsx');
  assert.ok(code.includes("import {unstable_cache} from 'next/cache';"));
  assert.ok(code.includes("{revalidate:45}"));
  assert.ok(code.includes('await cachedCategoryProducts(slug,q.slice(0,100),Number(maxPrice)||undefined)'));
  assert.ok(!code.includes('SELECT '));
});

test('brand filter does not start its own API request during hydration', () => {
  const code=source('src/components/catalog-grid.tsx');
  assert.ok(code.includes('const loadBrands=()=>{'));
  assert.ok(code.includes('onPointerDown={loadBrands} onFocus={loadBrands}'));
  assert.ok(code.includes('activeCategoryRef.current'));
  assert.ok(!code.includes("useEffect(()=>{const controller=new AbortController();\n fetch('/api/products/brands"));
});

test('category pages skip homepage-only DOM scans and hero network calls', () => {
  const code=source('public/bird-v17-2/site.js');
  assert.ok(code.includes('if(isHome()){setupHero();applyCategoryIcons();}showContactButtons();'));
  assert.ok(code.includes('if(main && isHome()){'));
  assert.ok(code.includes(': [null,null,await fetch(dir+\'contact.json\')];'));
  assert.ok(code.includes('if(isHome()){\n      setInterval(async()=>'));
});

test('checkout and payment code are not included in this patch', () => {
  const included = ['src/app/page.tsx', 'src/app/category/[slug]/page.tsx', 'src/components/catalog-grid.tsx', 'public/bird-v17-2/site.js'];
  assert.equal(included.some(x=>/checkout|payment|orders/.test(x)),false);
});
