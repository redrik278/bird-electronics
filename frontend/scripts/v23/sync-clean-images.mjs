import fs from 'node:fs';
import path from 'node:path';
import {readCatalog} from '../v15/_shared.mjs';
import {prepareResearchCatalog} from '../../src/lib/v15/catalog-core.mjs';
import {getDb, closeDb} from '../../src/lib/v15/db.mjs';

const target = new URL(process.env.DATABASE_URL || '');
if (target.hostname !== '127.0.0.1' || target.port !== '5433' || target.pathname !== '/bird_electronics' || target.username !== 'bird_app') {
  throw new Error('Unexpected database target');
}

const limitArg = process.argv.includes('--limit') ? Number(process.argv[process.argv.indexOf('--limit') + 1]) : null;
const apply = process.argv.includes('--apply');
const catalogRows = readCatalog();
const prepared = prepareResearchCatalog(catalogRows);
const sourceById = new Map(prepared.items.map(item => [item.id, catalogRows[item.sourceIndex]]));

const retailerHosts = new Set(['startech.com.bd','www.startech.com.bd','waltonbd.com','www.waltonbd.com','www.pickaboo.com']);
const officialDomains = new Map([
  ['haier',['haier.com.bd','www.haier.com.bd','haier.com']],
  ['samsung',['samsung.com','www.samsung.com']],
  ['lg',['lg.com','www.lg.com']],
  ['walton',['waltonbd.com','www.waltonbd.com']],
  ['tcl',['tcl.com','www.tcl.com']],
  ['hisense',['hisensebd.com','www.hisensebd.com','hisense.com','www.hisense.com']],
  ['singer',['singerbd.com','www.singerbd.com']],
  ['vision',['visionshop.com.bd','www.visionshop.com.bd']],
  ['minister',['ministerbd.com','www.ministerbd.com']],
  ['gree',['gree.com','www.gree.com','gree.com.bd','www.gree.com.bd']],
  ['sharp',['my.sharp','global.sharp','sharp.com']],
  ['sony',['sony.com','www.sony.com']],
  ['panasonic',['panasonic.com','www.panasonic.com']],
  ['midea',['midea.com','www.midea.com']],
  ['hitachi',['hitachi-homeappliances.com','www.hitachi-homeappliances.com','hitachi.com']],
  ['toshiba',['toshiba-lifestyle.com','www.toshiba-lifestyle.com']],
]);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const normalize = s => String(s || '').trim().toLowerCase();
const decode = s => String(s || '').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');

function parseMeta(html, keys) {
  const matches = [...html.matchAll(/<meta\b[^>]*>/gi)];
  for (const tagMatch of matches) {
    const tag = tagMatch[0];
    const attrs = {};
    for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*(["'])(.*?)\2/gi)) attrs[m[1].toLowerCase()] = decode(m[3]);
    const name = normalize(attrs.property || attrs.name || attrs.itemprop);
    if (keys.includes(name) && attrs.content) return attrs.content;
  }
  return '';
}

function parseJsonLdImages(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1].trim());
      const stack = [data];
      while (stack.length) {
        const cur = stack.pop();
        if (Array.isArray(cur)) { stack.push(...cur); continue; }
        if (!cur || typeof cur !== 'object') continue;
        if (typeof cur.image === 'string') out.push(cur.image);
        if (Array.isArray(cur.image)) out.push(...cur.image.filter(x => typeof x === 'string'));
        for (const v of Object.values(cur)) if (v && typeof v === 'object') stack.push(v);
      }
    } catch {}
  }
  return out;
}

function imageLooksClean(imageUrl) {
  if (!imageUrl) return false;
  const u = imageUrl.toLowerCase();
  if (!/^https?:\/\//.test(u)) return false;
  return !u.includes('startech') && !u.includes('pickaboo') && !u.includes('watermark') && !u.includes('logo') && !u.includes('cache/catalog');
}

function hostMatchesOfficial(host, brand) {
  const list = officialDomains.get(normalize(brand)) || [];
  return list.some(d => host === d || host.endsWith('.' + d));
}

async function fetchText(url) {
  const rsp = await fetch(url, {signal: AbortSignal.timeout(12000), headers: {'User-Agent':'BirdElectronicsImageSync/1.0'}});
  if (!rsp.ok) throw new Error('HTTP ' + rsp.status);
  return await rsp.text();
}

async function searchOfficialPage(brand, model, title) {
  const query = encodeURIComponent(`${brand} ${model || ''} ${title || ''} official`);
  const rsp = await fetch(`https://duckduckgo.com/html/?q=${query}`, {signal: AbortSignal.timeout(15000), headers:{'User-Agent':'BirdElectronicsImageSync/1.0'}});
  if (!rsp.ok) return null;
  const html = await rsp.text();
  const urls = [];
  for (const m of html.matchAll(/<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["']/gi)) {
    urls.push(decode(m[1]));
  }
  for (const raw of urls) {
    try {
      const candidate = new URL(raw, 'https://duckduckgo.com');
      const real = candidate.searchParams.get('uddg') ? decodeURIComponent(candidate.searchParams.get('uddg')) : raw;
      const u = new URL(real);
      if (hostMatchesOfficial(u.hostname, brand)) return real;
    } catch {}
  }
  return null;
}

async function findCleanImage(row) {
  const brand = row.brand;
  const model = row.model;
  const title = row.title;

  // Prefer official source pages if current sourceUrl already points there.
  const src = sourceById.get(row.id);
  const candidates = [];
  try {
    if (src?.sourceUrl) {
      const u = new URL(src.sourceUrl);
      if (hostMatchesOfficial(u.hostname, brand)) candidates.push(src.sourceUrl);
    }
  } catch {}

  const officialSearch = await searchOfficialPage(brand, model, title);
  if (officialSearch) candidates.push(officialSearch);

  for (const pageUrl of candidates) {
    try {
      const page = await fetchText(pageUrl);
      const image = parseMeta(page, ['og:image','twitter:image']) || parseJsonLdImages(page).find(imageLooksClean);
      if (image && imageLooksClean(image)) return {imageUrl:image, pageUrl};
    } catch {}
    await sleep(500);
  }
  return null;
}

const db = await getDb();
try {
  const rows = await db`SELECT id,brand,model,title,image_url FROM v15_products WHERE active=TRUE ORDER BY brand,title`;
  const selected = limitArg ? rows.slice(0, limitArg) : rows;
  let sourced = 0, unchanged = 0;
  const results = [];

  for (const row of selected) {
    const found = await findCleanImage(row);
    if (found) {
      sourced++;
      results.push({id: row.id, brand: row.brand, model: row.model, title: row.title, imageUrl: found.imageUrl, sourcePage: found.pageUrl});
      if (apply) {
        await db`UPDATE v15_products SET image_url=${found.imageUrl}, updated_at=NOW() WHERE id=${row.id}`;
      }
    } else {
      unchanged++;
      results.push({id: row.id, brand: row.brand, model: row.model, title: row.title, imageUrl: null, sourcePage: null});
    }
  }

  const reportPath = path.join(process.cwd(),'research','catalog',`v23-clean-image-sync-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
  fs.writeFileSync(reportPath, JSON.stringify({apply, scanned:selected.length, sourced, unchanged, results}, null, 2));
  console.log('=== BIRD CLEAN IMAGE SYNC v23 ===');
  console.log('Scanned active products:', selected.length);
  console.log('Clean image matches found:', sourced);
  console.log('Unresolved:', unchanged);
  console.log('Mode:', apply ? 'APPLIED TO DATABASE' : 'REPORT ONLY');
  console.log('Report:', reportPath);
} finally {
  await closeDb();
}
