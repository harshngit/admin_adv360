import { createAsyncThunk } from '@reduxjs/toolkit';
import { toErrorPayload } from '../services/api';

/**
 * createAsyncThunk that turns API errors into a serialisable { status, code, message, fields } payload.
 * In components: dispatch(thunk(arg)).unwrap() resolves with the result or throws that payload.
 */
export const apiThunk = (type, fn, options) =>
  createAsyncThunk(
    type,
    async (arg, api) => {
      try {
        return await fn(arg, api);
      } catch (e) {
        return api.rejectWithValue(toErrorPayload(e));
      }
    },
    options,
  );

/** Field errors from a rejected payload, keyed by path: { reason: 'Write 10 to 500 characters.' } */
export const fieldErrors = (err) =>
  Object.fromEntries((err?.fields || []).map((f) => [f.path, f.message]));
