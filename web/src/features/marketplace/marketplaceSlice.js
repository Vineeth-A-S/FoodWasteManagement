import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../../services/apiClient";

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
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch("https://get.geojs.io/v1/ip/geo.json", {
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

export const locateCurrentUser = createAsyncThunk(
  "marketplace/locateUser",
  async (_, { rejectWithValue }) => {
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      // 1. Try high-accuracy GPS (fast on phones)
      const high = await getBrowserPosition({
        enableHighAccuracy: true,
        timeout: 6000,
        maximumAge: 60000,
      });
      if (high.ok) return high;

      // Respect explicit permission denial — do not fall back to network IP
      if (high.code === 1 /* PERMISSION_DENIED */) {
        return rejectWithValue(
          "Location permission was denied. Allow location access in your browser to check food within 3 km."
        );
      }

      // 2. Fallback to standard/Wi-Fi browser location (much faster on laptops/desktops)
      const low = await getBrowserPosition({
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 300000,
      });
      if (low.ok) return low;

      if (low.code === 1 /* PERMISSION_DENIED */) {
        return rejectWithValue(
          "Location permission was denied. Allow location access in your browser to check food within 3 km."
        );
      }
    }

    // 3. Fallback to approximate network/IP location when browser GPS times out (e.g. Linux desktop)
    const approx = await getApproxNetworkLocation();
    if (approx) return approx;

    return rejectWithValue(
      "Your browser couldn't determine a location (common on desktops without GPS). Try allowing location or running on a phone."
    );
  }
);

export const fetchMarketplaceListings = createAsyncThunk(
  "marketplace/fetchListings",
  async (params = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") search.set(k, v);
    });
    return await apiRequest(`/marketplace/listings/?${search.toString()}`);
  }
);

export const reserveSurplusListing = createAsyncThunk(
  "marketplace/reserve",
  async ({ listingId, quantity, claimRoute }) => {
    return await apiRequest(`/marketplace/listings/${listingId}/reserve/`, {
      method: "POST",
      body: JSON.stringify({ quantity, claim_route: claimRoute }),
    });
  }
);

export const fetchReservations = createAsyncThunk(
  "marketplace/fetchReservations",
  async (scope = "all") => {
    return await apiRequest(`/marketplace/reservations/?scope=${scope}`);
  }
);

export const confirmReservationHandover = createAsyncThunk(
  "marketplace/confirmReservation",
  async ({
    reservationId,
    packagingOk = true,
    handoverNotes = "",
    rating = null,
    ratingComment = "",
  }) => {
    const body = { packaging_ok: packagingOk, handover_notes: handoverNotes };
    if (rating !== null && rating !== undefined) {
      body.rating = rating;
      body.rating_comment = ratingComment;
    }
    return await apiRequest(`/marketplace/reservations/${reservationId}/confirm/`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  }
);

export const rateDonationDonor = createAsyncThunk(
  "marketplace/rateDonor",
  async ({ reservationId, rating, comment = "" }) => {
    return await apiRequest(`/marketplace/reservations/${reservationId}/rate/`, {
      method: "POST",
      body: JSON.stringify({ rating, comment }),
    });
  }
);

export const cancelReservationOrder = createAsyncThunk(
  "marketplace/cancelReservation",
  async ({ reservationId, reason = "" }) => {
    return await apiRequest(`/marketplace/reservations/${reservationId}/cancel/`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  }
);

export const fetchImpactMetrics = createAsyncThunk("marketplace/fetchImpact", async () => {
  return await apiRequest("/marketplace/impact/");
});

export const fetchAlerts = createAsyncThunk("marketplace/fetchAlerts", async () => {
  return await apiRequest("/marketplace/alerts/");
});

export const acknowledgeAlert = createAsyncThunk(
  "marketplace/acknowledgeAlert",
  async (alertId) => {
    return await apiRequest(`/marketplace/alerts/${alertId}/acknowledge/`, {
      method: "POST",
    });
  }
);

const marketplaceSlice = createSlice({
  name: "marketplace",
  initialState: {
    listings: [],
    reservations: [],
    alerts: [],
    impact: null,
    filters: {
      radius_km: 3.0,
      all_distances: false,
      category: "",
      route: "",
      module_source: "",
      alpha: 0.45,
      beta: 0.35,
      gamma: 0.2,
    },
    userLocation: {
      lat: null,
      lon: null,
      accuracyMeters: null,
      areaLabel: null,
      source: "default", // "gps" | "network" | "account" | "default"
      status: "idle", // "idle" | "loading" | "granted" | "error"
      error: null,
    },
    loading: false,
    error: null,
    toast: null,
  },
  reducers: {
    setMarketplaceFilters(state, action) {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearMarketplaceMessages(state) {
      state.error = null;
      state.toast = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(locateCurrentUser.pending, (state) => {
        state.userLocation.status = "loading";
        state.userLocation.error = null;
      })
      .addCase(locateCurrentUser.fulfilled, (state, action) => {
        state.userLocation = {
          lat: action.payload.lat,
          lon: action.payload.lon,
          accuracyMeters: action.payload.accuracyMeters ?? null,
          areaLabel: action.payload.areaLabel ?? null,
          source: action.payload.source || "gps",
          status: "granted",
          error: null,
        };
      })
      .addCase(locateCurrentUser.rejected, (state, action) => {
        state.userLocation.status = "error";
        state.userLocation.error =
          action.payload || action.error.message || "Could not get your location.";
      })
      .addCase(fetchMarketplaceListings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMarketplaceListings.fulfilled, (state, action) => {
        state.loading = false;
        state.listings = action.payload;
      })
      .addCase(fetchMarketplaceListings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(reserveSurplusListing.fulfilled, (state, action) => {
        state.reservations.unshift(action.payload);
        state.toast = `Reserved! Your pickup code is ${action.payload.pickup_code}. Address unlocked in My Pickups.`;
      })
      .addCase(reserveSurplusListing.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(fetchReservations.fulfilled, (state, action) => {
        state.reservations = action.payload;
      })
      .addCase(confirmReservationHandover.fulfilled, (state, action) => {
        state.reservations = state.reservations.map((r) =>
          r.id === action.payload.id ? action.payload : r
        );
        const ratedNote = action.payload.my_rating
          ? ` Rated ${action.payload.my_rating.rating}/5 stars.`
          : "";
        state.toast =
          action.payload.status === "collected"
            ? `Thanks! ${action.payload.confirmed_weight_kg} kg of food saved.${ratedNote}`
            : "Thanks for reporting — we paused this listing to keep everyone safe.";
      })
      .addCase(confirmReservationHandover.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(rateDonationDonor.fulfilled, (state, action) => {
        state.reservations = state.reservations.map((r) =>
          r.id === action.payload.id ? action.payload : r
        );
        state.toast = action.payload.donor_is_risky
          ? `Rating saved (${action.payload.my_rating.rating}/5). This donor is now marked risky (avg ${action.payload.donor_rating}/5).`
          : `Thanks for rating! Donor average is now ${action.payload.donor_rating}/5 stars.`;
      })
      .addCase(rateDonationDonor.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(cancelReservationOrder.fulfilled, (state, action) => {
        state.reservations = state.reservations.map((r) =>
          r.id === action.payload.id ? action.payload : r
        );
        state.toast = action.payload.returned_to_pool
          ? "Pickup cancelled — made available to neighbors again."
          : "Pickup cancelled (too close to pickup time to relist).";
      })
      .addCase(fetchImpactMetrics.fulfilled, (state, action) => {
        state.impact = action.payload;
      })
      .addCase(fetchAlerts.fulfilled, (state, action) => {
        state.alerts = action.payload;
      })
      .addCase(acknowledgeAlert.fulfilled, (state, action) => {
        state.alerts = state.alerts.map((a) =>
          a.id === action.payload.id ? action.payload : a
        );
      });
  },
});

export const { setMarketplaceFilters, clearMarketplaceMessages } = marketplaceSlice.actions;
export default marketplaceSlice.reducer;
