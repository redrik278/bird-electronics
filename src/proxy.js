import { NextResponse } from 'next/server';
import { classifyV16 } from './lib/v16/public-gate.mjs';
import { PUBLIC_PRELAUNCH_HTML } from './lib/v16/public-html.mjs';
import { canPreviewLocally } from './lib/v32/local-preview.mjs';

function safeHeaders(response) {
  response.headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
  response.headers.set('X-Content-Type-Options','nosniff');
  response.headers.set('X-Frame-Options','DENY');
  response.headers.set('Referrer-Policy','strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  response.headers.set('Cache-Control','no-store, max-age=0');
  return response;
}
export function proxy(request) {
  if (canPreviewLocally({
    production: process.env.NODE_ENV === 'production',
    enabled: process.env.BIRD_LOCAL_PREVIEW,
    method: request.method,
    pathname: request.nextUrl.pathname,
    hostname: request.nextUrl.hostname,
    hostHeader: request.headers.get('host'),
  })) {
    // Only the loopback preview shows the real storefront. Normal deployments
    // continue through the existing public prelaunch policy below.
    return safeHeaders(NextResponse.next());
  }
  // BIRD_PUBLIC_READ_ONLY_PREVIEW:
  // Show the real storefront on our Netlify domain, but keep
  // write operations blocked during launch verification.
  const pathname = request.nextUrl.pathname;
  const publicReadApis = [
    '/api/products',
    '/api/products/brands',
    '/api/site-appearance',
    '/api/v15/products',
    '/api/v18/options',
    '/api/v24/checkout-selection',
    '/api/auth/me',
    '/api/health',
    '/api/ready',
    '/api/v16/status'
  ];

  const isRead = request.method === 'GET' || request.method === 'HEAD';
  const isPublicPage =
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/admin') &&
    pathname !== '/launch' &&
    pathname !== '/robots.txt';

  if (
    process.env.NODE_ENV === 'production' &&
    request.nextUrl.hostname === 'bird-electronics-bd-preview.netlify.app' &&
    isRead &&
    (isPublicPage || publicReadApis.includes(pathname))
  ) {
    return safeHeaders(NextResponse.next());
  }
  const action = classifyV16({
    pathname: request.nextUrl.pathname,
    method: request.method,
    production: process.env.NODE_ENV === 'production',
  });
  if (process.env.NODE_ENV === 'production' && request.nextUrl.pathname === '/launch') {
    return safeHeaders(new Response(PUBLIC_PRELAUNCH_HTML, {status:200,headers:{'Content-Type':'text/html; charset=utf-8'}}));
  }
  if (action === 'continue') {
    if (request.nextUrl.pathname.startsWith('/_next/')) return NextResponse.next();
    return safeHeaders(NextResponse.next());
  }
  if (action === 'robots') {
    return safeHeaders(new Response('User-agent: *\nDisallow: /\n',{status:200,headers:{'Content-Type':'text/plain; charset=utf-8'}}));
  }
  if (action === 'not_found') return safeHeaders(new Response('Not found',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}}));
  if (action === 'block') return safeHeaders(new Response(JSON.stringify({ok:false,code:'PRELAUNCH_ONLY',message:'Ordering and data APIs are not public yet.'}),{status:503,headers:{'Content-Type':'application/json; charset=utf-8'}}));
  return safeHeaders(new Response(PUBLIC_PRELAUNCH_HTML, {status:200,headers:{'Content-Type':'text/html; charset=utf-8'}}));
}
export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
