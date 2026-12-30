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
 * group: everyday | court (eCourtsIndia data, paid per call). price: what one paid use costs us.
 * locked: the API refuses any value but this one.
 * blankOff: blank (null) means OFF for this key, not unlimited, so it has no "Unlimited" choice.
 * "Monthly" keys start again on the 1st (UTC); "total" keys count what the user has now.
 */
export const FEATURES = [
  // Client
  {
    key: 'consultationRequestsPerMonth', audiences: ['client'], group: 'everyday', label: 'Consultation requests',
    noun: 'consultation requests', per: 'a month',
    help: 'How many times a client can ask a lawyer for a consultation. Starts again on the 1st of every month.',
  },
  {
    key: 'openRequestsPerMonth', audiences: ['client'], group: 'everyday', label: 'Open requests',
    noun: 'open requests', per: 'a month',
    help: 'Legal needs posted for nearby advocates to pick up. Each one alerts many advocates. Starts again on the 1st of every month.',
  },
  // Advocate: everyday
  {
    key: 'activeCasesMax', audiences: ['advocate'], group: 'everyday', label: 'Active cases',
    noun: 'active cases', per: 'at a time',
    help: 'Cases the advocate can keep open at the same time. Closed or deleted cases free up space.',
  },
  {
    key: 'jobPostsPerMonth', audiences: ['advocate'], group: 'everyday', label: 'Job posts',
    noun: 'job posts', per: 'a month',
    help: 'Job listings the advocate can post. Deleted posts still count. Starts again on the 1st of every month.',
  },
  {
    key: 'proxyRequestsPerMonth', audiences: ['advocate'], group: 'everyday', label: 'Proxy requests',
    noun: 'proxy requests', per: 'a month',
    help: 'Requests for another advocate to appear on their behalf. Starts again on the 1st of every month.',
  },
  {
    key: 'videoPostsPerMonth', audiences: ['advocate'], group: 'everyday', label: 'Video posts in the feed',
    noun: 'video posts', per: 'a month', blankOff: true,
    help: 'Videos up to 50 MB each. They fill the disk and use bandwidth every time they play. Starts again on the 1st of every month.',
  },
  {
    key: 'storageMb', audiences: ['client', 'advocate'], group: 'everyday', label: 'Storage space',
    noun: 'MB of storage', per: '', unit: 'MB',
    help: 'Room for documents, chat files, voice notes and photos (and feed media for advocates). 1,000 MB is about 1 GB.',
  },
  {
    key: 'creditsIncluded', audiences: ['advocate'], group: 'everyday', label: 'Credits included',
    noun: 'credits', per: '', locked: 0,
    help: 'Credits stay 0 until a lawyer confirms credits can be part of a plan.',
  },
  // Advocate: court data (eCourtsIndia charges per call; answers already saved on our server are free)
  {
    key: 'linkedCourtCasesMax', audiences: ['advocate'], group: 'court', label: 'Cases linked to court data',
    noun: 'linked court cases', per: 'at a time', price: '₹1.50 each, plus automatic checks',
    help: 'Cases linked by CNR to live court data. Each linked case keeps costing a little every month (daily hearing checks and sync), so this also controls the automatic jobs.',
  },
  {
    key: 'courtRefreshesPerMonth', audiences: ['advocate'], group: 'court', label: 'Refresh from court',
    noun: 'court refreshes', per: 'a month', price: '₹1.65 each',
    help: '“Refresh from court” on a case. Easy to tap many times, so it adds up fast.',
  },
  {
    key: 'courtCaseSearchesPerMonth', audiences: ['advocate'], group: 'court', label: 'Court case searches',
    noun: 'court case searches', per: 'a month', price: '₹0.60 each',
    help: 'Searching eCourts for a case. Charged even when nothing is found.',
  },
  {
    key: 'courtOrderDownloadsPerMonth', audiences: ['advocate'], group: 'court', label: 'Certified order PDFs',
    noun: 'order PDFs', per: 'a month', price: '₹5.25 each',
    help: 'Downloading a certified copy of a court order.',
  },
  {
    key: 'actSectionLookupsPerMonth', audiences: ['advocate'], group: 'court', label: 'Acts and sections',
    noun: 'act and section lookups', per: 'a month', price: '₹0.15 – ₹0.60 each',
    help: 'Searching acts, reading section text and IPC ↔ BNS conversion. Small price, but many lookups add up.',
  },
  {
    key: 'orderAiSummariesPerMonth', audiences: ['advocate'], group: 'court', label: 'AI order summaries',
    noun: 'AI order summaries', per: 'a month', price: '₹7.50 each', blankOff: true,
    help: 'An AI summary of a court order: the most costly feature. Best kept for paid plans (e.g. 10 a month).',
  },
  {
    key: 'firPdfDownloadsPerMonth', audiences: ['advocate'], group: 'court', label: 'FIR PDF copies',
    noun: 'FIR PDF copies', per: 'a month', price: '₹5.00 each', blankOff: true,
    help: 'Downloading a copy of an FIR. Costly, so best kept for paid plans (e.g. 5 a month).',
  },
];
export const featuresFor = (audience) => FEATURES.filter((f) => f.audiences.includes(audience));

export const FEATURE_GROUPS = [
  { value: 'everyday', label: 'Everyday features', hint: null },
  {
    value: 'court',
    label: 'Court data (costs us money per use)',
    hint: 'eCourtsIndia charges for each of these. Only paid calls count: answers already saved on our server are free. The shared budget is ₹33 a day for everyone.',
  },
];

/** Suggested limits for the two Free plans (PAID_FEATURES_PLAN_LIMITS guide). */
export const SUGGESTED_FREE = {
  client: { consultationRequestsPerMonth: 5, openRequestsPerMonth: 3, storageMb: 500 },
  advocate: {
    storageMb: 2048, videoPostsPerMonth: 2, activeCasesMax: 50, jobPostsPerMonth: 2, proxyRequestsPerMonth: 10, creditsIncluded: 0,
    linkedCourtCasesMax: 5, courtRefreshesPerMonth: 10, courtCaseSearchesPerMonth: 5, courtOrderDownloadsPerMonth: 2,
    actSectionLookupsPerMonth: 20, orderAiSummariesPerMonth: 0, firPdfDownloadsPerMonth: 0,
  },
};

export const MAX_LIMIT = 1_000_000;
export const MAX_PRICE_PAISE = 100_000_000;

/** Paise → "₹199" or "₹159.20". */
export function formatRupees(paise) {
  const r = Number(paise || 0) / 100;
  return `₹${r.toLocaleString('en-IN', { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** Whether a limit means "not included" (0, or blank on a blank-means-off key). */
export const isOff = (feature, value) => value === 0 || (feature.blankOff && (value === null || value === undefined));

/** Plain sentence for one limit: null = unlimited (off for blankOff keys), 0 = not included. */
export function describeLimit(feature, value) {
  if (isOff(feature, value)) return `No ${feature.noun.replace(/^MB of /, '')}`;
  if (value === null || value === undefined) return `Unlimited ${feature.noun.replace(/^MB of /, '')}`;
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
