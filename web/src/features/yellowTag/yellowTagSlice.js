import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../../services/apiClient";

export const fetchRetailerBundles = createAsyncThunk(
  "yellowTag/fetchBundles",
  async () => {
    return await apiRequest(
      "/marketplace/listings/?module_source=yellow_tag&include_closed=true&all_distances=true"
    );
  }
);

export const publishYellowTagBundle = createAsyncThunk(
  "yellowTag/publishBundle",
  async (payload) => {
    return await apiRequest("/marketplace/listings/", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        module_source: "yellow_tag",
        is_bundle: true,
      }),
    });
  }
);

export const pauseYellowTagBundle = createAsyncThunk(
  "yellowTag/pauseBundle",
  async ({ listingId, reason, markDamaged = false }) => {
    return await apiRequest(`/marketplace/listings/${listingId}/pause/`, {
      method: "POST",
      body: JSON.stringify({ reason, mark_damaged: markDamaged }),
    });
  }
);

export const resumeYellowTagBundle = createAsyncThunk(
  "yellowTag/resumeBundle",
  async (listingId) => {
    return await apiRequest(`/marketplace/listings/${listingId}/resume/`, {
      method: "POST",
    });
  }
);

export const extendBundleDeadlineAttempt = createAsyncThunk(
  "yellowTag/extendDeadline",
  async ({ listingId, newDeadline }) => {
    return await apiRequest(`/marketplace/listings/${listingId}/`, {
      method: "PATCH",
      body: JSON.stringify({ collection_deadline: newDeadline }),
    });
  }
);

const yellowTagSlice = createSlice({
  name: "yellowTag",
  initialState: {
    bundles: [],
    loading: false,
    error: null,
    toast: null,
  },
  reducers: {
    clearYellowTagMessages(state) {
      state.error = null;
      state.toast = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRetailerBundles.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchRetailerBundles.fulfilled, (state, action) => {
        state.loading = false;
        state.bundles = action.payload;
      })
      .addCase(fetchRetailerBundles.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(publishYellowTagBundle.fulfilled, (state, action) => {
        state.bundles.unshift(action.payload);
        state.toast =
          action.payload.platform_status === "paused"
            ? "Bundle saved as PAUSED: missing mandatory safety/storage field."
            : "Yellow Tag bundle published & geofenced alerts dispatched!";
      })
      .addCase(publishYellowTagBundle.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(pauseYellowTagBundle.fulfilled, (state, action) => {
        state.bundles = state.bundles.map((b) =>
          b.id === action.payload.id ? action.payload : b
        );
        state.toast = "Listing paused and alerts halted.";
      })
      .addCase(resumeYellowTagBundle.fulfilled, (state, action) => {
        state.bundles = state.bundles.map((b) =>
          b.id === action.payload.id ? action.payload : b
        );
        state.toast = "Listing verified and resumed.";
      })
      .addCase(resumeYellowTagBundle.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(extendBundleDeadlineAttempt.rejected, (state, action) => {
        state.error = action.error.message;
      });
  },
});

export const { clearYellowTagMessages } = yellowTagSlice.actions;
export default yellowTagSlice.reducer;
