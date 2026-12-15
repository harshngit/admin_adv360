import { createSelector, createSlice } from '@reduxjs/toolkit';
import { apiThunk } from '../apiThunk';
import { adminApi } from '../../services/adminApi';
import { tokens } from '../../services/api';
import { normalizeAdmin, roleLabels } from '../../services/normalize';

/* Endpoints 1–5. Tokens live in services/api.js; the profile is cached here for instant reloads. */

export const ROLES = ['Super Admin', 'Verifier', 'Moderator'];
const SESSION_KEY = 'advo360_session';

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw && (tokens.access || tokens.refresh)) return JSON.parse(raw);
  } catch {
    /* storage blocked or corrupt */
  }
  return null;
}

function saveSession(user) {
  try {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage blocked: session lasts for this tab only */
  }
}

/** POST /auth/login → { accessToken, refreshToken, admin }. Falls back to GET /me for the profile. */
export const login = apiThunk('auth/login', async ({ email, password }) => {
  const res = await adminApi.login(email, password);
  tokens.set(res.accessToken, res.refreshToken);
  let user = normalizeAdmin(res.admin ?? res.profile ?? res.user ?? {});
  if (!user.roles.length) user = normalizeAdmin(await adminApi.me());
  saveSession(user);
  return user;
});

/** Refreshes the cached profile (roles may have changed since the last visit). */
export const fetchMe = apiThunk('auth/me', async () => {
  const user = normalizeAdmin(await adminApi.me());
  saveSession(user);
  return user;
});

/** Ends the server session; the local session is cleared even if that call fails. */
export const logout = apiThunk('auth/logout', async () => {
  const refreshToken = tokens.refresh;
  tokens.clear();
  saveSession(null);
  if (refreshToken) await adminApi.logout(refreshToken).catch(() => {});
  return null;
});

/**
 * Forgot password, step 1. Resolves with { resetToken, expiresAt }.
 * The token is kept only in the reset page's component state, never in Redux or storage.
 */
export const forgotPassword = apiThunk('auth/forgotPassword', async (email) => {
  const res = await adminApi.forgotPassword(email);
  return { resetToken: res.resetToken, expiresAt: res.expiresAt };
});

/** Step 2. On success every session ends, so the admin signs in again with the new password. */
export const resetPassword = apiThunk('auth/resetPassword', async ({ resetToken, newPassword }) => {
  await adminApi.resetPassword(resetToken, newPassword);
  return null;
});

export const changePassword = apiThunk('auth/changePassword', ({ currentPassword, newPassword }) =>
  adminApi.changePassword(currentPassword, newPassword),
);

const signedOut = (state) => {
  state.user = null;
  state.status = 'idle';
  state.error = null;
};

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: loadSession(), // { id, email, name, roles: ['super' | 'verifier' | 'moderator'] }
    status: 'idle', // idle | loading | failed
    error: null,
    notice: null,
  },
  reducers: {
    /** Called by the API client when the refresh token is rejected. */
    sessionExpired(state) {
      if (!state.user) return;
      saveSession(null);
      signedOut(state);
      state.notice = 'Your session has ended. Please sign in again.';
    },
    clearAuthMessages(state) {
      state.error = null;
      state.notice = null;
      if (state.status === 'failed') state.status = 'idle';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.status = 'loading';
        state.error = null;
        state.notice = null;
      })
      .addCase(login.fulfilled, (state, { payload }) => {
        state.status = 'idle';
        state.user = payload;
      })
      .addCase(login.rejected, (state, { payload }) => {
        state.status = 'failed';
        state.error =
          payload?.status === 401
            ? 'Incorrect email or password, or this network is not on the admin allow-list.'
            : payload?.status === 429
              ? 'Too many sign-in attempts. Wait a few minutes and try again.'
              : payload?.message || 'Could not sign in. Please try again.';
      })
      .addCase(fetchMe.fulfilled, (state, { payload }) => {
        if (state.user) state.user = payload;
      })
      .addCase(logout.pending, signedOut);
  },
});

export const { sessionExpired, clearAuthMessages } = authSlice.actions;
export default authSlice.reducer;

/* Selectors. Roles are exposed as UI labels ('Super Admin', 'Verifier', 'Moderator'). */
const selectUser = (s) => s.auth.user;
export const selectActualRoles = createSelector(selectUser, (u) => roleLabels(u?.roles));
export const selectRoles = selectActualRoles;
export const selectPrimaryRole = createSelector(
  selectRoles,
  (roles) => ROLES.find((r) => roles.includes(r)) || roles[0] || 'Admin',
);
export const selectIsSuper = createSelector(selectRoles, (roles) => roles.includes('Super Admin'));
