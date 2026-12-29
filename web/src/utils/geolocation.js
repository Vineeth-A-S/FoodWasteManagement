import { ENV } from "../config/env";

const REVERSE_GEO_BASE_URL = "https://nominatim.openstreetmap.org/reverse";

function getBrowserPosition(options) {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          ok: true,
          lat: Number(pos.coords.latitude.toFixed(6)),
          lon: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
          source: "gps",
        }),
      (err) => resolve({ ok: false, code: err.code, message: err.message }),
      options
    );
  });
}

async function getApproxNetworkLocation() {
  if (!ENV.NETWORK_GEO_URL) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(ENV.NETWORK_GEO_URL, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const lat = Number(data.latitude);
    const lon = Number(data.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const label = [data.city, data.region].filter(Boolean).join(", ");
    return {
      ok: true,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      accuracyMeters: null,
      source: "network",
      areaLabel: label || null,
    };
  } catch {
    return null;
  }
}

/**
 * Find the user's current coordinates using high-accuracy GPS, then standard
 * browser/Wi-Fi location, then approximate IP location if GPS times out.
 * Respects explicit browser permission denial.
 */
export async function getCurrentCoordinates(deniedMessage) {
  const permissionMsg =
    deniedMessage ||
    "Location permission was denied. Allow location access in your browser to continue.";

  if (typeof navigator !== "undefined" && navigator.geolocation) {
    // 1. Try high-accuracy GPS (fast on phones)
    const high = await getBrowserPosition({
      enableHighAccuracy: true,
      timeout: 6000,
      maximumAge: 60000,
    });
    if (high.ok) return high;

    if (high.code === 1 /* PERMISSION_DENIED */) {
      throw new Error(permissionMsg);
    }

    // 2. Fallback to standard/Wi-Fi browser location (faster on laptops/desktops)
    const low = await getBrowserPosition({
      enableHighAccuracy: false,
      timeout: 8000,
      maximumAge: 300000,
    });
    if (low.ok) return low;

    if (low.code === 1 /* PERMISSION_DENIED */) {
      throw new Error(permissionMsg);
    }
  }

  // 3. Fallback to approximate network/IP location when browser GPS times out
  const approx = await getApproxNetworkLocation();
  if (approx) return approx;

  throw new Error(
    "Your browser couldn't determine a location (common on desktops without GPS). Try allowing location or typing your address manually."
  );
}

/**
 * Convert latitude/longitude into a readable street address and neighborhood.
 * Returns empty fields if the lookup service is unavailable.
 */
export async function reverseGeocode(lat, lon) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const url = `${REVERSE_GEO_BASE_URL}?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "Accept-Language": "en" },
    });
    clearTimeout(timer);
    if (!res.ok) return { address: "", neighborhood: "" };

    const data = await res.json();
    const addr = data?.address || {};
    const area =
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.residential ||
      addr.city_district ||
      addr.town ||
      addr.village ||
      "";
    const city = addr.city || addr.town || addr.village || addr.state_district || "";
    const neighborhood =
      area && city && area.toLowerCase() !== city.toLowerCase()
        ? `${area}, ${city}`
        : area || city || "";

    const rawAddress = typeof data?.display_name === "string" ? data.display_name.trim() : "";
    return {
      address: rawAddress.slice(0, 255),
      neighborhood: neighborhood.trim().slice(0, 120),
    };
  } catch {
    return { address: "", neighborhood: "" };
  }
}

/**
 * Locate the user and resolve a human-readable pickup address plus coordinates.
 */
export async function getCurrentLocationWithAddress() {
  const coords = await getCurrentCoordinates(
    "Location permission was denied. Allow location access in your browser to fill your pickup address."
  );
  const { address, neighborhood } = await reverseGeocode(coords.lat, coords.lon);

  const fallbackAddress = coords.areaLabel || `${coords.lat}, ${coords.lon}`;
  return {
    ...coords,
    address: (address || fallbackAddress).slice(0, 255),
    neighborhood: (neighborhood || coords.areaLabel || "").slice(0, 120),
    usedFallbackLabel: !address,
  };
}
