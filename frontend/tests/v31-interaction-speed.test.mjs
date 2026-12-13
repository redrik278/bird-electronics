import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const card=read('src/components/product-card.tsx');
const productPage=read('src/app/product/[slug]/page.tsx');
test('cart and wishlist buttons are isolated from product card rendering',()=>{
 assert.match(card,/const QuickActions=memo\(function QuickActions/);
 assert.match(card,/const AddCartButton=memo\(function AddCartButton/);
 const cardImpl=card.slice(card.indexOf('function ProductCardImpl('),card.indexOf('// Avoid re-rendering every product'));
 assert.doesNotMatch(cardImpl,/useStore\(\)/);
 assert.match(cardImpl,/<QuickActions id=\{product\.id\}\/>/);
 assert.match(cardImpl,/<AddCartButton slug=\{product\.slug\} title=\{product\.title\}\/>/);
});
test('cart action continues to use v19 storage and shared cart event',()=>{
 assert.match(card,/addItem\(readCart\(window\.localStorage\),\{slug,title\}\)/);
 assert.match(card,/writeCart\(window\.localStorage,next\)/);
 assert.match(card,/dispatchEvent\(new Event\(CART_EVENT\)\)/);
});
test('product details / section links unchanged',()=>{
 assert.match(card,/href=\{'\/product\/\'\+product\.slug\}/);
 assert.match(card,/export function SectionHeading/);
 assert.match(card,/href=\{href\} className="text-link"/);
});
test('product page shares per-request product load between metadata and page',()=>{
 assert.match(productPage,/import \{cache\} from 'react'/);
 assert.match(productPage,/const getCachedProduct=cache\(getProduct\)/);
 assert.equal((productPage.match(/getCachedProduct\(slug\)/g)||[]).length,2);
});
