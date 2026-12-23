/*
 * Subscription plans (admin guide, module 22). Money is paise in the API (₹199 = 19900);
 * responses send it as a string, requests as a number.
 *
 * FEATURES mirrors the backend's entitlement catalog. The form is built only from this list:
 * a new feature needs a backend change first. SOS and Call 112 are never plan features.
 */

export const AUDIENCES = [
  { value: 'client', label: 'Clients', single: 'client', blurb: 'People looking for legal help' },
  { value: 'advocate', label: 'Advocates', single: 'advocate', blurb: 'Lawyers using the app for their practice' },
];

export const PERIODS = [
  { value: 'monthly', label: 'Every month', short: '/ month', blurb: 'Charged again each month' },
  { value: 'yearly', label: 'Every year', short: '/ year', blurb: 'Charged again each year' },
  { value: 'one_time', label: 'One-time payment', short: 'one time', blurb: 'Pay once, keep it with no end date' },
];
export const periodOf = (v) => PERIODS.find((p) => p.value === v) || PERIODS[0];

/**
 * noun: used in sentences ("20 consultation requests a month").
 * locked: the API refuses any value but this one.
 */
export const FEATURES = [
  {
    key: 'consultationRequestsPerMonth', audiences: ['client'], label: 'Consultation requests',
    noun: 'consultation requests', per: 'a month',
    help: 'How many times a client can ask a lawyer for a consultation. Starts again on the 1st of every month.',
  },
  {
    key: 'openRequestsPerMonth', audiences: ['client'], label: 'Open requests',
    noun: 'open requests', per: 'a month',
    help: 'Requests posted for any lawyer to pick up. Starts again on the 1st of every month.',
  },
  {
    key: 'activeCasesMax', audiences: ['advocate'], label: 'Active cases',
    noun: 'active cases', per: 'at a time',
    help: 'Cases the advocate can keep open at the same time. Closed or deleted cases free up space.',
  },
  {
    key: 'jobPostsPerMonth', audiences: ['advocate'], label: 'Job posts',
    noun: 'job posts', per: 'a month',
    help: 'Job listings the advocate can post. Deleted posts still count. Starts again on the 1st of every month.',
  },
  {
    key: 'proxyRequestsPerMonth', audiences: ['advocate'], label: 'Proxy requests',
    noun: 'proxy requests', per: 'a month',
    help: 'Requests for another advocate to appear on their behalf. Starts again on the 1st of every month.',
  },
  {
    key: 'storageMb', audiences: ['client', 'advocate'], label: 'Storage space',
    noun: 'MB of storage', per: '', unit: 'MB',
    help: 'Room for uploaded documents and files. 1,000 MB is about 1 GB.',
  },
  {
    key: 'creditsIncluded', audiences: ['advocate'], label: 'Credits included',
    noun: 'credits', per: '', locked: 0,
    help: 'Credits stay 0 until a lawyer confirms credits can be part of a plan.',
  },
];
export const featuresFor = (audience) => FEATURES.filter((f) => f.audiences.includes(audience));

export const MAX_LIMIT = 1_000_000;
export const MAX_PRICE_PAISE = 100_000_000;

/** Paise → "₹199" or "₹159.20". */
export function formatRupees(paise) {
  const r = Number(paise || 0) / 100;
  return `₹${r.toLocaleString('en-IN', { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** Plain sentence for one limit: null = unlimited, 0 = not included. */
export function describeLimit(feature, value) {
  if (value === null || value === undefined) return `Unlimited ${feature.noun.replace(/^MB of /, '')}`;
  if (value === 0) return `No ${feature.noun.replace(/^MB of /, '')}`;
  if (!Number.isFinite(value)) return ['…', feature.noun, feature.per].filter(Boolean).join(' '); // preview: not typed yet
  if (feature.unit === 'MB' && value >= 1000) {
    const gb = value / 1000;
    return `${gb.toLocaleString('en-IN', { maximumFractionDigits: 1 })} GB of storage`;
  }
  return [value.toLocaleString('en-IN'), feature.noun, feature.per].filter(Boolean).join(' ');
}

/** API plan → plan with a numeric price. */
export const normalizePlan = (p) => ({ ...p, pricePaise: Number(p.pricePaise ?? 0), entitlements: p.entitlements || {} });

/** Friendly text for the plan API's error codes. */
export const PLAN_ERRORS = {
  NOT_FOUND: 'This plan no longer exists. Refresh the page.',
  PLAN_ARCHIVED: "Archived plans can't be changed.",
  PLAN_FREE_LOCKED: 'The Free plan is always on and cannot be archived or hidden.',
  FORBIDDEN: 'Only a Super Admin can manage plans.',
};
export const planErrorMessage = (err) => PLAN_ERRORS[err?.code] || err?.message || 'Something went wrong. Please try again.';
