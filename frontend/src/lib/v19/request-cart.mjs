// Bird Electronics v19: inquiry-cart only. Contains NO prices, payment details,
// customer PII or order-creation capability. Confirmed checkout stays server gated.
export const CART_KEY = 'bird-v19-order-request-cart-v1';
export const CART_EVENT = 'bird-v19-cart-updated';
export const MAX_DIFFERENT = 12;
export const MAX_QUANTITY = 5;
const slugPattern = /^[a-z0-9](?:[a-z0-9-]{0,158}[a-z0-9])?$/;

export function normalizeItem(value) {
  if (!value || typeof value !== 'object') return null;
  const slug = String(value.slug || '').trim().toLowerCase();
  const title = String(value.title || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 150);
  const quantity = Number(value.quantity);
  if (!slugPattern.test(slug) || !title || title.length > 150 || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;
  return { slug, title, quantity };
}

export function normalizeCart(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  const ids = new Set();
  for (const raw of value.slice(0, 50)) {
    const item = normalizeItem(raw);
    if (!item || ids.has(item.slug)) continue;
    ids.add(item.slug);out.push(item);
    if (out.length >= MAX_DIFFERENT) break;
  }
  return out;
}
export function parseCart(raw) {
  try { return normalizeCart(JSON.parse(String(raw || '[]'))); }
  catch { return []; }
}
export function addItem(rawItems, rawItem) {
  const items = normalizeCart(rawItems);
  const item = normalizeItem({ ...rawItem, quantity: 1 });
  if (!item) throw new Error('This product cannot be added to the request cart.');
  const prior = items.find(p => p.slug === item.slug);
  if (prior) return items.map(p => p.slug === item.slug ? { ...p, quantity: Math.min(MAX_QUANTITY, p.quantity + 1) } : p);
  if (items.length >= MAX_DIFFERENT) throw new Error('The request cart can hold up to 12 distinct products.');
  return [...items, item];
}
export function setQuantity(rawItems, slug, qty) {
  const items = normalizeCart(rawItems);
  if (!Number.isSafeInteger(qty) || qty < 0 || qty > MAX_QUANTITY) throw new Error('Invalid quantity.');
  if (qty === 0) return items.filter(i => i.slug !== slug);
  return items.map(i => i.slug === slug ? { ...i, quantity: qty } : i);
}
export function countItems(items) {
  return normalizeCart(items).reduce((sum, item) => sum + item.quantity, 0);
}
export function whatsappText(items) {
  const entries = normalizeCart(items);
  if (!entries.length) throw new Error('No products selected');
  const lines = [
    'Hello Bird Electronics, I would like to REQUEST an order quotation for:',
    ...entries.map((item, index) => `${index + 1}. ${item.title} (Qty: ${item.quantity})`),
    '',
    'Please confirm Bird Electronics selling price, stock, delivery cost, warranty and order instructions.',
    'I understand this is NOT yet a confirmed order and no payment has been made.'
  ];
  return lines.join('\n');
}
export function readCart(storage) {
  try { return parseCart(storage.getItem(CART_KEY)); }
  catch { return []; }
}
export function writeCart(storage, items) {
  const sanitized = normalizeCart(items);
  storage.setItem(CART_KEY, JSON.stringify(sanitized));
  return sanitized;
}
