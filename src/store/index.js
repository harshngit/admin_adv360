import { configureStore } from '@reduxjs/toolkit';
import uiReducer from './slices/uiSlice';
import authReducer, { fetchMe, sessionExpired } from './slices/authSlice';
import settingsReducer from './slices/settingsSlice';
import verificationsReducer from './slices/verificationsSlice';
import advocatesReducer from './slices/advocatesSlice';
import courtsReducer from './slices/courtsSlice';
import adminsReducer from './slices/adminsSlice';
import auditLogsReducer from './slices/auditSlice';
import usersReducer from './slices/usersSlice';
import notificationsReducer from './slices/notificationsSlice';
import limitationRulesReducer from './slices/limitationRulesSlice';
import reportsReducer from './slices/reportsSlice';
import careerJobsReducer from './slices/careerJobsSlice';
import sosReducer from './slices/sosSlice';
import legalUpdatesReducer from './slices/legalUpdatesSlice';
import backgroundJobsReducer from './slices/backgroundJobsSlice';
import plansReducer from './slices/plansSlice';
import couponsReducer from './slices/couponsSlice';
import paymentsReducer from './slices/paymentsSlice';
import { courtComplexesReducer, courtEstablishmentsReducer } from './slices/courtDataSlice';
import contactsReducer from './slices/contactSlice';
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
    admins: adminsReducer,
    auditLogs: auditLogsReducer,
    users: usersReducer,
    notifications: notificationsReducer,
    limitationRules: limitationRulesReducer,
    reports: reportsReducer,
    careerJobs: careerJobsReducer,
    sos: sosReducer,
    legalUpdates: legalUpdatesReducer,
    backgroundJobs: backgroundJobsReducer,
    plans: plansReducer,
    coupons: couponsReducer,
    payments: paymentsReducer,
    courtEstablishments: courtEstablishmentsReducer,
    courtComplexes: courtComplexesReducer,
    contacts: contactsReducer,
  },
});

setSessionExpiredHandler(() => store.dispatch(sessionExpired()));

// Refresh the cached profile on load so role changes take effect.
if (store.getState().auth.user) store.dispatch(fetchMe());
