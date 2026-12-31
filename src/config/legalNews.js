/*
 * Legal news import (GNews). Every 2 hours the server makes 7 GNews calls (6 searches + 1 "nation" headlines),
 * keeps articles that pass the filter lists below, and publishes them at once.
 */

/** The filter lists, in the order the screen shows them. */
export const FILTER_LISTS = [
  {
    key: 'keywords', label: 'Keywords', required: true, max: 60,
    help: 'An article is kept when its title or summary has at least one of these (or a politics keyword). Plurals match too.',
    placeholder: 'e.g. bail',
  },
  {
    key: 'politicsKeywords', label: 'Politics keywords', max: 60,
    help: 'Also enough to keep an article, e.g. election, MLA, Parliament, cabinet, governor.',
    placeholder: 'e.g. lok sabha',
  },
  {
    key: 'blockedWords', label: 'Blocked words', max: 60,
    help: 'An article with any of these exact words or phrases is dropped. Whole words only: “affair” doesn’t block “Corporate Affairs”.',
    placeholder: 'e.g. cricket',
  },
  {
    key: 'allowedPhrases', label: 'Allowed phrases', max: 60,
    help: 'Exact phrases that are always allowed, even if they contain a blocked word.',
    placeholder: 'e.g. corporate affairs',
  },
  {
    key: 'trustedPublishers', label: 'Trusted publishers', max: 253,
    help: 'Website names checked first, so their copy wins when the same story comes from several sites.',
    placeholder: 'e.g. livelaw.in',
  },
];

/** Why imports stopped today, and what to do. */
export const STOP_REASON = {
  quota: { label: 'Daily GNews quota reached', todo: 'Nothing to do: imports start again at 5:30 am India time (midnight UTC).' },
  invalid_key: { label: 'GNews API key is invalid', todo: 'Put a valid key in the key file on the server and reload it (pm2).' },
  verify_email: { label: 'GNews account email not verified', todo: 'Verify the account email on gnews.io.' },
};

/** Reasons an article was dropped → plain words (unknown reasons are shown as they come). */
const DROP_REASON = {
  no_keyword: 'No keyword', noKeyword: 'No keyword', blocked_word: 'Blocked word', blockedWord: 'Blocked word',
  blocked_publisher: 'Blocked publisher', blockedPublisher: 'Blocked publisher', duplicate: 'Duplicate', too_old: 'Older than 72 hours',
  tooOld: 'Older than 72 hours', not_english: 'Not in English', notEnglish: 'Not in English', no_title: 'No title', missing_title: 'No title',
  no_source: 'No source', missing_source: 'No source', taken_down: 'Taken down earlier', takenDown: 'Taken down earlier',
};
export const dropReasonLabel = (r) => DROP_REASON[r] || String(r).replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, (c) => c.toUpperCase());

export const NEWS_ERRORS = {
  FORBIDDEN: 'Only a Super Admin can run an import.',
  NOT_FOUND: 'Not found. It may have been removed already.',
  ALREADY_TAKEN_DOWN: 'This news item is already taken down.',
};
export const newsErrorMessage = (err) =>
  (err?.status === 409 && !NEWS_ERRORS[err?.code] ? NEWS_ERRORS.ALREADY_TAKEN_DOWN : NEWS_ERRORS[err?.code]) || err?.message || 'Something went wrong. Please try again.';

/** "https://www.example.com/a/b" → "example.com" (how the server stores a blocked publisher). */
export const hostOf = (v) => {
  const s = String(v || '').trim();
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return s.toLowerCase();
  }
};
