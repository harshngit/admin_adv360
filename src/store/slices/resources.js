import { createResourceSlice } from './createResourceSlice';
import * as data from '../../data/mockData';

// Pages the admin API does not cover yet. They run on local sample data.
const seeds = {
  sosAlerts: data.sosAlerts,
  cases: data.cases,
  reports: data.reports,
  barAssociations: data.barAssociations,
  limitationRules: data.limitationRules,
  bareActs: data.bareActs,
  subscriptions: data.subscriptions,
  templates: data.templates,
  integrations: data.integrations,
};

export const resourceSlices = Object.fromEntries(
  Object.entries(seeds).map(([key, items]) => [key, createResourceSlice(key, items)]),
);

export const resourceReducers = Object.fromEntries(
  Object.entries(resourceSlices).map(([key, slice]) => [key, slice.reducer]),
);

export const resourceActions = (key) => resourceSlices[key].actions;
