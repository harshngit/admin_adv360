/*
 * Website: contact-form messages and legal pages (terms, privacy policy, …) shown on the public site.
 */

export const CONTACT_STATUS = {
  new: { label: 'New', tone: 'blue', help: 'Not looked at yet' },
  read: { label: 'Read', tone: 'slate', help: 'Seen, no reply yet' },
  replied: { label: 'Replied', tone: 'green', help: 'We got back to them' },
  spam: { label: 'Spam', tone: 'red', help: 'Junk; deleted automatically after 30 days' },
};
export const CONTACT_STATUSES = ['new', 'read', 'replied', 'spam'];
export const SENDER_TYPE = { advocate: 'Advocate', client: 'Client', other: 'Law firm or other' };
export const NOTE_MAX = 2000;

/** Legal pages: lowercase letters, digits and single hyphens, ≤ 80. Content Markdown ≤ 100,000, no HTML, https / mailto links only. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const LEGAL_CONTENT_MAX = 100000;
export const LEGAL_TITLE_MAX = 200;

/** "Cookie Policy!" → "cookie-policy" */
export const slugFromTitle = (t) =>
  t.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');

/** Problems with Markdown content, or null. */
export function legalContentProblem(md) {
  if (md.length > LEGAL_CONTENT_MAX) return 'The page is longer than 100,000 characters.';
  if (/<[a-z!/][^>]*>/i.test(md)) return 'Markdown only: remove the HTML tags.';
  if (/\]\((?!https:\/\/|mailto:)[^)]*\)/.test(md)) return 'Every link must start with https:// or mailto:';
  return null;
}

export const WEBSITE_ERRORS = {
  SLUG_TAKEN: 'A page with this web address already exists. Choose a different one.',
  EMPTY_CONTENT: 'The page is empty. Write the text and save it before publishing.',
  NOTHING_TO_PUBLISH: 'There are no changes to publish: the saved draft is the same as the live version.',
  PAGE_PUBLISHED: 'This page has been published, so it can’t be deleted.',
  NOT_FOUND: 'Not found. It may have been deleted.',
  FORBIDDEN: 'Your role can’t do this. Publishing needs a Super Admin.',
};
export const websiteErrorMessage = (err) => WEBSITE_ERRORS[err?.code] || err?.message || 'Something went wrong. Please try again.';
