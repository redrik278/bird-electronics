
import { NextResponse } from 'next/server';
import { classifyV16 } from './lib/v16/public-gate.mjs';
import { PUBLIC_PRELAUNCH_HTML } from './lib/v16/public-html.mjs';
import { canPreviewLocally } from './lib/v32/local-preview.mjs';
import { shouldForwardStorefront } from './lib/v43/production-access.mjs';

function safeHeaders(response, { indexable = false } = {}) {
  // Keep private, restricted and preview responses out of search.
  if (!indexable) {
    response.headers.set(
      'X-Robots-Tag',
      'noindex, nofollow, noarchive'
    );
  }

  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  );
  response.headers.set('Cache-Control', 'no-store, max-age=0');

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
    return safeHeaders(NextResponse.next());
  }

  // Preserve existing production access policy.
  if (shouldForwardStorefront({
    pathname: request.nextUrl.pathname,
    method: request.method,
    hostname: request.nextUrl.hostname,
    production: process.env.NODE_ENV === 'production',
    publicUrl:
      process.env.V15_PUBLIC_URL ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      '',
  })) {
    const path =
      request.nextUrl.pathname.replace(/\/$/, '') || '/';

    const publicPage =
      ['/', '/shop', '/finder', '/guides', '/support']
        .includes(path) ||
      /^\/product\/[^/]+$/.test(path) ||
      /^\/category\/[^/]+$/.test(path);

    const indexable =
      request.nextUrl.hostname === 'www.birdelectronicsbd.com' &&
      ['GET', 'HEAD'].includes(request.method) &&
      publicPage;

    return safeHeaders(NextResponse.next(), { indexable });
  }

  const action = classifyV16({
    pathname: request.nextUrl.pathname,
    method: request.method,
    production: process.env.NODE_ENV === 'production',
  });

  if (
    process.env.NODE_ENV === 'production' &&
    request.nextUrl.pathname === '/launch'
  ) {
    return safeHeaders(
      new Response(PUBLIC_PRELAUNCH_HTML, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    );
  }

  if (action === 'continue') {
    if (request.nextUrl.pathname.startsWith('/_next/')) {
      return NextResponse.next();
    }
    return safeHeaders(NextResponse.next());
  }

  if (action === 'robots') {
    return safeHeaders(
      new Response('User-agent: *\nDisallow: /\n', {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    );
  }

  if (action === 'not_found') {
    return safeHeaders(
      new Response('Not found', {
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      })
    );
  }

  if (action === 'block') {
    return safeHeaders(
      new Response(JSON.stringify({
        ok: false,
        code: 'PRELAUNCH_ONLY',
        message: 'Ordering and data APIs are not public yet.',
      }), {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      })
    );
  }

  return safeHeaders(
    new Response(PUBLIC_PRELAUNCH_HTML, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    })
  );
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
};
