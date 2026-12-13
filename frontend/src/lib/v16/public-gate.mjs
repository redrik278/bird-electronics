/**
 * Bird Electronics safe public-launch policy.
 * This is a launch-only policy, NOT a replacement for route authorization.
 * All existing API/cart/checkout paths stay inaccessible in production.
 * Local `next dev` continues to expose the original application for testing.
 */
const EXACT_ALLOWED = new Set(['/launch','/api/v16/status','/favicon.ico','/icon.png','/apple-icon.png']);
export function classifyV16({pathname,method='GET',production=false}) {
  const path = typeof pathname === 'string' && pathname.startsWith('/') ? pathname : '/';
  const verb = String(method).toUpperCase();
  if (!production) return 'continue';
  if (path === '/robots.txt') return 'robots';
  if (path === '/sitemap.xml' || path.startsWith('/sitemap/')) return 'not_found';
  if (path.startsWith('/_next/static/') || path.startsWith('/_next/image')) return 'continue';
  if (path === '/_next' || path.startsWith('/_next/')) return 'not_found';
  if (EXACT_ALLOWED.has(path)) return verb === 'GET' || verb === 'HEAD' ? 'continue' : 'block';
  // No merchant APIs or state-mutating requests are reachable on the public prelaunch deployment.
  if (verb !== 'GET' && verb !== 'HEAD') return 'block';
  if (path === '/api' || path.startsWith('/api/')) return 'block';
  // Stop direct access to bundled research images, private files, CSV/JSON, static docs, etc.
  if (/\.[a-z0-9]{1,10}$/i.test(path)) return 'not_found';
  // Preserve requested browser URL while rendering the single public launch page.
  return 'launch';
}
