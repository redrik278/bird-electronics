const DEFAULT_ASSET_BASE = 'https://br-odd-sun-aocr62y5.storage.c-2.ap-southeast-1.aws.neon.tech/assets';

/** Public Neon address for storefront images. The browser only displays this URL. */
export function assetUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = (process.env.NEXT_PUBLIC_ASSET_BASE_URL || DEFAULT_ASSET_BASE).replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
