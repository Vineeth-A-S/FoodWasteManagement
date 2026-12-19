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

export const loginUser = createAsyncThunk("auth/login", async (credentials) => {
  const data = await apiRequest("/auth/login/", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
  setStoredAuth(data);
  return data;
});

export const registerUser = createAsyncThunk("auth/register", async (payload) => {
  const data = await apiRequest("/auth/register/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setStoredAuth(data);
  return data;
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
    loading: false,
    error: null,
  },
  reducers: {
    logout(state) {
      state.user = null;
      state.access = null;
      state.refresh = null;
      state.error = null;
      setStoredAuth(null);
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    const handleAuthSuccess = (state, action) => {
      state.loading = false;
      state.user = action.payload.user;
      state.access = action.payload.access;
      state.refresh = action.payload.refresh;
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
      .addCase(loginUser.pending, handlePending)
      .addCase(loginUser.fulfilled, handleAuthSuccess)
      .addCase(loginUser.rejected, handleRejected)
      .addCase(registerUser.pending, handlePending)
      .addCase(registerUser.fulfilled, handleAuthSuccess)
      .addCase(registerUser.rejected, handleRejected)
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  },
});

export const { logout, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
