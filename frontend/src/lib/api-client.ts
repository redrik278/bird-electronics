'use client';

import { apiUrl } from './api-base';

const ACCESS = 'bird.accessToken';
const REFRESH = 'bird.refreshToken';

type SessionBody = { accessToken?: string; refreshToken?: string };

export function saveSession(body: SessionBody) {
  if (body.accessToken) sessionStorage.setItem(ACCESS, body.accessToken);
  if (body.refreshToken) sessionStorage.setItem(REFRESH, body.refreshToken);
}

export function clearSession() {
  sessionStorage.removeItem(ACCESS);
  sessionStorage.removeItem(REFRESH);
}

export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = sessionStorage.getItem(ACCESS);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const first = await fetch(apiUrl(path), { ...init, headers, cache: 'no-store' });
  if (first.status !== 401 || path === '/api/auth/refresh' || path === '/api/auth/login' || path === '/api/auth/register') return first;
  const refresh = sessionStorage.getItem(REFRESH);
  if (!refresh) return first;
  const renewed = await fetch(apiUrl('/api/auth/refresh'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: refresh }),
    cache: 'no-store',
  });
  if (!renewed.ok) {
    clearSession();
    return first;
  }
  const json = (await renewed.json()) as SessionBody;
  saveSession(json);
  if (json.accessToken) headers.set('Authorization', `Bearer ${json.accessToken}`);
  return fetch(apiUrl(path), { ...init, headers, cache: 'no-store' });
}
