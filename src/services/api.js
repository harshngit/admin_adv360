// HTTP client for the Advo360 admin API.
// Set VITE_API_URL in .env, e.g. VITE_API_URL=https://api.advsos360.com/v1/admin
// Without it, requests go to an in-memory demo backend (services/mockServer.js).

import { mockRequest } from './mockServer';

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const HAS_API = Boolean(BASE_URL);

/** Error thrown for any non-2xx response. Mirrors the API's { error: { code, message, details } }. */
export class ApiError extends Error {
  constructor(status, body) {
    const err = body?.error ?? {};
    super(err.message || DEFAULT_MESSAGES[status] || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = err.code || null;
    this.fields = err.details?.fields || [];
  }
}

const DEFAULT_MESSAGES = {
  0: 'Could not reach the server. Check your connection.',
  401: 'You are not signed in, or this network is not on the admin allow-list.',
  403: 'Your role does not allow this action.',
  404: 'Not found.',
  409: 'This conflicts with the current state. Refresh and try again.',
  422: 'This request was already sent with different details.',
  429: 'Too many requests. Wait a moment and try again.',
};

/** Serialisable form of an error, for rejectWithValue. */
export const toErrorPayload = (e) => ({
  status: e?.status ?? 0,
  code: e?.code ?? null,
  message: e?.message || DEFAULT_MESSAGES[0],
  fields: e?.fields ?? [],
});

/* ------------------------------ Tokens ------------------------------ */

const ACCESS_KEY = 'advo360_token';
const REFRESH_KEY = 'advo360_refresh';
const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      if (v) localStorage.setItem(k, v);
      else localStorage.removeItem(k);
    } catch {
      /* storage blocked */
    }
  },
};

export const tokens = {
  get access() {
    return store.get(ACCESS_KEY);
  },
  get refresh() {
    return store.get(REFRESH_KEY);
  },
  set(access, refresh) {
    store.set(ACCESS_KEY, access);
    if (refresh !== undefined) store.set(REFRESH_KEY, refresh);
  },
  clear() {
    store.set(ACCESS_KEY, null);
    store.set(REFRESH_KEY, null);
  },
};

let onSessionExpired = () => {};
/** The store registers this so a dead session signs the admin out. */
export const setSessionExpiredHandler = (fn) => {
  onSessionExpired = fn;
};

/* ------------------------------ Requests ------------------------------ */

const newIdempotencyKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function buildQuery(query) {
  if (!query) return '';
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.append(k, String(v));
  });
  const s = params.toString();
  return s ? `?${s}` : '';
}

/** raw: resolve with the response text instead of parsed JSON (e.g. CSV downloads). */
async function send(path, { method = 'GET', body, query, auth = true, idempotent = false, raw = false }) {
  const headers = {};
  if (auth && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;
  if (idempotent) headers['Idempotency-Key'] = newIdempotencyKey();

  if (!HAS_API) return mockRequest(method, path, { body, query, headers, ApiError });

  let payload;
  if (typeof body === 'string') {
    headers['Content-Type'] = 'text/csv';
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}${buildQuery(query)}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, null);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  if (raw && res.ok) return text;
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// One refresh at a time; parallel 401s wait on the same promise. The refresh token rotates.
let refreshing = null;
function refreshTokens() {
  if (!refreshing) {
    refreshing = send('/auth/refresh', { method: 'POST', body: { refreshToken: tokens.refresh }, auth: false })
      .then((res) => tokens.set(res.accessToken, res.refreshToken ?? tokens.refresh))
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function request(path, opts = {}) {
  try {
    return await send(path, opts);
  } catch (e) {
    if (e.status !== 401 || opts.auth === false) throw e;
    if (tokens.refresh) {
      try {
        await refreshTokens();
      } catch {
        tokens.clear();
        onSessionExpired();
        throw e;
      }
      return send(path, opts);
    }
    tokens.clear();
    onSessionExpired();
    throw e;
  }
}

export const api = {
  get: (path, query, opts) => request(path, { ...opts, query }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => request(path, { ...opts, method: 'PATCH', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  delete: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
};
