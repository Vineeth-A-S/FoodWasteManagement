import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../../services/apiClient";

export const fetchFridgeItems = createAsyncThunk(
  "smartFridge/fetchItems",
  async (statusFilter = "") => {
    const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
    return await apiRequest(`/smart-fridge/items/${query}`);
  }
);

export const fetchFridgeAlerts = createAsyncThunk("smartFridge/fetchAlerts", async () => {
  return await apiRequest("/smart-fridge/items/alerts/");
});

export const fetchFridgeNotifications = createAsyncThunk(
  "smartFridge/fetchNotifications",
  async () => {
    return await apiRequest("/smart-fridge/notifications/");
  }
);

export const markFridgeNotificationRead = createAsyncThunk(
  "smartFridge/markNotificationRead",
  async (notificationId) => {
    return await apiRequest(`/smart-fridge/notifications/${notificationId}/read/`, {
      method: "POST",
    });
  }
);

export const markAllFridgeNotificationsRead = createAsyncThunk(
  "smartFridge/markAllNotificationsRead",
  async () => {
    return await apiRequest("/smart-fridge/notifications/read-all/", {
      method: "POST",
    });
  }
);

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
    notifications: [],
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
      .addCase(fetchFridgeNotifications.fulfilled, (state, action) => {
        state.notifications = action.payload;
      })
      .addCase(markFridgeNotificationRead.fulfilled, (state, action) => {
        state.notifications = state.notifications.map((n) =>
          n.id === action.payload.id ? action.payload : n
        );
      })
      .addCase(markAllFridgeNotificationsRead.fulfilled, (state) => {
        state.notifications = state.notifications.map((n) => ({
          ...n,
          is_read: true,
        }));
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
        state.toast = `Saved ${action.payload.created_items.length} items to your fridge with purchase dates & reminders.`;
      })
      .addCase(confirmOcrDraft.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(addFridgeItemManual.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
        state.toast = `Added "${action.payload.name}" to your fridge.`;
      })
      .addCase(addFridgeItemManual.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(performFridgeAction.fulfilled, (state, action) => {
        const updated = action.payload.item || action.payload;
        state.items = state.items.map((it) => (it.id === updated.id ? updated : it));
        state.alerts = state.alerts.filter(
          (a) => !(a.id === updated.id && updated.status !== "monitoring")
        );
        if (updated.status !== "monitoring") {
          state.notifications = state.notifications.map((n) =>
            n.fridge_item === updated.id ? { ...n, is_read: true, item_status: updated.status } : n
          );
        }
        state.toast =
          action.payload.message || `Updated "${updated.name}" (${updated.status}).`;
      })
      .addCase(performFridgeAction.rejected, (state, action) => {
        state.error = action.error.message;
      })
      .addCase(purgeFridgeRecords.fulfilled, (state) => {
        state.items = [];
        state.alerts = [];
        state.notifications = [];
        state.activeDraft = null;
        state.toast = "All your fridge items and scan history have been cleared.";
      });
  },
});

export const { clearActiveDraft, clearFridgeMessages } = smartFridgeSlice.actions;
export default smartFridgeSlice.reducer;
