import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle, Archive, ArrowLeft, Clock, ExternalLink, FileText, History, Loader2, Lock, Paperclip, RotateCcw, Save, Send, Trash2, Undo2, Upload, X,
} from 'lucide-react';
import Panel, { DetailList, ErrorState } from '../components/ui/Panel';
import NewsImage from '../components/NewsImage';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FormField from '../components/ui/FormField';
import {
  archiveUpdate, createUpdate, deleteUpdate, fetchRevisions, fetchUpdate, publishUpdate, saveUpdate, unpublishUpdate,
} from '../store/slices/legalUpdatesSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { humanize } from '../services/normalize';
import { uploadPdf } from '../services/upload';
import { UPDATE_CATEGORIES, UPDATE_TONE, isNews, originalLinkOf, publisherOf } from './LegalUpdates';
import { cn, formatDate, formatDateTime } from '../utils/helpers';

/** How the update looks in the app's feed: photo, category, title, summary, publisher. */
function FeedPreview({ u, form, readOnly }) {
  const link = originalLinkOf(u);
  const when = u.publishedAt || u.updatedAt;
  return (
    <Panel className="overflow-hidden">
      <div className="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <NewsImage src={u.imageUrl} alt={form.title} label={publisherOf(u)} className="aspect-video h-full w-full md:aspect-auto md:min-h-56" />
        <div className="flex flex-col p-5">
          <p className="text-[11px] font-semibold tracking-wider text-navy uppercase">
            {[humanize(form.category), form.court].filter(Boolean).join(' · ')}
          </p>
          <h2 className="mt-1.5 font-display text-xl leading-snug font-semibold text-ink">{form.title || 'Untitled update'}</h2>
          {form.excerpt && <p className="mt-2 text-sm leading-6 text-ink-2">{form.excerpt}</p>}
          <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-4 text-xs text-ink-3">
            <span className="font-medium text-ink-2">{publisherOf(u)}</span>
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
        How it looks in the app’s Updates feed.{readOnly ? '' : ' Changes to the title, summary and category show here as you type.'}
      </p>
    </Panel>
  );
}

const EMPTY = { title: '', category: 'judgment', source: 'Advo360 Editorial', court: '', excerpt: '', bodyMd: '', sourceUrl: '' };
const TEXT_FIELDS = ['title', 'category', 'source', 'court', 'excerpt', 'bodyMd', 'sourceUrl'];
const toForm = (u) => Object.fromEntries(TEXT_FIELDS.map((k) => [k, u?.[k] ?? EMPTY[k]]));

/** Tiny, safe markdown preview (headings, bold, italics, lists, links). No HTML is ever injected. */
function MarkdownPreview({ text }) {
  const inline = (s, key) =>
    s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g).map((part, i) => {
      const k = `${key}-${i}`;
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={k}>{part.slice(2, -2)}</strong>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={k}>{part.slice(1, -1)}</em>;
      const m = part.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/);
      if (m) return <a key={k} href={m[2]} target="_blank" rel="noreferrer noopener" className="text-navy underline">{m[1]}</a>;
      return part;
    });
  const blocks = text.split(/\n{2,}/).filter((b) => b.trim());
  if (!blocks.length) return <p className="text-sm text-ink-4">Nothing to preview yet.</p>;
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink-2">
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (/^#{1,3}\s/.test(b)) return <h3 key={i} className="font-display text-lg font-semibold text-ink">{inline(b.replace(/^#{1,3}\s/, ''), i)}</h3>;
        if (lines.every((l) => /^\s*[-*]\s/.test(l)))
          return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*]\s/, ''), `${i}-${j}`)}</li>)}</ul>;
        return <p key={i}>{lines.map((l, j) => <span key={j}>{inline(l, `${i}-${j}`)}{j < lines.length - 1 && <br />}</span>)}</p>;
      })}
    </div>
  );
}

export default function LegalUpdateEditor() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const current = useSelector((s) => s.legalUpdates.current);
  const update = !isNew && current.data?.id === id ? current.data : null;

  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(undefined); // undefined = unchanged, null = removed, { id, ... } = new
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [uploadStep, setUploadStep] = useState(null);
  const [tab, setTab] = useState('write');
  const [dialog, setDialog] = useState(null); // 'publish' | 'delete' | 'revisions'
  const [notify, setNotify] = useState(true);
  const [original, setOriginal] = useState(false);
  const [revisions, setRevisions] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!isNew) dispatch(fetchUpdate(id));
  }, [dispatch, id, isNew]);

  // Fill the form when the update loads (and after each save, which returns a new version).
  const loadedVersion = update?.version;
  useEffect(() => {
    if (update) {
      setForm(toForm(update));
      setFile(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [update?.id, loadedVersion]);

  const set = (k) => (v) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errs[k]) setErrs((p) => ({ ...p, [k]: undefined }));
  };

  const dirty = isNew
    ? TEXT_FIELDS.some((k) => form[k] !== EMPTY[k]) || file !== undefined
    : Boolean(update) && (TEXT_FIELDS.some((k) => (form[k] ?? '') !== (update[k] ?? '')) || file !== undefined);

  // Imported news is read-only: shown as the publisher wrote it. Admins only decide whether it appears.
  const news = isNews(update);
  const validate = () => {
    const local = {};
    if (!form.title.trim()) local.title = 'Required.';
    if (!form.excerpt.trim()) local.excerpt = 'Required: a one or two line summary for the feed.';
    if (!form.bodyMd.trim()) local.bodyMd = 'Required.';
    if (/<[a-z!/][^>]*>/i.test(form.bodyMd)) local.bodyMd = 'Markdown only: remove the HTML tags.';
    if (form.sourceUrl && !form.sourceUrl.startsWith('https://')) local.sourceUrl = 'Links must start with https://';
    setErrs(local);
    return !Object.keys(local).length;
  };

  const save = async () => {
    if (news || !validate()) return null;
    const nullable = (v) => (v.trim() ? v.trim() : null);
    const body = {
      title: form.title.trim(), category: form.category, source: form.source.trim() || 'Advo360 Editorial', excerpt: form.excerpt.trim(),
      bodyMd: form.bodyMd, court: nullable(form.court), sourceUrl: nullable(form.sourceUrl),
    };
    if (file !== undefined) body.fileId = file ? file.id : null;
    setBusy('save');
    setError(null);
    try {
      if (isNew) {
        const created = await dispatch(createUpdate(body)).unwrap();
        dispatch(addToast({ message: 'Draft saved' }));
        navigate(`/legal-updates/${encodeURIComponent(created.id)}`, { replace: true });
        return created;
      }
      const saved = await dispatch(saveUpdate({ id, patch: { version: update.version, ...body } })).unwrap();
      dispatch(addToast({ message: `Saved (version ${saved.version})` }));
      return saved;
    } catch (err) {
      setErrs(fieldErrors(err));
      setError(
        err.code === 'VERSION_CONFLICT'
          ? { message: 'Someone else saved this update while you were editing. Copy your changes, reload the page, and apply them again.' }
          : err,
      );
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
      setError(err);
      return false;
    } finally {
      setBusy(null);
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
          <ErrorState error={current.error} onRetry={() => dispatch(fetchUpdate(id))} />
        ) : (
          <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading update…</p>
        )}
      </div>
    );
  }

  const st = update?.status || 'draft';
  const currentFile = file === undefined ? update?.file : file;
  const f = (key, label, extra = {}) => <FormField field={{ key, label, ...extra }} value={form[key]} error={errs[key]} onChange={set(key)} />;

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
        {/* Title takes the free space; the buttons stay on one row beside it (top-aligned for long titles). */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          <div className="min-w-0 lg:flex-1">
            <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight wrap-break-word text-ink">
              {isNew ? 'New legal update' : form.title || 'Untitled update'}
            </h1>
            {update && (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-3">
                <Badge tone={UPDATE_TONE[st] || 'slate'}>{humanize(st)}</Badge>
                {news ? (
                  <span className="inline-flex items-center gap-1"><Lock className="h-3.5 w-3.5" /> Imported news · read only</span>
                ) : (
                  <span>Version {update.version} · last edited {formatDateTime(update.updatedAt)}</span>
                )}
                {update.notifiedAt && <span>· users notified {formatDateTime(update.notifiedAt)}</span>}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap lg:pt-1">
            {update && !news && <Button variant="ghost" icon={History} onClick={openRevisions}>Revisions</Button>}
            {update && st !== 'published' && <Button variant="ghost" icon={Trash2} className="text-oxblood hover:bg-oxblood-soft hover:text-oxblood" onClick={() => setDialog('delete')}>Delete</Button>}
            {st === 'published' && (
              <>
                <Button variant="secondary" icon={Undo2} disabled={Boolean(busy)} onClick={() => run('unpublish', unpublishUpdate(id), 'Moved back to draft')}>Unpublish</Button>
                <Button variant="secondary" icon={Archive} disabled={Boolean(busy)} onClick={() => run('archive', archiveUpdate(id), 'Archived: hidden in the app')}>Archive</Button>
              </>
            )}
            {st === 'archived' && <Button variant="secondary" icon={RotateCcw} disabled={Boolean(busy)} onClick={() => run('unpublish', unpublishUpdate(id), 'Moved back to draft')}>Back to draft</Button>}
            {!news && (
              <Button variant="secondary" icon={busy === 'save' ? undefined : Save} onClick={save} disabled={Boolean(busy) || Boolean(uploadStep) || (!isNew && !dirty)}>
                {busy === 'save' && <Loader2 className="h-4 w-4 animate-spin" />}
                {isNew ? 'Save draft' : 'Save'}
              </Button>
            )}
            {update && st !== 'published' && (
              <Button icon={Send} disabled={Boolean(busy) || dirty} title={dirty ? 'Save your changes first' : undefined} onClick={() => { setOriginal(false); setNotify(true); setDialog('publish'); }}>
                Publish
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

      {update && <FeedPreview u={update} form={form} readOnly={news} />}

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
                  ['Court', update.court],
                ]}
              />
              {update.bodyMd ? (
                <div>
                  <p className="mb-2 text-xs font-medium tracking-wide text-ink-3 uppercase">Body</p>
                  <div className="rounded-lg border border-line p-4"><MarkdownPreview text={update.bodyMd} /></div>
                </div>
              ) : (
                <p className="text-sm text-ink-3">No article text is stored. People in the app tap through to read it on the publisher’s website.</p>
              )}
            </div>
          </Panel>
        ) : (
        <Panel className="lg:col-span-2">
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
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-medium text-ink-2">Body<span className="ml-0.5 text-oxblood">*</span></span>
                <div className="inline-flex rounded-lg bg-surface-sunk p-0.5 text-xs">
                  {['write', 'preview'].map((t) => (
                    <button key={t} type="button" onClick={() => setTab(t)} className={cn('rounded-md px-2.5 py-1 font-medium capitalize', tab === t ? 'bg-surface text-navy shadow-card' : 'text-ink-3')}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              {tab === 'write' ? (
                <FormField field={{ key: 'bodyMd', label: '', type: 'textarea', rows: 14, hint: 'Markdown: ## headings, **bold**, *italics*, - lists, [links](https://…). No HTML.' }} value={form.bodyMd} error={errs.bodyMd} onChange={set('bodyMd')} />
              ) : (
                <div className="min-h-[18rem] rounded-lg border border-line-strong p-4"><MarkdownPreview text={form.bodyMd} /></div>
              )}
            </div>
          </div>
        </Panel>
        )}

        <div className="space-y-6">
          {update && (
            <Panel title="Where it came from" subtitle={news ? 'Imported automatically from a news feed' : 'Written by our team'}>
              <div className="px-5 pb-5">
                <DetailList
                  items={[
                    ['Type', news ? 'News article' : 'Our write-up'],
                    ['Publisher', publisherOf(update)],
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
                {update.imageUrl && (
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
        title="Publish this update?"
        subtitle="It appears in the app's Updates feed straight away."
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

      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title="Delete this update?"
        confirmLabel="Delete update"
        message="Its bookmarks, revisions and PDF are deleted too. This cannot be undone."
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
                    setForm({ ...form, ...toForm(r.snapshot) });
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
      <ArrowLeft className="h-4 w-4" /> Legal updates
    </Link>
  );
}
