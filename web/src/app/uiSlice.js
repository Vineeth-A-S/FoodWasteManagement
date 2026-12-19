import { createSlice } from "@reduxjs/toolkit";

const uiSlice = createSlice({
  name: "ui",
  initialState: {
    lowBandwidth: false,
    highContrast: false,
  },
  reducers: {
    toggleLowBandwidth(state) {
      state.lowBandwidth = !state.lowBandwidth;
    },
    toggleHighContrast(state) {
      state.highContrast = !state.highContrast;
    },
  },
});

export const { toggleLowBandwidth, toggleHighContrast } = uiSlice.actions;
export default uiSlice.reducer;
