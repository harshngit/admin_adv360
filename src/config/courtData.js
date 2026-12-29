/*
 * Court data (admin guide, module 17). Live case data comes from eCourts through eCourtsIndia, which
 * charges per call, so there is a daily budget. Money is paise.
 */

/** Editable settings, in the order the form shows them. null on save = back to the server default. */
export const SETTING_GROUPS = [
  {
    title: 'Daily spending',
    hint: 'How much the app may spend on paid court data each day (India time).',
    fields: [
      { key: 'dailyBudgetPaise', label: 'Daily budget', kind: 'money', min: 0, max: 100000000, help: 'When it runs out, paid court data pauses until midnight. Saved copies still show.' },
      { key: 'jobSharePct', label: 'Share for automatic checks', kind: 'number', unit: '%', min: 0, max: 100, help: 'Part of the budget kept for the app’s own background checks. The rest is for advocates tapping “Refresh”.' },
    ],
  },
  {
    title: 'Refreshing a case',
    hint: 'When an advocate taps “Refresh” on a case.',
    fields: [
      { key: 'refreshCooldownHours', label: 'Wait between refreshes', kind: 'number', unit: 'hours', min: 1, max: 168, help: 'After a case is refreshed, nobody can pay for another refresh of it for this long.' },
      { key: 'snapshotFreshHours', label: 'Saved data counts as fresh for', kind: 'number', unit: 'hours', min: 1, max: 720, help: 'Within this time the saved copy is used and nothing is charged.' },
    ],
  },
  {
    title: 'Automatic checks',
    hint: 'How often the app checks linked cases on its own. Checks happen more often near a hearing.',
    fields: [
      { key: 'syncHearingSoonDays', label: 'Hearing very soon: check every', kind: 'number', unit: 'days', min: 1, max: 30 },
      { key: 'syncWeekDays', label: 'Hearing within a week: check every', kind: 'number', unit: 'days', min: 1, max: 30 },
      { key: 'syncDefaultDays', label: 'Other open cases: check every', kind: 'number', unit: 'days', min: 1, max: 60 },
      { key: 'syncDisposedDays', label: 'Disposed cases: check every', kind: 'number', unit: 'days', min: 1, max: 120 },
      { key: 'disposedSyncMonths', label: 'Keep checking disposed cases for', kind: 'number', unit: 'months', min: 0, max: 24, help: '0 stops checking a case once it is disposed.' },
    ],
  },
  {
    title: 'Court orders',
    hint: 'Where the copy of a court order comes from.',
    fields: [
      {
        key: 'orderPdfSource',
        label: 'Order copy source',
        kind: 'select',
        options: [
          { value: 'order-md', label: 'order-md (the usual choice)' },
          { value: 'order', label: 'order' },
        ],
        help: 'Change only if the eCourtsIndia team advises it.',
      },
    ],
  },
];
export const SETTING_KEYS = SETTING_GROUPS.flatMap((g) => g.fields.map((f) => f.key));

export const PROVIDER_LABEL = {
  ecourtsindia: { label: 'On (eCourtsIndia)', tone: 'green' },
  log: { label: 'Test mode (no real calls)', tone: 'amber' },
  none: { label: 'Off', tone: 'slate' },
};
export const PRICE_TIER_LABEL = { payg: 'Pay per call', subscription: 'Subscription' };

/** eCourtsIndia endpoint names → plain words (unknown names are shown as they come). */
const ENDPOINT_LABEL = {
  case: 'Case details', 'case-status': 'Case status', cases: 'Case details', order: 'Order copy', 'order-md': 'Order copy',
  orders: 'Order copies', 'cause-list': 'Cause list', causelist: 'Cause list', search: 'Case search', fir: 'FIR copy',
  'court-directory': 'Court directory', complexes: 'Court directory', courtrooms: 'Courtrooms', judges: 'Judges',
};
export const endpointLabel = (e) => ENDPOINT_LABEL[e] || ENDPOINT_LABEL[String(e).split('/').filter(Boolean).pop()] || e;

export const TRIGGER_LABEL = { job: 'Automatic checks', user: 'Advocates (Refresh)', admin: 'Admins' };

/** Who decided which court a CNR code belongs to. */
export const MAPPING_SOURCE = {
  auto: { label: 'Matched automatically', short: 'Automatic', tone: 'blue' },
  advocate: { label: 'Picked by an advocate', short: 'Advocate', tone: 'amber' },
  admin: { label: 'Set by an admin', short: 'Admin', tone: 'green' },
};

export const STREAM_KIND = {
  gov: { label: 'Government site (.gov.in)', short: 'gov.in', tone: 'green' },
  nic: { label: 'NIC site (.nic.in)', short: 'nic.in', tone: 'green' },
  youtube: { label: 'Official YouTube channel', short: 'YouTube', tone: 'red' },
};

/** Same rule as the API: https on *.gov.in / *.nic.in, or YouTube (confirmed as official). */
export function streamUrlProblem(url, officialYoutube) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return 'Paste the full link, starting with https://';
  }
  if (u.protocol !== 'https:') return 'The link must start with https://';
  const host = u.hostname.toLowerCase();
  if (/(^|\.)gov\.in$/.test(host) || /(^|\.)nic\.in$/.test(host)) return null;
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return officialYoutube ? null : 'Tick the box to confirm this is the court’s official YouTube channel.';
  return 'Only official links are allowed: a .gov.in or .nic.in website, or the court’s official YouTube channel.';
}
export const isYoutube = (url) => /(^|\.)(youtube\.com|youtu\.be)(\/|$|:)/i.test(String(url).replace(/^https?:\/\//, ''));

export const COURT_DATA_ERRORS = {
  COURT_DIRECTORY_RUNNING: 'A full update is already running. Its progress is shown at the top.',
  COURT_DATA_NOT_ENABLED: 'Court data is switched off on the server, so this can’t run right now.',
  PROVIDER_ERROR: 'eCourts didn’t answer. Try again in a few minutes.',
  NOT_FOUND: 'Not found. It may have been removed. Refresh the page.',
  FORBIDDEN: 'Your role can’t do this. Ask a Super Admin.',
};
export const courtDataErrorMessage = (err) =>
  COURT_DATA_ERRORS[err?.code] || (err?.status === 502 ? COURT_DATA_ERRORS.PROVIDER_ERROR : null) || err?.message || 'Something went wrong. Please try again.';
