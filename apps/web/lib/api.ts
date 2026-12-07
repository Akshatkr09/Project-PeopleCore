const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4100/api/v1';
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('peoplecore_access_token') : null;
  const response = await fetch(`${API_URL}${path}`, { ...init, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers }, cache: 'no-store' });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.message || body?.detail || `Request failed (${response.status})`);
  return body as T;
}
export function saveSession(accessToken: string, refreshToken: string) { sessionStorage.setItem('peoplecore_access_token', accessToken); sessionStorage.setItem('peoplecore_refresh_token', refreshToken); }
export function clearSession() { sessionStorage.removeItem('peoplecore_access_token'); sessionStorage.removeItem('peoplecore_refresh_token'); }
