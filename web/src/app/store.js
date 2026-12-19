import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import marketplaceReducer from "../features/marketplace/marketplaceSlice";
import yellowTagReducer from "../features/yellowTag/yellowTagSlice";
import smartFridgeReducer from "../features/smartFridge/smartFridgeSlice";
import uiReducer from "./uiSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    marketplace: marketplaceReducer,
    yellowTag: yellowTagReducer,
    smartFridge: smartFridgeReducer,
    ui: uiReducer,
  },
});
