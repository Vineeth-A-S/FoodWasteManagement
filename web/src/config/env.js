function stripTrailingSlash(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

function normalizeApiBase(rawApiBase, rawBackendUrl) {
  const candidate = stripTrailingSlash(rawApiBase);
  if (candidate) {
    // Allow either "/api", "https://api.example.com/api", or "https://api.example.com"
    if (candidate === "/api" || candidate.endsWith("/api")) {
      return candidate;
    }
    return `${candidate}/api`;
  }
  const backend = stripTrailingSlash(rawBackendUrl);
  if (backend) {
    return `${backend}/api`;
  }
  return "/api";
}

function parseNumber(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export const ENV = {
  APP_NAME: import.meta.env.VITE_APP_NAME || "HarvestLoop",
  FRONTEND_URL: stripTrailingSlash(import.meta.env.VITE_FRONTEND_URL || ""),
  BACKEND_URL: stripTrailingSlash(import.meta.env.VITE_BACKEND_URL || ""),
  API_BASE_URL: normalizeApiBase(
    import.meta.env.VITE_API_BASE_URL,
    import.meta.env.VITE_BACKEND_URL
  ),
  DEFAULT_LAT: parseNumber(import.meta.env.VITE_DEFAULT_LAT, 12.9063),
  DEFAULT_LON: parseNumber(import.meta.env.VITE_DEFAULT_LON, 77.5857),
  DEFAULT_RADIUS_KM: parseNumber(import.meta.env.VITE_DEFAULT_RADIUS_KM, 3.0),
  NETWORK_GEO_URL: stripTrailingSlash(
    import.meta.env.VITE_NETWORK_GEO_URL ?? "https://get.geojs.io/v1/ip/geo.json"
  ),
};

/**
 * Resolve Django `/media/...` URLs against VITE_BACKEND_URL when frontend and
 * backend are hosted on different origins.
 */
export function resolveMediaUrl(url) {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  if (ENV.BACKEND_URL && url.startsWith("/")) {
    return `${ENV.BACKEND_URL}${url}`;
  }
  return url;
}
