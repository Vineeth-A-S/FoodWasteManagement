import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { ENV } from "../../config/env";
import { apiRequest } from "../../services/apiClient";
import { getCurrentCoordinates } from "../../utils/geolocation";

export const locateCurrentUser = createAsyncThunk(
  "marketplace/locateUser",
  async (_, { rejectWithValue }) => {
    try {
      return await getCurrentCoordinates(
        "Location permission was denied. Allow location access in your browser to check food within 3 km."
      );
    } catch (err) {
      return rejectWithValue(
        err?.message ||
          "Your browser couldn't determine a location (common on desktops without GPS). Try allowing location or running on a phone."
      );
    }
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
      radius_km: ENV.DEFAULT_RADIUS_KM,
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
        const waNote = action.payload.donor_whatsapp
          ? ` Donor WhatsApp: ${action.payload.donor_whatsapp}.`
          : "";
        state.toast = `Reserved! Pickup code: ${action.payload.pickup_code}.${waNote} Address and contact details are ready below.`;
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
        state.toast = action.payload.donor_is_banned
          ? `Rating saved (${action.payload.my_rating.rating}/5). This donor's account has been banned (average ${action.payload.donor_rating}/5, below 2.5).`
          : action.payload.donor_is_risky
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
