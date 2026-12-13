/** Small, auditable store-copy controls. Never stores scripts or payment data. */
export const defaultPresentation = Object.freeze({
  announcementLeft: 'Bird Electronics · Home entertainment & everyday appliances',
  announcementRight: 'Made for homes across Bangladesh',
  brandTagline: 'BETTER LIVING, BEAUTIFULLY MADE',
  footerDescription: 'Televisions, climate control, laundry and beautiful everyday appliances — carefully organized for Bangladeshi homes.',
});
const caps = Object.freeze({announcementLeft: 120, announcementRight: 100, brandTagline: 70, footerDescription: 260});
export const presentationKeys = Object.freeze(Object.keys(defaultPresentation));
export function validatePresentation(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid settings object');
  if (Object.keys(value).some(key => !presentationKeys.includes(key))) throw new Error('Unknown settings field');
  const normalized = {};
  for (const key of presentationKeys) {
    if (typeof value[key] !== 'string') throw new Error(`Missing text field: ${key}`);
    const line = value[key].replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
    if (line.length < 2 || line.length > caps[key]) throw new Error(`Invalid length for ${key}`);
    normalized[key] = line;
  }
  return normalized;
}
export function publicPresentation(value) {
  try { return validatePresentation(value); } catch { return {...defaultPresentation}; }
}
/** Never allow the dashboard to manufacture a wallet payment confirmation. */
const transitions = Object.freeze({
  pending_cod: ['confirmed'],
  confirmed: ['shipped'],
  shipped: ['delivered'],
});
export function allowedFulfillmentTransition(before, after, method) {
  if (before === 'pending_cod' && method !== 'cod') return false;
  return Boolean(transitions[before]?.includes(after));
}
