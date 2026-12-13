import {NextRequest} from 'next/server';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {getStore} from '@netlify/blobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: {params: Promise<{filename: string}>}
) {
  const {filename} = await context.params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/.test(filename)) {
    return new Response('Not found', {status: 404});
  }

  const ext = filename.split('.').pop();
  const mime = ext === 'png' ? 'image/png'
    : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  let image: Blob | null = null;

  try {
    if (process.env.SITE_ID) {
      image = await getStore('bird-product-images').get(
        filename, {type: 'blob'}
      );
    } else {
      const bytes = await readFile(
        path.join(process.cwd(), 'public', 'uploads', 'bird-products', filename)
      );
      image = new Blob([new Uint8Array(bytes)], {type: mime});
    }
  } catch {
    return new Response('Image unavailable', {status: 503});
  }

  if (!image) {
    return new Response('Not found', {status: 404});
  }

  return new Response(image, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}