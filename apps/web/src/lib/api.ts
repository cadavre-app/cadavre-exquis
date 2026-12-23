/**
 * Small fetch wrapper for the JSON API. Adds the CSRF header and turns error
 * responses into ApiError with the server's error code.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public data: Record<string, unknown>,
  ) {
    super(code);
  }
}

/** Offset between server and device clock in ms (server = device + offset). */
let serverOffset = 0;

export function serverNow(): number {
  return Date.now() + serverOffset;
}

export function syncServerTime(serverIso: string | undefined): void {
  if (!serverIso) return;
  const t = new Date(serverIso).getTime();
  if (!Number.isNaN(t)) serverOffset = t - Date.now();
}

async function request<T>(method: string, url: string, body?: unknown, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(method !== 'GET' ? { 'x-ce': '1' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : method !== 'GET' ? undefined : undefined,
    ...init,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new ApiError(res.status, (data && data.error) || 'http_' + res.status, data ?? {});
  }
  if (data && typeof data === 'object' && 'serverNow' in data) syncServerTime(data.serverNow as string);
  return data as T;
}

export const api = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body: unknown = {}) => request<T>('POST', url, body),
  put: <T>(url: string, body: unknown) => request<T>('PUT', url, body),
  patch: <T>(url: string, body: unknown) => request<T>('PATCH', url, body),
  del: <T>(url: string) => request<T>('DELETE', url),
  /** Fire-and-forget request that survives page unload (pause on leaving the app). */
  beacon: (url: string, body: unknown = {}) =>
    fetch(url, {
      method: 'POST',
      keepalive: true,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-ce': '1' },
      body: JSON.stringify(body),
    }).catch(() => undefined),
};

export function isApiError(err: unknown, code?: string): err is ApiError {
  return err instanceof ApiError && (code === undefined || err.code === code);
}
