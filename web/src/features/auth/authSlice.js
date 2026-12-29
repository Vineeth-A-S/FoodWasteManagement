import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest, setStoredAuth } from "../../services/apiClient";

const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem("hl_auth") || "null");
  } catch {
    return null;
  }
})();

export const fetchDemoAccounts = createAsyncThunk("auth/fetchDemoAccounts", async () => {
  return await apiRequest("/auth/demo/");
});

export const demoLogin = createAsyncThunk("auth/demoLogin", async (username) => {
  const data = await apiRequest("/auth/demo/", {
    method: "POST",
    body: JSON.stringify({ username }),
  });
  setStoredAuth(data);
  return data;
});

export const loginUser = createAsyncThunk(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    try {
      const data = await apiRequest("/auth/login/", {
        method: "POST",
        body: JSON.stringify(credentials),
      });
      setStoredAuth(data);
      return data;
    } catch (err) {
      return rejectWithValue({
        message: err.message,
        data: err.data || null,
        status: err.status || null,
      });
    }
  }
);

export const registerUser = createAsyncThunk("auth/register", async (payload) => {
  const data = await apiRequest("/auth/register/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setStoredAuth(data);
  return data;
});

export const fetchCurrentUser = createAsyncThunk("auth/fetchMe", async () => {
  const user = await apiRequest("/auth/me/");
  const current = JSON.parse(localStorage.getItem("hl_auth") || "null");
  if (current) {
    setStoredAuth({ ...current, user });
  }
  return user;
});

export const fetchMyRatings = createAsyncThunk("auth/fetchMyRatings", async () => {
  return await apiRequest("/auth/me/ratings/");
});

export const updateProfile = createAsyncThunk("auth/updateProfile", async (payload) => {
  const user = await apiRequest("/auth/me/", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  const current = JSON.parse(localStorage.getItem("hl_auth") || "null");
  if (current) {
    setStoredAuth({ ...current, user });
  }
  return user;
});

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: saved?.user || null,
    access: saved?.access || null,
    refresh: saved?.refresh || null,
    demoAccounts: [],
    myRatings: null,
    ratingsLoading: false,
    ratingsError: null,
    bannedInfo: saved?.user?.is_banned
      ? {
          detail: saved.user.ban_reason || "Your account has been banned.",
          average_rating: saved.user.average_rating,
          rating_count: saved.user.rating_count,
        }
      : null,
    loading: false,
    error: null,
  },
  reducers: {
    logout(state) {
      state.user = null;
      state.access = null;
      state.refresh = null;
      state.myRatings = null;
      state.ratingsError = null;
      state.bannedInfo = null;
      state.error = null;
      setStoredAuth(null);
    },
    setBanned(state, action) {
      state.bannedInfo = action.payload;
      if (state.user) {
        state.user = {
          ...state.user,
          is_banned: true,
          ban_reason: action.payload?.ban_reason || action.payload?.detail || "",
          average_rating: action.payload?.average_rating ?? state.user.average_rating,
          rating_count: action.payload?.rating_count ?? state.user.rating_count,
        };
      }
      state.access = null;
      state.refresh = null;
      setStoredAuth(null);
    },
    clearAuthError(state) {
      state.error = null;
    },
    clearBanned(state) {
      state.bannedInfo = null;
    },
  },
  extraReducers: (builder) => {
    const handleAuthSuccess = (state, action) => {
      state.loading = false;
      state.user = action.payload.user;
      state.access = action.payload.access;
      state.refresh = action.payload.refresh;
      state.bannedInfo = null;
      state.error = null;
    };
    const handlePending = (state) => {
      state.loading = true;
      state.error = null;
    };
    const handleRejected = (state, action) => {
      state.loading = false;
      state.error = action.error.message;
    };

    builder
      .addCase(fetchDemoAccounts.fulfilled, (state, action) => {
        state.demoAccounts = action.payload;
      })
      .addCase(demoLogin.pending, handlePending)
      .addCase(demoLogin.fulfilled, handleAuthSuccess)
      .addCase(demoLogin.rejected, handleRejected)
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.bannedInfo = null;
      })
      .addCase(loginUser.fulfilled, handleAuthSuccess)
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        const payloadData = action.payload?.data;
        if (payloadData?.code === "account_banned") {
          state.bannedInfo = payloadData;
          state.error = payloadData.detail;
        } else {
          state.error = action.payload?.message || action.error.message;
        }
      })
      .addCase(registerUser.pending, handlePending)
      .addCase(registerUser.fulfilled, handleAuthSuccess)
      .addCase(registerUser.rejected, handleRejected)
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(fetchMyRatings.pending, (state) => {
        state.ratingsLoading = true;
        state.ratingsError = null;
      })
      .addCase(fetchMyRatings.fulfilled, (state, action) => {
        state.ratingsLoading = false;
        state.myRatings = action.payload;
      })
      .addCase(fetchMyRatings.rejected, (state, action) => {
        state.ratingsLoading = false;
        state.ratingsError = action.error.message;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  },
});

export const { logout, setBanned, clearAuthError, clearBanned } = authSlice.actions;
export default authSlice.reducer;
