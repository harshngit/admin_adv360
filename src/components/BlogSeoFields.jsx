import { Link2, Plus, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react';
import Panel from './ui/Panel';
import Button from './ui/Button';
import { errorClass, inputClass } from './ui/FormField';
import { cn } from '../utils/helpers';

/*
 * Optional SEO fields for a blog (admin only: the app never receives them).
 *   metaTitle ≤ 70 · metaDescription ≤ 160 · canonicalUrl one https link
 *   metaLinks ≤ 10 rows of { label ≤ 80, url https }, no link twice; always sent as the full list.
 */
export const SEO_LIMITS = { metaTitle: 70, metaDescription: 160, linkLabel: 80, links: 10 };

/** Where blogs live on the website. Set VITE_BLOG_BASE_URL in .env to change it. */
export const BLOG_BASE_URL = (import.meta.env.VITE_BLOG_BASE_URL || 'https://advsos360.com/blog/').replace(/\/*$/, '/');
const MAX_SLUG = 80;

/** "First year at the Bar!" → "first-year-at-the-bar" (accents dropped, cut at a word, ≤ 80 characters). */
export function slugify(title = '') {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= MAX_SLUG) return slug;
  const cut = slug.slice(0, MAX_SLUG);
  return cut.slice(0, cut.lastIndexOf('-') > 20 ? cut.lastIndexOf('-') : MAX_SLUG);
}

/** The web address made from a blog's title ('' while there is no title). */
export const blogUrlFor = (title) => (slugify(title) ? `${BLOG_BASE_URL}${slugify(title)}` : '');

/** Rows with something typed in, trimmed (empty rows are dropped). */
export const cleanLinks = (rows = []) =>
  rows.map((l) => ({ label: (l.label || '').trim(), url: (l.url || '').trim() })).filter((l) => l.label || l.url);

/** Checks the SEO fields; `links` must be the cleaned list so indexes match the API's metaLinks.N paths. */
export function validateSeo(form, links) {
  const e = {};
  if (form.metaTitle.trim().length > SEO_LIMITS.metaTitle) e.metaTitle = `Keep it to ${SEO_LIMITS.metaTitle} characters or fewer.`;
  if (form.metaDescription.trim().length > SEO_LIMITS.metaDescription) e.metaDescription = `Keep it to ${SEO_LIMITS.metaDescription} characters or fewer.`;
  const canonical = form.canonicalUrl.trim();
  if (canonical && !/^https:\/\/\S+$/.test(canonical)) e.canonicalUrl = 'One link starting with https://';
  if (links.length > SEO_LIMITS.links) e.metaLinks = `At most ${SEO_LIMITS.links} links.`;
  const seen = new Set();
  links.forEach((l, i) => {
    if (!l.label) e[`metaLinks.${i}.label`] = 'Give the link a name.';
    else if (l.label.length > SEO_LIMITS.linkLabel) e[`metaLinks.${i}.label`] = `At most ${SEO_LIMITS.linkLabel} characters.`;
    if (!/^https:\/\/\S+$/.test(l.url)) e[`metaLinks.${i}.url`] = 'A link starting with https://';
    else if (seen.has(l.url.toLowerCase())) e[`metaLinks.${i}.url`] = 'This link is already in the list.';
    seen.add(l.url.toLowerCase());
  });
  return e;
}

function Counter({ value, max }) {
  const n = value.trim().length;
  return <span className={cn('text-xs', n > max ? 'text-oxblood' : 'text-ink-3')}>{n} / {max}</span>;
}

function Field({ id, label, hint, error, counter, children }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink-2">{label}</label>
        {counter}
      </div>
      {children}
      {error ? <p className="mt-1 text-xs text-oxblood">{error}</p> : hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/**
 * form: { metaTitle, metaDescription, canonicalUrl, metaLinks }, set(key)(value), errs keyed by API path.
 * fallback: { title, excerpt } shown in the search preview when the SEO fields are empty.
 * canonicalAuto: the address follows the title; onAutoCanonical() switches back to that after a manual edit.
 */
export default function BlogSeoFields({ form, set, errs, fallback, canonicalAuto, onAutoCanonical }) {
  const links = form.metaLinks;
  const setLink = (i, k, v) => set('metaLinks')(links.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const removeLink = (i) => set('metaLinks')(links.filter((_, j) => j !== i));
  const addLink = () => set('metaLinks')([...links, { label: '', url: '' }]);

  const previewTitle = form.metaTitle.trim() || fallback.title || 'Blog title';
  const previewText = form.metaDescription.trim() || fallback.excerpt || 'A short description of the blog.';
  const previewUrl = form.canonicalUrl.trim() || 'https://advsos360.com/blog/…';

  return (
    <Panel
      title="Search engines and sharing (SEO)"
      subtitle="Optional. Used on the website and in search results, never in the app. Leave empty to use the title and summary."
    >
      <div className="space-y-5 px-5 pb-5">
        {/* Search result preview */}
        <div className="rounded-xl border border-line bg-surface-sunk/40 p-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-ink-3"><Search className="h-3.5 w-3.5" /> How it may look in search results</p>
          <p className="truncate text-xs text-green">{previewUrl}</p>
          <p className="mt-0.5 truncate text-base text-navy">{previewTitle.slice(0, SEO_LIMITS.metaTitle)}</p>
          <p className="mt-0.5 line-clamp-2 text-sm text-ink-3">{previewText.slice(0, SEO_LIMITS.metaDescription)}</p>
        </div>

        <Field
          id="seo-title"
          label="Search title"
          hint="The blue headline in search results. Defaults to the blog title."
          error={errs.metaTitle}
          counter={<Counter value={form.metaTitle} max={SEO_LIMITS.metaTitle} />}
        >
          <input
            id="seo-title"
            value={form.metaTitle}
            onChange={(e) => set('metaTitle')(e.target.value)}
            placeholder={fallback.title || 'First year at the Bar | Advo360'}
            className={cn(inputClass, errs.metaTitle && errorClass)}
          />
        </Field>

        <Field
          id="seo-desc"
          label="Search description"
          hint="The grey text under the headline. Defaults to the summary."
          error={errs.metaDescription}
          counter={<Counter value={form.metaDescription} max={SEO_LIMITS.metaDescription} />}
        >
          <textarea
            id="seo-desc"
            rows={2}
            value={form.metaDescription}
            onChange={(e) => set('metaDescription')(e.target.value)}
            placeholder="Five practical lessons from a first year in court."
            className={cn(inputClass, errs.metaDescription && errorClass)}
          />
        </Field>

        <Field
          id="seo-canonical"
          label="Main web address (canonical link)"
          error={errs.canonicalUrl}
          counter={
            canonicalAuto ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-navy-soft px-2 py-0.5 text-[11px] font-medium text-navy">
                <Sparkles className="h-3 w-3" /> Made from the title
              </span>
            ) : (
              <button type="button" onClick={onAutoCanonical} className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline">
                <RotateCcw className="h-3 w-3" /> Make it from the title again
              </button>
            )
          }
        >
          <input
            id="seo-canonical"
            type="url"
            value={form.canonicalUrl}
            onChange={(e) => set('canonicalUrl')(e.target.value)}
            placeholder={`${BLOG_BASE_URL}first-year-at-the-bar`}
            className={cn(inputClass, errs.canonicalUrl && errorClass)}
          />
          {!errs.canonicalUrl && (
            <p className="mt-1 text-xs text-ink-3">
              {canonicalAuto
                ? 'Filled in from the title as you type. Change it if this blog should live at a different address.'
                : 'You typed this address yourself, so it no longer changes with the title.'}
            </p>
          )}
        </Field>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <p className="text-sm font-medium text-ink-2">Related links</p>
            <span className="text-xs text-ink-3">{links.length} / {SEO_LIMITS.links}</span>
          </div>
          <p className="mb-2 text-xs text-ink-3">Useful pages to link to, such as the rules or judgment the blog talks about.</p>
          {links.length > 0 && (
            <ul className="space-y-2">
              {links.map((l, i) => {
                const le = errs[`metaLinks.${i}.label`];
                const ue = errs[`metaLinks.${i}.url`];
                return (
                  // Rows have no id of their own; the index is what the API's error paths use too.
                  <li key={i} className="rounded-xl border border-line p-3">
                    <div className="flex items-start gap-2">
                      <Link2 className="mt-2.5 h-4 w-4 shrink-0 text-ink-3" />
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        <div>
                          <input
                            aria-label={`Link ${i + 1} name`}
                            value={l.label}
                            maxLength={SEO_LIMITS.linkLabel + 20}
                            onChange={(e) => setLink(i, 'label', e.target.value)}
                            placeholder="Name, e.g. Bar Council rules"
                            className={cn(inputClass, le && errorClass)}
                          />
                          {le && <p className="mt-1 text-xs text-oxblood">{le}</p>}
                        </div>
                        <div>
                          <input
                            aria-label={`Link ${i + 1} address`}
                            type="url"
                            value={l.url}
                            onChange={(e) => setLink(i, 'url', e.target.value)}
                            placeholder="https://…"
                            className={cn(inputClass, ue && errorClass)}
                          />
                          {ue && <p className="mt-1 text-xs text-oxblood">{ue}</p>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLink(i)}
                        aria-label={`Remove link ${i + 1}`}
                        title="Remove"
                        className="mt-1 rounded-md p-1.5 text-ink-3 transition hover:bg-oxblood-soft hover:text-oxblood"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {errs.metaLinks && <p className="mt-1 text-xs text-oxblood">{errs.metaLinks}</p>}
          <Button variant="secondary" icon={Plus} onClick={addLink} disabled={links.length >= SEO_LIMITS.links} className="mt-2">
            {links.length >= SEO_LIMITS.links ? 'Up to 10 links' : 'Add a link'}
          </Button>
        </div>
      </div>
    </Panel>
  );
}
