import { createSlice } from '@reduxjs/toolkit';

const settingsSlice = createSlice({
  name: 'settings',
  initialState: {
    supportEmail: 'support@advo360.in',
    emailSenderName: 'Advo360',
    smsSenderId: 'ADVSOS',
    grievanceOfficer: '',
    grievanceEmail: '',
    verificationSlaHours: 24,
    sosEscalationMinutes: 10,
    launchBarCouncils: 'Maharashtra & Goa',
    premiumYearly: 2499,
    premiumMonthly: '',
    samePriceAllPlatforms: true,
    dataRegion: 'AWS Mumbai (ap-south-1)',
  },
  reducers: {
    saveSettings(state, { payload }) {
      return { ...state, ...payload };
    },
  },
});

export const { saveSettings } = settingsSlice.actions;
export default settingsSlice.reducer;
