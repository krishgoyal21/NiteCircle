const ENV_API_BASE = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

export function getApiBase(): string {
  const custom = (localStorage.getItem("ng_admin_api_base") || "").trim().replace(/\/+$/, "");
  if (custom) return custom.endsWith("/api") ? custom : `${custom}/api`;
  if (ENV_API_BASE) return ENV_API_BASE.endsWith("/api") ? ENV_API_BASE : `${ENV_API_BASE}/api`;
  return "/api";
}

export function setCustomApiBase(url: string) {
  const cleaned = url.trim().replace(/\/+$/, "");
  if (cleaned) localStorage.setItem("ng_admin_api_base", cleaned);
  else localStorage.removeItem("ng_admin_api_base");
}

export function getAdminToken(): string | null {
  return localStorage.getItem("ng_admin_token");
}

export function setAdminToken(token: string | null) {
  if (token) {
    localStorage.setItem("ng_admin_token", token);
  } else {
    localStorage.removeItem("ng_admin_token");
    localStorage.removeItem("ng_admin_user");
  }
}

export function getStoredAdminUser<T = any>(): T | null {
  try {
    const raw = localStorage.getItem("ng_admin_user");
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setStoredAdminUser(user: any | null) {
  try {
    if (user) localStorage.setItem("ng_admin_user", JSON.stringify(user));
    else localStorage.removeItem("ng_admin_user");
  } catch {}
}

export async function adminRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${getApiBase()}${path}`, { ...options, headers });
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
    };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function downloadAdminFile(path: string, fallbackFilename: string) {
  const token = getAdminToken();
  const res = await fetch(`${getApiBase()}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fallbackFilename;
  a.click();
  URL.revokeObjectURL(url);
}
