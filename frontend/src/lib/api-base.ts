/** Base URL of the FastAPI service. Empty means the storefront keeps its local routes. */
export function backendApiUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
}

export function apiUrl(path: string): string {
  const base = backendApiUrl();
  return base ? base + path : path;
}
