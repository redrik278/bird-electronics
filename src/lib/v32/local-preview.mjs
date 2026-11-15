/**
 * Opt-in read-only storefront preview for an explicitly loopback-bound Next.js
 * production server. This is NOT a public launch switch and does not grant
 * permission to create orders, edit inventory, or accept payment claims.
 *
 * Required operational protection: start Next with --hostname 127.0.0.1.
 */
export function canPreviewLocally({
  production = false,
  enabled = '',
  method = 'GET',
  pathname = '/',
  hostname = '',
  hostHeader = '',
} = {}) {
  if (!production || enabled !== 'true') return false;
  if (hostname !== '127.0.0.1' && hostname !== 'localhost') return false;
  if (hostHeader !== '127.0.0.1:3000' && hostHeader !== 'localhost:3000') return false;

  const path = String(pathname || '/');
  // Keep the intended public prelaunch page, robots and sitemap policies.
  if (path === '/launch' || path === '/robots.txt' || path === '/sitemap.xml' || path.startsWith('/sitemap/')) return false;

  const verb = String(method || 'GET').toUpperCase();
  // A local production preview is for browsing and testing cart UI, not sales.
  if (verb === 'GET' || verb === 'HEAD') return true;
  // Cart selection merely resolves price/availability; it does not create orders.
  return verb === 'POST' && path === '/api/v24/checkout-selection';
}
