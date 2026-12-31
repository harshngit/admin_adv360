import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle, Archive, ArrowLeft, Ban, Clock, ExternalLink, EyeOff, FileText, History, ImagePlus, Loader2, Lock, Paperclip, RefreshCw, RotateCcw, Save,
  Send, Trash2, Undo2, Upload, X,
} from 'lucide-react';
import Panel, { DetailList, ErrorState } from '../components/ui/Panel';
import NewsImage from '../components/NewsImage';
import BlogSeoFields, { blogUrlFor, cleanLinks, validateSeo } from '../components/BlogSeoFields';
import MarkdownEditor, { MarkdownPreview } from '../components/MarkdownEditor';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import ReasonDialog from '../components/ui/ReasonDialog';
import FormField from '../components/ui/FormField';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { NEWS_ERRORS, hostOf, newsErrorMessage } from '../config/legalNews';
import {
  archiveUpdate, createUpdate, deleteUpdate, fetchRevisions, fetchUpdate, publishUpdate, saveUpdate, unpublishUpdate,
} from '../store/slices/legalUpdatesSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { humanize } from '../services/normalize';
import { COVER_MIMES, uploadCover, uploadPdf } from '../services/upload';
import { UPDATE_CATEGORIES, UPDATE_TONE, coverOf, isNews, originalLinkOf, publisherOf, statusLabel } from './LegalUpdates';
import { cn, formatDate, formatDateTime } from '../utils/helpers';

const LIMITS = { title: 200, excerpt: 300, bodyMd: 20000 };

/** Plain messages for the update API's error codes. */
const UPDATE_ERRORS = {
  VERSION_CONFLICT: 'Someone else saved this blog while you were editing. Copy your changes, reload the page, and apply them again.',
  UPDATE_STATE_CONFLICT: 'This can’t be done while it’s published. Archive it first.',
  NEWS_FIELD_READ_ONLY: 'Imported news can’t be edited.',
  FILE_NOT_READY: 'A file didn’t finish uploading. Remove it and upload it again.',
};
const errorOf = (err) => (UPDATE_ERRORS[err?.code] ? { ...err, message: UPDATE_ERRORS[err.code] } : err);

/** How the update looks in the app's News section: photo, category, title, summary, credit. */
function FeedPreview({ u, form, readOnly, cover, credit }) {
  const link = originalLinkOf(u);
  const when = u.publishedAt || u.updatedAt;
  return (
    <Panel className="overflow-hidden">
      <div className="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <NewsImage src={cover} alt={form.title} label={isNews(u) ? publisherOf(u) : 'Blog'} className="aspect-video h-full w-full md:aspect-auto md:min-h-56" />
        <div className="flex flex-col p-5">
          <p className="text-[11px] font-semibold tracking-wider text-navy uppercase">
            {[humanize(form.category), form.court].filter(Boolean).join(' · ')}
          </p>
          <h2 className="mt-1.5 font-display text-xl leading-snug font-semibold text-ink">{form.title || 'Untitled update'}</h2>
          {form.excerpt && <p className="mt-2 text-sm leading-6 text-ink-2">{form.excerpt}</p>}
          <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-4 text-xs text-ink-3">
            <span className="font-medium text-ink-2">{credit}</span>
            {when && <span>· {formatDate(when)}</span>}
            {u.readMins ? <span className="flex items-center gap-1">· <Clock className="h-3 w-3" /> {u.readMins} min read</span> : null}
            {link && (
              <a href={link} target="_blank" rel="noreferrer noopener" className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-navy hover:bg-navy-soft">
                Read the original article <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          {u.attribution && <p className="mt-2 text-[11px] text-ink-4">{u.attribution}</p>}
        </div>
      </div>
      <p className="border-t border-line bg-surface-sunk/50 px-5 py-2 text-xs text-ink-3">
        How it looks in the app’s News section.{readOnly ? '' : ' Changes to the title, summary, category and cover show here as you go.'}
      </p>
    </Panel>
  );
}

const EMPTY = {
  title: '', category: 'judgment', source: 'Advo360 Editorial', court: '', excerpt: '', bodyMd: '', sourceUrl: '',
  metaTitle: '', metaDescription: '', canonicalUrl: '',
};
const TEXT_FIELDS = ['title', 'category', 'source', 'court', 'excerpt', 'bodyMd', 'sourceUrl', 'metaTitle', 'metaDescription', 'canonicalUrl'];
// Saved as null when empty (the rest are required or have a default).
const NULLABLE = new Set(['court', 'sourceUrl', 'metaTitle', 'metaDescription', 'canonicalUrl']);
const toForm = (u) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, u?.[k] ?? EMPTY[k]])),
  metaLinks: (u?.metaLinks ?? []).map((l) => ({ label: l.label ?? '', url: l.url ?? '' })),
});
const sameLinks = (a, b) => JSON.stringify(cleanLinks(a)) === JSON.stringify(cleanLinks(b));

export default function LegalUpdateEditor() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const current = useSelector((s) => s.legalUpdates.current);
  const update = !isNew && current.data?.id === id ? current.data : null;

  const [form, setForm] = useState(() => toForm(null));
  const [file, setFile] = useState(undefined); // undefined = unchanged, null = removed, { id, ... } = new
  const [cover, setCover] = useState(undefined); // same, plus previewUrl (a local link to the picked image)
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [uploadStep, setUploadStep] = useState(null);
  const [coverStep, setCoverStep] = useState(null);
  const coverRef = useRef(null);
  const me = useSelector((s) => s.auth.user);

  // Free the local preview link when the cover changes or the page closes.
  useEffect(() => () => cover?.previewUrl && URL.revokeObjectURL(cover.previewUrl), [cover]);
  const [dialog, setDialog] = useState(null); // 'publish' | 'delete' | 'revisions' | 'takedown' | 'block'
  const [notify, setNotify] = useState(true);
  const [original, setOriginal] = useState(false);
  const [revisions, setRevisions] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!isNew) dispatch(fetchUpdate(id));
  }, [dispatch, id, isNew]);

  // Fill the form when the update loads (and after each save, which returns a new version).
  const loadedVersion = update?.version;
  // The canonical address follows the title until the admin types their own.
  const [canonicalAuto, setCanonicalAuto] = useState(true);
  useEffect(() => {
    if (update) {
      // Automatic when it's empty or still matches the title; an empty one is filled in from the title.
      const auto = !update.canonicalUrl || update.canonicalUrl === blogUrlFor(update.title);
      setCanonicalAuto(auto);
      setForm({ ...toForm(update), ...(auto && !isNews(update) ? { canonicalUrl: blogUrlFor(update.title) } : {}) });
      setFile(undefined);
      setCover(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [update?.id, loadedVersion]);

  const set = (k) => (v) => {
    setForm((p) => ({
      ...p,
      [k]: v,
      ...(k === 'title' && canonicalAuto ? { canonicalUrl: blogUrlFor(v) } : {}),
    }));
    if (k === 'canonicalUrl') setCanonicalAuto(false); // typed by hand: stop following the title
    // Editing the links clears every metaLinks.N.* error (rows shift when one is removed).
    if (k === 'metaLinks') setErrs((p) => Object.fromEntries(Object.entries(p).filter(([e]) => !e.startsWith('metaLinks'))));
    else if (errs[k] || (k === 'title' && errs.canonicalUrl)) setErrs((p) => ({ ...p, [k]: undefined, ...(k === 'title' ? { canonicalUrl: undefined } : {}) }));
  };
  const autoCanonical = () => {
    setCanonicalAuto(true);
    setForm((p) => ({ ...p, canonicalUrl: blogUrlFor(p.title) }));
    setErrs((p) => ({ ...p, canonicalUrl: undefined }));
  };

  // An address filled in automatically for a blog that had none doesn't count as an unsaved change
  // on its own; it's saved along with the next real edit.
  const autoFilled = (k) => k === 'canonicalUrl' && canonicalAuto && !update?.canonicalUrl;
  const dirty = isNew
    ? TEXT_FIELDS.some((k) => k !== 'canonicalUrl' && form[k] !== EMPTY[k]) || cleanLinks(form.metaLinks).length > 0 || file !== undefined || cover !== undefined
    : Boolean(update) &&
      (TEXT_FIELDS.some((k) => !autoFilled(k) && (form[k] ?? '') !== (update[k] ?? '')) ||
        !sameLinks(form.metaLinks, update.metaLinks) || file !== undefined || cover !== undefined);

  // Imported news is read-only: shown as the publisher wrote it. Admins only decide whether it appears.
  const news = isNews(update);
  // The publisher's website, for "Block publisher" (stored by the server without www.).
  const publisherHost = news ? hostOf(update?.originalUrl || update?.sourceUrl || '') || null : null;
  const validate = (links) => {
    const local = validateSeo(form, links);
    if (!form.title.trim()) local.title = 'Required.';
    else if (form.title.trim().length > LIMITS.title) local.title = `Keep the title to ${LIMITS.title} characters or fewer.`;
    if (!form.excerpt.trim()) local.excerpt = 'Required: a one or two line summary for the card.';
    else if (form.excerpt.trim().length > LIMITS.excerpt) local.excerpt = `Keep the summary to ${LIMITS.excerpt} characters or fewer.`;
    if (!form.bodyMd.trim()) local.bodyMd = 'Required.';
    else if (/<[a-z!/][^>]*>/i.test(form.bodyMd)) local.bodyMd = 'Markdown only: remove the HTML tags.';
    else if (form.bodyMd.length > LIMITS.bodyMd) local.bodyMd = 'The body is longer than 20,000 characters.';
    else if (/\]\((?!https:\/\/)[^)]*\)/.test(form.bodyMd)) local.bodyMd = 'Every link in the body must start with https://';
    if (form.sourceUrl && !form.sourceUrl.startsWith('https://')) local.sourceUrl = 'Links must start with https://';
    setErrs(local);
    return !Object.keys(local).length;
  };

  const save = async () => {
    if (news) return null;
    // Drop empty link rows first, so row numbers match the API's metaLinks.N error paths.
    const links = cleanLinks(form.metaLinks);
    if (links.length !== form.metaLinks.length) setForm((p) => ({ ...p, metaLinks: links }));
    if (!validate(links)) return null;
    const nullable = (v) => (v.trim() ? v.trim() : null);
    const all = {
      title: form.title.trim(), category: form.category, source: form.source.trim() || 'Advo360 Editorial', excerpt: form.excerpt.trim(),
      bodyMd: form.bodyMd, court: nullable(form.court), sourceUrl: nullable(form.sourceUrl),
      metaTitle: nullable(form.metaTitle), metaDescription: nullable(form.metaDescription), canonicalUrl: nullable(form.canonicalUrl),
    };
    // A new blog sends everything that's filled in; an edit sends only what changed (plus the version it started from).
    const body = isNew
      ? Object.fromEntries(Object.entries(all).filter(([k, v]) => !(NULLABLE.has(k) && v === null)))
      : Object.fromEntries(Object.entries(all).filter(([k, v]) => v !== (update[k] ?? (NULLABLE.has(k) ? null : ''))));
    // metaLinks is replaced as a whole, so send the full list whenever it changed.
    if (isNew ? links.length > 0 : !sameLinks(links, update.metaLinks)) body.metaLinks = links;
    if (file !== undefined) body.fileId = file ? file.id : null;
    if (cover !== undefined) body.coverFileId = cover ? cover.id : null;
    if (!isNew && !Object.keys(body).length) return null;
    setBusy('save');
    setError(null);
    try {
      if (isNew) {
        const created = await dispatch(createUpdate(body)).unwrap();
        dispatch(addToast({ message: 'Blog saved as a draft' }));
        navigate(`/legal-updates/${encodeURIComponent(created.id)}`, { replace: true });
        return created;
      }
      const saved = await dispatch(saveUpdate({ id, patch: { version: update.version, ...body } })).unwrap();
      dispatch(addToast({ message: `Saved (version ${saved.version})` }));
      return saved;
    } catch (err) {
      const fe = fieldErrors(err);
      if (err.code === 'FILE_NOT_READY') {
        if (body.coverFileId) fe.cover = UPDATE_ERRORS.FILE_NOT_READY;
        if (body.fileId) fe.file = UPDATE_ERRORS.FILE_NOT_READY;
      }
      if (fe.coverFileId) fe.cover = fe.coverFileId;
      setErrs(fe);
      setError(errorOf(err));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const run = async (label, thunk, message) => {
    setBusy(label);
    setError(null);
    try {
      await dispatch(thunk).unwrap();
      dispatch(addToast({ message }));
      return true;
    } catch (err) {
      setError(errorOf(err));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const pickCover = async (f) => {
    if (!f) return;
    setError(null);
    setErrs((p) => ({ ...p, cover: undefined }));
    try {
      const done = await uploadCover(f, setCoverStep);
      setCover({ ...done, name: f.name, previewUrl: URL.createObjectURL(f) });
    } catch (err) {
      setErrs((p) => ({ ...p, cover: err.message }));
    } finally {
      setCoverStep(null);
    }
  };

  const pickFile = async (f) => {
    if (!f) return;
    setError(null);
    try {
      const done = await uploadPdf(f, setUploadStep);
      setFile({ ...done, name: f.name });
    } catch (err) {
      setError(err);
    } finally {
      setUploadStep(null);
    }
  };

  const openRevisions = async () => {
    setDialog('revisions');
    setRevisions(null);
    try {
      setRevisions(await dispatch(fetchRevisions(id)).unwrap());
    } catch (err) {
      setRevisions([]);
      setError(err);
    }
  };

  if (!isNew && !update) {
    return (
      <div>
        <BackLink />
        {current.status === 'failed' && current.id === id ? (
          <ErrorState
            error={
              current.error?.status === 404
                ? { message: 'Not found. It may have been deleted, or it’s a blog someone else wrote.' }
                : current.error?.status === 403
                  ? { message: 'Imported news is only for moderators and Super Admins.' }
                  : current.error
            }
            onRetry={[403, 404].includes(current.error?.status) ? undefined : () => dispatch(fetchUpdate(id))}
          />
        ) : (
          <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading update…</p>
        )}
      </div>
    );
  }

  const st = update?.status || 'draft';
  const currentFile = file === undefined ? update?.file : file;
  // Cover shown now: the newly picked image, nothing if removed, else the saved one (a short-lived link).
  const coverUrl = cover === undefined ? coverOf(update) : cover?.previewUrl ?? null;
  const author = update?.author?.name || (isNew ? me?.name : null);
  const credit = news ? publisherOf(update) : `By ${author || 'an admin'}`;
  const f = (key, label, extra = {}) => <FormField field={{ key, label, ...extra }} value={form[key]} error={errs[key]} onChange={set(key)} />;

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
        {/* Title takes the free space; the buttons stay on one row beside it (top-aligned for long titles). */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          <div className="min-w-0 lg:flex-1">
            <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight wrap-break-word text-ink">
              {isNew ? 'Write a blog' : form.title || 'Untitled blog'}
            </h1>
            {update && (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-3">
                <Badge tone={UPDATE_TONE[st] || 'slate'}>{statusLabel(st)}</Badge>
                {news ? (
                  <span className="inline-flex items-center gap-1"><Lock className="h-3.5 w-3.5" /> Imported news · read only</span>
                ) : (
                  <span>{credit} · version {update.version} · last edited {formatDateTime(update.updatedAt)}</span>
                )}
                {update.notifiedAt && <span>· users notified {formatDateTime(update.notifiedAt)}</span>}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap lg:pt-1">
            {update && !news && <Button variant="ghost" icon={History} onClick={openRevisions}>Revisions</Button>}
            {/* Imported news: hide this one item for good, or block everything from its publisher */}
            {news && update.status !== 'rejected' && (
              <Button variant="ghost" icon={EyeOff} className="text-oxblood hover:bg-oxblood-soft hover:text-oxblood" disabled={Boolean(busy)} onClick={() => setDialog('takedown')}>
                Take down
              </Button>
            )}
            {news && publisherHost && (
              <Button variant="ghost" icon={Ban} disabled={Boolean(busy)} onClick={() => setDialog('block')} title={`Hide every article from ${publisherHost}`}>
                Block publisher
              </Button>
            )}
            {update && st !== 'published' && <Button variant="ghost" icon={Trash2} className="text-oxblood hover:bg-oxblood-soft hover:text-oxblood" onClick={() => setDialog('delete')}>Delete</Button>}
            {st === 'published' && (
              <>
                <Button
                  variant="secondary"
                  icon={Undo2}
                  disabled={Boolean(busy)}
                  onClick={() => run('unpublish', unpublishUpdate(id), news ? 'Taken down: back to waiting for review' : 'Moved back to draft')}
                >
                  Unpublish
                </Button>
                <Button variant="secondary" icon={Archive} disabled={Boolean(busy)} onClick={() => run('archive', archiveUpdate(id), 'Archived: hidden in the app')}>Archive</Button>
              </>
            )}
            {st === 'archived' && (
              <Button variant="secondary" icon={RotateCcw} disabled={Boolean(busy)} onClick={() => run('unpublish', unpublishUpdate(id), news ? 'Back to waiting for review' : 'Moved back to draft')}>
                {news ? 'Back to review' : 'Back to draft'}
              </Button>
            )}
            {!news && (
              <Button variant="secondary" icon={busy === 'save' ? undefined : Save} onClick={save} disabled={Boolean(busy) || Boolean(uploadStep) || (!isNew && !dirty)}>
                {busy === 'save' && <Loader2 className="h-4 w-4 animate-spin" />}
                {isNew ? 'Save draft' : 'Save'}
              </Button>
            )}
            {update && st !== 'published' && (
              <Button icon={Send} disabled={Boolean(busy) || dirty} title={dirty ? 'Save your changes first' : undefined} onClick={() => { setOriginal(false); setNotify(true); setDialog('publish'); }}>
                {news ? 'Approve & publish' : 'Publish'}
              </Button>
            )}
          </div>
        </div>
      </div>

      <ErrorState error={error} />
      {st === 'published' && dirty && (
        <p className="rounded-xl bg-amber-soft px-3.5 py-3 text-sm text-amber">This update is live. Saving changes the published version immediately (the old one is kept under Revisions).</p>
      )}
      {update?.rejectReason && (
        <p className="flex items-start gap-2 rounded-xl bg-oxblood-soft px-3.5 py-3 text-sm text-oxblood">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span><span className="font-semibold">Rejected in review:</span> {update.rejectReason}</span>
        </p>
      )}

      <FeedPreview u={update || { sourceType: 'editorial' }} form={form} readOnly={news} cover={coverUrl} credit={credit} />

      <div className="grid gap-6 lg:grid-cols-3">
        {news ? (
          <Panel className="lg:col-span-2" title="Article" subtitle="Exactly as imported. This can't be edited.">
            <div className="space-y-5 px-5 pb-5">
              <p className="flex items-start gap-2.5 rounded-xl bg-surface-sunk px-4 py-3 text-sm text-ink-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
                <span>
                  News is shown as {publisherOf(update)} wrote it, with a link to the original article, so the title, summary and photo
                  can’t be changed here. You can still publish, unpublish, archive or delete it.
                </span>
              </p>
              <DetailList
                items={[
                  ['Title', update.title, { full: true }],
                  ['Summary', update.excerpt, { full: true }],
                  ['Category', humanize(update.category)],
                  update.author && ['Written by', typeof update.author === 'object' ? update.author.name : update.author],
                  ['Court', update.court],
                ]}
              />
              {update.bodyMd ? (
                <div>
                  <p className="mb-2 text-xs font-medium tracking-wide text-ink-3 uppercase">Body</p>
                  <div className="rounded-lg border border-line p-4"><MarkdownPreview text={update.bodyMd} /></div>
                </div>
              ) : update.content ? (
                // Imported news: the full text as GNews sent it. Shown as plain text (never as HTML).
                <div>
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs font-medium tracking-wide text-ink-3 uppercase">Full article text</p>
                    <span className="text-xs text-ink-3">
                      {update.content.trim().split(/\s+/).length.toLocaleString('en-IN')} words{update.readMins ? ` · ${update.readMins} min read` : ''}
                    </span>
                  </div>
                  <div className="scroll-thin max-h-128 overflow-y-auto rounded-lg border border-line p-4">
                    <div className="space-y-3 text-sm leading-relaxed text-ink-2">
                      {update.content.split(/\n\s*\n|\r\n\s*\r\n/).map((para) => para.trim()).filter(Boolean).map((para, i) => (
                        <p key={i} className="whitespace-pre-line">{para}</p>
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-ink-3">
                    The app shows this text when full articles are switched on in the server settings (see News import → Import status).
                    Otherwise it shows the summary and “Read the original”.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-ink-3">
                  {update.bodyAvailable === false
                    ? 'GNews sent only part of the text, so it was saved without a body. People in the app read the summary and tap through to the publisher’s website.'
                    : 'No article text is stored. People in the app tap through to read it on the publisher’s website.'}
                </p>
              )}
            </div>
          </Panel>
        ) : (
        <div className="space-y-6 lg:col-span-2">
        <Panel>
          <div className="space-y-5 p-5">
            {f('title', 'Title', { required: true, placeholder: 'Supreme Court clarifies…' })}
            <div className="grid gap-4 sm:grid-cols-2">
              {f('category', 'Category', {
                type: 'select',
                required: true,
                // Imported news can use categories outside our list (e.g. high_courts); keep them selectable.
                options: [...new Set([...UPDATE_CATEGORIES, form.category].filter(Boolean))].map((c) => ({ value: c, label: humanize(c) })),
              })}
              {f('court', 'Court', { placeholder: 'Supreme Court of India' })}
            </div>
            {f('excerpt', 'Summary', { type: 'textarea', rows: 2, required: true, hint: 'One or two lines shown in the feed.' })}
            <MarkdownEditor
              label="Body"
              required
              value={form.bodyMd}
              onChange={set('bodyMd')}
              error={errs.bodyMd}
              placeholder="Write the blog here. Select text and use the buttons above for headings, bold and bullet points."
            />
          </div>
        </Panel>
        <BlogSeoFields
          form={form}
          set={set}
          errs={errs}
          fallback={{ title: form.title.trim(), excerpt: form.excerpt.trim() }}
          canonicalAuto={canonicalAuto}
          onAutoCanonical={autoCanonical}
        />
        </div>
        )}

        <div className="space-y-6">
          {update && (
            <Panel title={news ? 'Where it came from' : 'About this blog'} subtitle={news ? 'Imported automatically from a news feed' : 'Shown in the Blogs tab of the app’s News section'}>
              <div className="px-5 pb-5">
                <DetailList
                  items={[
                    ['Type', news ? 'News article' : 'Blog'],
                    news ? ['Publisher', publisherOf(update)] : ['Written by', author || '—'],
                    !news && ['Version', update.version],
                    update.originalUrl && [
                      'Original article',
                      <a key="o" href={update.originalUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 break-all text-navy hover:underline">
                        {update.originalUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]} <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>,
                      { full: true },
                    ],
                    update.attribution && ['Credit line', update.attribution, { full: true }],
                    update.matchedSearch && ['Found by search', humanize(update.matchedSearch)],
                    ['Read time', update.readMins ? `${update.readMins} min` : null],
                    update.importedAt && ['Imported', formatDateTime(update.importedAt)],
                    ['Reviewed', update.reviewedAt ? formatDateTime(update.reviewedAt) : news ? 'Not reviewed yet' : null],
                    ['Published', update.publishedAt ? formatDateTime(update.publishedAt) : 'Not yet'],
                    ['Created', formatDateTime(update.createdAt)],
                    update.notifiedAt && ['Users notified', formatDateTime(update.notifiedAt)],
                    update.rejectReason && ['Reject reason', update.rejectReason, { full: true }],
                  ]}
                />
                {news && update.imageUrl && (
                  <p className="mt-4 text-xs text-ink-3">
                    The photo comes from the publisher’s website.{' '}
                    <a href={update.imageUrl} target="_blank" rel="noreferrer noopener" className="text-navy hover:underline">Open photo</a>
                  </p>
                )}
              </div>
            </Panel>
          )}
          {/* Credit, link and PDF can't be changed on imported news. */}
          {!news && (
          <>
          <Panel title="Cover image" subtitle="Optional: shown at the top of the blog card. JPG, PNG or WebP, up to 5 MB.">
            <div className="px-5 pb-5">
              {coverUrl ? (
                <div className="overflow-hidden rounded-xl border border-line">
                  <NewsImage src={coverUrl} alt="Cover" label="Blog" className="aspect-video w-full" />
                  <div className="flex items-center gap-2 border-t border-line px-3 py-2">
                    <p className="min-w-0 flex-1 truncate text-xs text-ink-3">{cover ? `${cover.name} · save to keep it` : 'Current cover'}</p>
                    <Button variant="ghost" icon={RefreshCw} className="px-2.5 py-1 text-xs" disabled={Boolean(coverStep)} onClick={() => coverRef.current?.click()}>
                      Change
                    </Button>
                    <Button variant="ghost" icon={X} className="px-2.5 py-1 text-xs text-oxblood hover:bg-oxblood-soft hover:text-oxblood" onClick={() => setCover(null)}>
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => coverRef.current?.click()}
                  disabled={Boolean(coverStep)}
                  className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong text-sm text-ink-2 transition hover:bg-surface-sunk"
                >
                  {coverStep ? <><Loader2 className="h-5 w-5 animate-spin" /> {coverStep}</> : <><ImagePlus className="h-6 w-6 text-ink-3" /> Add a cover image</>}
                </button>
              )}
              {coverStep && coverUrl && <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {coverStep}</p>}
              {cover === null && update?.coverImage && <p className="mt-2 text-xs text-amber">The cover will be removed when you save.</p>}
              {errs.cover && <p className="mt-2 text-xs text-oxblood">{errs.cover}</p>}
              <input
                ref={coverRef}
                type="file"
                accept={COVER_MIMES.join(',')}
                className="hidden"
                onChange={(e) => {
                  pickCover(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </Panel>
          <Panel title="Source">
            <div className="space-y-4 px-5 pb-5">
              {f('source', 'Credited to', { hint: 'Default: Advo360 Editorial' })}
              {f('sourceUrl', 'Source link', { type: 'url', placeholder: 'https://…' })}
            </div>
          </Panel>
          <Panel title="PDF" subtitle="Optional: the judgment or notification itself (max 20 MB)">
            <div className="px-5 pb-5">
              {currentFile ? (
                <div className="flex items-center gap-3 rounded-xl bg-surface-sunk px-3 py-2.5">
                  <FileText className="h-5 w-5 shrink-0 text-ink-3" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate text-ink">{currentFile.name || 'Attached PDF'}</p>
                    <p className="text-xs text-ink-3">{(currentFile.sizeBytes / 1048576).toFixed(2)} MB{file ? ' · save to attach' : ''}</p>
                  </div>
                  <button type="button" aria-label="Remove PDF" onClick={() => setFile(null)} className="rounded-md p-1 text-ink-3 hover:bg-surface hover:text-oxblood">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={Boolean(uploadStep)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong px-4 py-5 text-sm text-ink-2 transition hover:bg-surface-sunk"
                >
                  {uploadStep ? <><Loader2 className="h-4 w-4 animate-spin" /> {uploadStep}</> : <><Upload className="h-4 w-4" /> Upload a PDF</>}
                </button>
              )}
              {file === null && update?.file && <p className="mt-2 text-xs text-amber">The PDF will be removed when you save.</p>}
              {errs.file && <p className="mt-2 text-xs text-oxblood">{errs.file}</p>}
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3"><Paperclip className="h-3.5 w-3.5" /> Uploading is checked and stored securely.</p>
            </div>
          </Panel>
          </>
          )}
        </div>
      </div>

      {/* Publish */}
      <Modal
        open={dialog === 'publish'}
        onClose={() => setDialog(null)}
        title={news ? 'Approve and publish this news?' : 'Publish this blog?'}
        subtitle={news ? 'It appears in the app’s News section straight away.' : 'It appears in the Blogs tab of the app’s News section straight away.'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              icon={Send}
              disabled={!original || busy === 'publish'}
              onClick={async () => {
                if (await run('publish', publishUpdate({ id, notify }), notify ? 'Published. Users who opted in will be notified.' : 'Published')) setDialog(null);
              }}
            >
              Publish
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <label className="flex items-start gap-2.5 rounded-xl border border-line-strong p-3 text-ink-2">
            <input type="checkbox" checked={original} onChange={(e) => setOriginal(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
            {news ? (
              <span>
                <span className="font-medium text-ink">This is a news link.</span> The app shows only the title, the short summary and the photo,
                credited to {publisherOf(update)}, with a link to the original article. No copied article text.
              </span>
            ) : (
              <span><span className="font-medium text-ink">This is our own writing.</span> No copied articles or scraped text.</span>
            )}
          </label>
          <label className="flex items-start gap-2.5 text-ink-2">
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
            <span>Send "New legal update" to users who turned it on (at most one a day each).</span>
          </label>
        </div>
      </Modal>

      <ReasonDialog
        open={dialog === 'takedown'}
        onClose={() => setDialog(null)}
        title="Take this news item down?"
        subtitle="It’s hidden at once, and later imports never bring it back."
        label="Why?"
        placeholder="e.g. publisher request"
        min={3}
        max={300}
        tone="danger"
        confirmLabel="Take down"
        errorMessages={{ NOT_FOUND: NEWS_ERRORS.NOT_FOUND }}
        onSubmit={async (reason) => {
          try {
            await adminApi.takedownLegalNews(id, reason);
          } catch (e) {
            const p = toErrorPayload(e);
            throw { ...p, message: newsErrorMessage(p) };
          }
          dispatch(addToast({ tone: 'success', message: 'Taken down. It no longer shows in the app.' }));
          dispatch(fetchUpdate(id));
        }}
      />
      <ReasonDialog
        open={dialog === 'block'}
        onClose={() => setDialog(null)}
        title={`Block ${publisherHost}?`}
        subtitle="Every article from this publisher is hidden at once, and future imports skip it. You can unblock it under News import."
        label="Reason"
        required={false}
        placeholder="e.g. publisher request"
        max={300}
        tone="danger"
        confirmLabel="Block publisher"
        onSubmit={async (reason) => {
          let res;
          try {
            res = await adminApi.blockPublisher(publisherHost, reason || undefined);
          } catch (e) {
            const p = toErrorPayload(e);
            throw { ...p, message: newsErrorMessage(p) };
          }
          dispatch(addToast({ tone: 'success', message: `${res.host} blocked. ${res.hiddenItems} article${res.hiddenItems === 1 ? '' : 's'} hidden.` }));
          dispatch(fetchUpdate(id));
        }}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title={news ? 'Delete this news item?' : 'Delete this blog?'}
        confirmLabel="Delete update"
        message={news ? 'It is removed from the app and from this list. This cannot be undone.' : 'Its cover image, PDF, bookmarks and revisions are deleted too. This cannot be undone.'}
        onConfirm={async () => {
          setDialog(null);
          if (await run('delete', deleteUpdate(id), 'Update deleted')) navigate('/legal-updates', { replace: true });
        }}
      />

      <Modal open={dialog === 'revisions'} onClose={() => setDialog(null)} title="Earlier versions" subtitle="Newest first: each is the content before that edit." size="lg">
        {revisions === null ? (
          <p className="flex items-center gap-2 py-8 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : revisions.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-3">No earlier versions yet.</p>
        ) : (
          <ul className="space-y-3">
            {revisions.map((r) => (
              <li key={r.version} className="rounded-xl border border-line p-3">
                <p className="flex items-center justify-between text-xs text-ink-3">
                  <span className="font-medium text-ink">Version {r.version}</span>
                  <span>{formatDateTime(r.createdAt)}</span>
                </p>
                <p className="mt-1 text-sm font-medium text-ink">{r.snapshot?.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-3">{r.snapshot?.excerpt}</p>
                <button
                  type="button"
                  className="mt-2 text-xs font-medium text-navy hover:underline"
                  onClick={() => {
                    const snap = toForm(r.snapshot);
                    const auto = !snap.canonicalUrl || snap.canonicalUrl === blogUrlFor(snap.title);
                    setCanonicalAuto(auto);
                    setForm({ ...form, ...snap, ...(auto ? { canonicalUrl: blogUrlFor(snap.title) } : {}) });
                    setDialog(null);
                    dispatch(addToast({ message: `Version ${r.version} loaded into the editor. Save to keep it.`, tone: 'info' }));
                  }}
                >
                  Load into editor
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/legal-updates" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> News &amp; blogs
    </Link>
  );
}
