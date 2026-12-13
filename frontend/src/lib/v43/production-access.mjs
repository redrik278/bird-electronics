// Pure routing policy: the deployed storefront is public, but only known application
// API endpoints are forwarded. Authorization, origin and payment checks remain in routes.
const PUBLIC_READ_APIS = new Set([
  '/api/health','/api/ready','/api/site-appearance','/api/products',
  '/api/products/brands','/api/v15/products','/api/v15/health','/api/v16/status',
  '/api/v18/options','/api/auth/me','/api/v24/checkout-selection'
]);
const MUTATIONS = new Set(['POST','PUT','PATCH','DELETE']);
const METHODS = new Set(['GET','HEAD', ...MUTATIONS]);
export function shouldForwardStorefront({pathname, method='GET', hostname='', production=false, publicUrl=''}) {
  if (!production) return false;
  const verb=String(method).toUpperCase();
  if (!METHODS.has(verb)) return false;
  const host=String(hostname).toLowerCase();
  let configuredHost='';
  try { configuredHost=publicUrl ? new URL(publicUrl).hostname.toLowerCase() : ''; } catch {}
  if (host!=='bird-electronics-bd-preview.netlify.app' && (!configuredHost || host!==configuredHost))return false;
  const path=String(pathname);
  if (path==='/launch'||path==='/robots.txt'||path==='/sitemap.xml') return false;
  if (path==='/admin'||path.startsWith('/admin/')) return verb==='GET'||verb==='HEAD';
  if (path==='/api' || path.startsWith('/api/')) {
    if (PUBLIC_READ_APIS.has(path) && (verb==='GET'||verb==='HEAD')) return true;
    if (path==='/api/auth/register'||path==='/api/auth/login'||path==='/api/auth/logout') return verb==='POST';
    if (path==='/api/v24/checkout-selection'||path==='/api/v15/orders'||path==='/api/v18/claim'||path==='/api/v47/order-requests') return verb==='POST';
    if (path==='/api/v15/orders'||path.startsWith('/api/v15/orders/')) return verb==='GET'||verb==='HEAD'||(path==='/api/v15/orders'&&verb==='POST');
    if (path==='/api/orders') return verb==='GET'||verb==='HEAD'||verb==='POST';
    if (path==='/api/v15/payments/ssl/ipn'||path==='/api/payments/ssl/ipn') return verb==='POST';
    if (path==='/api/v15/payments/ssl/return'||path==='/api/payments/ssl/callback') return verb==='GET'||verb==='POST';
    if (path.startsWith('/api/admin/')) return true; // Handlers independently check admin session, role and Origin.
    return false;
  }
  // Next.js static files, known public assets and customer pages are read-only.
  return verb==='GET'||verb==='HEAD';
}
