// Pure routing policy: the deployed storefront is public, but only the FastAPI
// routes are forwarded. Authorization stays in the API.
const PUBLIC_GET = ['/api/categories', '/api/products', '/api/site-appearance', '/api/auth/me', '/api/orders'];
const OPEN_HOSTS = new Set(['www.birdelectronicsbd.com', 'bird-electronics.vercel.app']);

export function shouldForwardStorefront({pathname, method='GET', hostname='', production=false, publicUrl=''}) {
  if (!production) return false;
  const verb = String(method).toUpperCase();
  if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(verb)) return false;
  const host = String(hostname).toLowerCase();
  let configuredHost = '';
  try { configuredHost = publicUrl ? new URL(publicUrl).hostname.toLowerCase() : ''; } catch { configuredHost = ''; }
  if (host !== configuredHost && !OPEN_HOSTS.has(host)) return false;
  const path = String(pathname);
  if (path === '/launch' || path === '/robots.txt' || path === '/sitemap.xml') return false;
  if (path === '/admin' || path.startsWith('/admin/')) return verb === 'GET' || verb === 'HEAD';
  if (path === '/api' || path.startsWith('/api/')) {
    if ((verb === 'GET' || verb === 'HEAD') && PUBLIC_GET.some(prefix => path === prefix || path.startsWith(prefix + '/'))) return true;
    if (['/api/auth/register', '/api/auth/login', '/api/auth/refresh', '/api/auth/logout'].includes(path)) return verb === 'POST';
    if (path === '/api/orders') return verb === 'POST';
    if (path === '/api/payments/ssl/ipn') return verb === 'POST';
    if (path === '/api/payments/ssl/callback') return verb === 'GET' || verb === 'POST';
    if (path.startsWith('/api/admin/')) return true;
    return false;
  }
  return verb === 'GET' || verb === 'HEAD';
}
