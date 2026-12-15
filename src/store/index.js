import { configureStore } from '@reduxjs/toolkit';
import uiReducer from './slices/uiSlice';
import authReducer, { fetchMe, sessionExpired } from './slices/authSlice';
import settingsReducer from './slices/settingsSlice';
import verificationsReducer from './slices/verificationsSlice';
import advocatesReducer from './slices/advocatesSlice';
import courtsReducer from './slices/courtsSlice';
import courtHolidaysReducer from './slices/holidaysSlice';
import adminsReducer from './slices/adminsSlice';
import auditLogsReducer from './slices/auditSlice';
import usersReducer from './slices/usersSlice';
import { resourceReducers } from './slices/resources';
import { setSessionExpiredHandler } from '../services/api';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    auth: authReducer,
    settings: settingsReducer,
    // Live admin API
    verifications: verificationsReducer,
    advocates: advocatesReducer,
    courts: courtsReducer,
    courtHolidays: courtHolidaysReducer,
    admins: adminsReducer,
    auditLogs: auditLogsReducer,
    users: usersReducer,
    // Sample-data pages (no API yet)
    ...resourceReducers,
  },
});

setSessionExpiredHandler(() => store.dispatch(sessionExpired()));

// Refresh the cached profile on load so role changes take effect.
if (store.getState().auth.user) store.dispatch(fetchMe());
