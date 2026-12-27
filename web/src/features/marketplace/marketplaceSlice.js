import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../../services/apiClient";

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
  async ({ reservationId, packagingOk = true, handoverNotes = "" }) => {
    return await apiRequest(`/marketplace/reservations/${reservationId}/confirm/`, {
      method: "POST",
      body: JSON.stringify({ packaging_ok: packagingOk, handover_notes: handoverNotes }),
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
      category: "",
      route: "",
      module_source: "",
      alpha: 0.45,
      beta: 0.35,
      gamma: 0.2,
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
        state.toast =
          action.payload.status === "collected"
            ? `Thanks! ${action.payload.confirmed_weight_kg} kg of food saved.`
            : "Thanks for reporting — we paused this listing to keep everyone safe.";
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
