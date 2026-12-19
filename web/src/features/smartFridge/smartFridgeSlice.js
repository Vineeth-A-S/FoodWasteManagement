import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../../services/apiClient";

export const fetchFridgeItems = createAsyncThunk("smartFridge/fetchItems", async () => {
  return await apiRequest("/smart-fridge/items/");
});

export const fetchFridgeAlerts = createAsyncThunk("smartFridge/fetchAlerts", async () => {
  return await apiRequest("/smart-fridge/items/alerts/");
});

export const fetchShelfLifeReference = createAsyncThunk(
  "smartFridge/fetchReference",
  async () => {
    return await apiRequest("/smart-fridge/reference/");
  }
);

export const scanReceiptOcr = createAsyncThunk(
  "smartFridge/scanOcr",
  async ({ imageFile, rawText, sampleKey, source }) => {
    if (imageFile) {
      const form = new FormData();
      form.append("image", imageFile);
      if (rawText) form.append("raw_text", rawText);
      form.append("source", source || "receipt_upload");
      return await apiRequest("/smart-fridge/ocr-drafts/scan/", {
        method: "POST",
        body: form,
      });
    }
    return await apiRequest("/smart-fridge/ocr-drafts/scan/", {
      method: "POST",
      body: JSON.stringify({
        raw_text: rawText || "",
        sample_key: sampleKey || "",
        source: source || "text_paste",
      }),
    });
  }
);

export const confirmOcrDraft = createAsyncThunk(
  "smartFridge/confirmOcr",
  async ({ draftId, items }) => {
    return await apiRequest(`/smart-fridge/ocr-drafts/${draftId}/confirm/`, {
      method: "POST",
      body: JSON.stringify({ items }),
    });
  }
);

export const addFridgeItemManual = createAsyncThunk(
  "smartFridge/addManual",
  async (payload) => {
    return await apiRequest("/smart-fridge/items/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
);

export const performFridgeAction = createAsyncThunk(
  "smartFridge/itemAction",
  async ({ itemId, actionType, payload = {} }) => {
    return await apiRequest(`/smart-fridge/items/${itemId}/${actionType}/`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
);

export const purgeFridgeRecords = createAsyncThunk("smartFridge/purge", async () => {
  return await apiRequest("/smart-fridge/items/purge/", { method: "DELETE" });
});

const smartFridgeSlice = createSlice({
  name: "smartFridge",
  initialState: {
    items: [],
    alerts: [],
    reference: null,
    activeDraft: null,
    loading: false,
    scanning: false,
    error: null,
    toast: null,
  },
  reducers: {
    clearActiveDraft(state) {
      state.activeDraft = null;
    },
    clearFridgeMessages(state) {
      state.error = null;
      state.toast = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFridgeItems.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchFridgeItems.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchFridgeItems.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchFridgeAlerts.fulfilled, (state, action) => {
        state.alerts = action.payload;
      })
      .addCase(fetchShelfLifeReference.fulfilled, (state, action) => {
        state.reference = action.payload;
      })
      .addCase(scanReceiptOcr.pending, (state) => {
        state.scanning = true;
        state.error = null;
      })
      .addCase(scanReceiptOcr.fulfilled, (state, action) => {
        state.scanning = false;
        state.activeDraft = action.payload;
      })
      .addCase(scanReceiptOcr.rejected, (state, action) => {
        state.scanning = false;
        state.error = action.error.message;
      })
      .addCase(confirmOcrDraft.fulfilled, (state, action) => {
        state.activeDraft = null;
        state.items = [...action.payload.created_items, ...state.items];
        state.toast = `Confirmed ${action.payload.created_items.length} items with 48h reminder schedules.`;
      })
      .addCase(addFridgeItemManual.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
        state.toast = `Added "${action.payload.name}" to Smart-Fridge.`;
      })
      .addCase(performFridgeAction.fulfilled, (state, action) => {
        const updated = action.payload.item || action.payload;
        state.items = state.items.map((it) => (it.id === updated.id ? updated : it));
        state.alerts = state.alerts.filter(
          (a) => !(a.id === updated.id && updated.status !== "monitoring")
        );
        state.toast =
          action.payload.message || `Updated "${updated.name}" (${updated.status}).`;
      })
      .addCase(performFridgeAction.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(purgeFridgeRecords.fulfilled, (state) => {
        state.items = [];
        state.alerts = [];
        state.activeDraft = null;
        state.toast = "All personal Smart-Fridge & OCR records deleted.";
      });
  },
});

export const { clearActiveDraft, clearFridgeMessages } = smartFridgeSlice.actions;
export default smartFridgeSlice.reducer;
