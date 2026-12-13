import crypto from 'node:crypto';
import {researchKey, normalBrand} from '../v15/rules.mjs';

const slugPattern = /^[a-z0-9](?:[a-z0-9-]{0,158}[a-z0-9])?$/;
const legacyPattern = /^[a-zA-Z0-9][a-zA-Z0-9-_]{0,199}$/;

// IDs, quantities and selection source are the only browser-provided shopping data.
// Prices and checkout eligibility are always read from PostgreSQL.
export function normalizeRequestedItems(raw) {
  if (!Array.isArray(raw) || raw.length > 12) throw new Error('Invalid selected cart');
  const ids = new Set();
  const result = [];
  for (const item of raw) {
    const slug = typeof item?.slug === 'string' ? item.slug.toLowerCase().trim() : '';
    const legacyId = typeof item?.legacyId === 'string' ? item.legacyId.trim() : '';
    if ((!!slug) === (!!legacyId) || (slug && !slugPattern.test(slug)) || (legacyId && !legacyPattern.test(legacyId))) throw new Error('Invalid selected product');
    const quantity = Number(item?.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 5) throw new Error('Invalid product quantity');
    const key = slug ? `slug:${slug}` : `id:${legacyId}`;
    if (ids.has(key)) throw new Error('Duplicate selected product');
    ids.add(key);
    result.push(slug ? {slug,quantity} : {legacyId,quantity});
  }
  return result;
}

export function planResearchProducts(items, catalog) {
  const bySlug = new Map();
  const byLegacy = new Map();
  for (const product of catalog) {
    if (typeof product.slug === 'string' && !bySlug.has(product.slug)) bySlug.set(product.slug, product);
    if (typeof product.id === 'string' && !byLegacy.has(product.id)) byLegacy.set(product.id, product);
  }
  const lookup = [];
  const unavailable = [];
  const keys = new Set();
  for (const request of items) {
    const product = request.slug ? bySlug.get(request.slug) : byLegacy.get(request.legacyId);
    const identifier = request.slug || request.legacyId;
    if (!product) { unavailable.push({key: identifier, reason: 'This item is no longer in the product catalog.'}); continue; }
    const model = String(product.model || '').trim();
    const key = researchKey(product);
    if (!key || !model || model.toLowerCase() === 'not stated') {
      unavailable.push({key: identifier, title: product.title, reason: 'This model has not been verified for sale.'});
      continue;
    }
    const id = crypto.createHash('md5').update(key).digest('hex');
    const normalizedModel = `${normalBrand(product.brand)}|${model.toLowerCase().replace(/\s+/g, ' ')}`;
    if (keys.has(normalizedModel)) { unavailable.push({key: identifier, title: product.title, reason: 'Duplicate selection of the same model.'}); continue; }
    keys.add(normalizedModel);
    lookup.push({key:identifier,quantity:request.quantity,title:product.title,slug:product.slug,id,normalizedModel});
  }
  return {lookup, unavailable};
}

export function resolveProducts(lookup, unavailable, rows) {
  const byId = new Map(rows.map(row => [String(row.id).trim(), row]));
  const byModel = new Map();
  for (const row of rows) {
    const key = `${normalBrand(row.brand)}|${String(row.model || '').toLowerCase().trim().replace(/\s+/g, ' ')}`;
    byModel.set(key, [...(byModel.get(key) || []), row]);
  }
  const items = [];
  const blocked = [...unavailable];
  const used = new Set();
  for (const request of lookup) {
    let product = byId.get(request.id);
    if (!product) {
      const alternatives = byModel.get(request.normalizedModel) || [];
      if (alternatives.length === 1) product = alternatives[0];
    }
    if (!product || !product.active || !product.supplier_verified || !product.warranty_verified || !product.image_rights_verified || Number(product.price_bdt) <= 0) {
      blocked.push({key:request.key,title:request.title,reason:'Not approved for sale or currently unavailable.'});
      continue;
    }
    if (used.has(product.id)) { blocked.push({key:request.key,title:request.title,reason:'Duplicate product.'}); continue; }
    used.add(product.id);
    if (Number(product.stock_available) < request.quantity) {
      blocked.push({key:request.key,title:request.title,reason:'Not enough stock for the selected quantity.'});
      continue;
    }
    items.push({key:request.key,slug:request.slug,productId:product.id,title:product.title,brand:product.brand,model:product.model,
      quantity:request.quantity,stock_available:Number(product.stock_available),price_bdt:Number(product.price_bdt),image_url:product.image_url || null});
  }
  return {items,unavailable:blocked};
}
