import fs from 'node:fs';
import assert from 'node:assert/strict';
const a=JSON.parse(fs.readFileSync('src/data/researched-products.json','utf8'));
const uniq=new Set(),categories=new Map(),brands=new Set();let images=0;
for(const p of a){
 assert.match(p.slug,/^[a-z0-9-]+$/,'Invalid SKU slug');
 assert.ok(!uniq.has(p.slug),'Duplicate SKU '+p.slug);uniq.add(p.slug);
 assert.ok(p.title.length>=8&&p.brand.length>=2,'Incomplete model '+p.slug);
 assert.ok(!/^(singer|rangs)(?:\s|$)/i.test(p.brand),'Forbidden brand in catalog '+p.slug);
 assert.ok(p.sourceUrl?.startsWith('https://'),'Unattributed SKU '+p.slug);
 assert.ok(p.catalogStatus==='research'&&p.stock===0&&p.price===0,'Research inventory must not be sellable: '+p.slug);
 assert.ok(/^2026-11-(?:0[1-9]|[12][0-9]|30)$/.test(p.referenceCheckedAt||''),'Missing valid November 2026 research date: '+p.slug);
 assert.ok(p.referencePrice===null||p.referencePrice===undefined||Number.isInteger(p.referencePrice)&&p.referencePrice>=0,'Bad market observation: '+p.slug);
 if(p.image){assert.ok(p.image.startsWith('https://'),'Non-https image');images++}
 categories.set(p.category,(categories.get(p.category)||0)+1);brands.add(p.brand);
}
assert.ok(a.length>=100&&categories.size>=13&&images>=100,'Not enough researched appliance entries.');
console.log(`PASS: ${a.length} distinct researched models, ${categories.size} categories, ${brands.size} brands, ${images} remote preview image links; all attributed and non-purchasable.`);
