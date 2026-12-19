const API_BASE = "/api";

interface CacheEntry {
  data: any;
  ts: number;
}

const MEMORY_CACHE = new Map<string, CacheEntry>();
const INFLIGHT = new Map<string, Promise<any>>();
const DEFAULT_TTL_MS = 30_000;

export function getStoredToken(): string | null {
  return localStorage.getItem("nc_token");
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem("nc_token", token);
  } else {
    localStorage.removeItem("nc_token");
    localStorage.removeItem("nc_user");
  }
  MEMORY_CACHE.clear();
}

export function getStoredUser<T = any>(): T | null {
  try {
    const raw = localStorage.getItem("nc_user");
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: any | null) {
  try {
    if (user) {
      localStorage.setItem("nc_user", JSON.stringify(user));
    } else {
      localStorage.removeItem("nc_user");
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getCachedData<T = any>(path: string): T | null {
  const entry = MEMORY_CACHE.get(path);
  return entry ? (entry.data as T) : null;
}

export function invalidateCache(prefix?: string) {
  if (!prefix) {
    MEMORY_CACHE.clear();
    return;
  }
  for (const key of Array.from(MEMORY_CACHE.keys())) {
    if (key.startsWith(prefix)) {
      MEMORY_CACHE.delete(key);
    }
  }
}

export async function prefetchApi(path: string): Promise<void> {
  const existing = MEMORY_CACHE.get(path);
  if (existing && Date.now() - existing.ts < DEFAULT_TTL_MS) return;
  try {
    await apiRequest(path);
  } catch {}
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const token = getStoredToken();
  const cacheKey = `${token ? "auth" : "anon"}:${path}`;

  if (method === "GET" && INFLIGHT.has(cacheKey)) {
    return INFLIGHT.get(cacheKey)!;
  }

  const exec = async (): Promise<T> => {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string> | undefined),
    };
    if (!(options.body instanceof FormData)) {
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
    }
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    const text = await res.text();
    let data: any = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }

    if (!res.ok) {
      const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
        status?: number;
        data?: any;
      };
      err.status = res.status;
      err.data = data;
      throw err;
    }

    if (method === "GET") {
      MEMORY_CACHE.set(path, { data, ts: Date.now() });
    } else {
      // Clear stale read cache after mutations
      MEMORY_CACHE.clear();
    }

    return data as T;
  };

  if (method === "GET") {
    const promise = exec().finally(() => INFLIGHT.delete(cacheKey));
    INFLIGHT.set(cacheKey, promise);
    return promise;
  }

  return exec();
}
