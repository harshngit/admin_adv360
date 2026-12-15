import { createSlice } from '@reduxjs/toolkit';

let toastId = 0;

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    sidebarCollapsed: false,
    mobileSidebarOpen: false,
    toasts: [],
  },
  reducers: {
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setMobileSidebar(state, { payload }) {
      state.mobileSidebarOpen = payload;
    },
    addToast: {
      reducer(state, { payload }) {
        state.toasts.push(payload);
      },
      prepare({ message, tone = 'success' }) {
        toastId += 1;
        return { payload: { id: toastId, message, tone } };
      },
    },
    removeToast(state, { payload }) {
      state.toasts = state.toasts.filter((t) => t.id !== payload);
    },
  },
});

export const { toggleSidebar, setMobileSidebar, addToast, removeToast } = uiSlice.actions;
export default uiSlice.reducer;
