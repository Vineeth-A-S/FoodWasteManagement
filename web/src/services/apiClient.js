import { ENV } from "../config/env";

const API_BASE = ENV.API_BASE_URL;

function getStoredTokens() {
  try {
    const raw = localStorage.getItem("hl_auth");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(payload) {
  if (!payload) {
    localStorage.removeItem("hl_auth");
  } else {
    localStorage.setItem("hl_auth", JSON.stringify(payload));
  }
}

async function refreshAccessToken() {
  const stored = getStoredTokens();
  if (!stored?.refresh) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: stored.refresh }),
    });
    if (res.status === 403) {
      const data = await res.json().catch(() => null);
      if (data?.code === "account_banned" && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("hl:account-banned", { detail: data }));
      }
      return null;
    }
    if (!res.ok) return null;
    const data = await res.json();
    const updated = { ...stored, access: data.access };
    setStoredAuth(updated);
    return data.access;
  } catch {
    return null;
  }
}

export async function apiRequest(path, options = {}) {
  const stored = getStoredTokens();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  if (stored?.access) {
    headers.Authorization = `Bearer ${stored.access}`;
  }

  let response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && stored?.refresh && !options._retried) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      headers.Authorization = `Bearer ${newAccess}`;
      response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        _retried: true,
      });
    }
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (
    response.status === 403 &&
    typeof data === "object" &&
    data?.code === "account_banned" &&
    typeof window !== "undefined" &&
    !path.startsWith("/auth/login/")
  ) {
    window.dispatchEvent(new CustomEvent("hl:account-banned", { detail: data }));
  }

  if (!response.ok) {
    const msg =
      typeof data === "object" && data !== null
        ? data.detail ||
          Object.entries(data)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
            .join(" | ")
        : `Request failed (${response.status})`;
    const err = new Error(msg);
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}
