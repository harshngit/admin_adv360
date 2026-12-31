import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, History, Loader2, Lock, Save, Send, Trash2 } from 'lucide-react';
import Panel, { ErrorState } from '../components/ui/Panel';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { errorClass, inputClass } from '../components/ui/FormField';
import MarkdownEditor, { MarkdownPreview } from '../components/MarkdownEditor';
import { LegalStatus } from './LegalPages';
import { addToast } from '../store/slices/uiSlice';
import { selectIsSuper } from '../store/slices/authSlice';
import { fieldErrors } from '../store/apiThunk';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { formatIstDateTime } from '../config/coupons';
import { LEGAL_CONTENT_MAX, LEGAL_TITLE_MAX, legalContentProblem, websiteErrorMessage } from '../config/website';
import { cn } from '../utils/helpers';

function BackLink() {
  return (
    <Link to="/legal-pages" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Legal pages
    </Link>
  );
}

/**
 * Edit one legal page. Saving changes only the draft; the website keeps showing the live version until a
 * Super Admin publishes (each publish becomes a new version; old ones are kept).
 */
export default function LegalPageEditor() {
  const { slug } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isSuper = useSelector(selectIsSuper);
  const [page, setPage] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // save | publish | delete
  const [dialog, setDialog] = useState(null); // publish | delete
  const [viewing, setViewing] = useState(null); // { version, loading, data }

  const fill = (p) => {
    setPage(p);
    setTitle(p.title);
    setContent(p.content || '');
  };
  const load = () => {
    setError(null);
    adminApi.getLegalPage(slug).then(fill).catch((e) => setError(toErrorPayload(e)));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [slug]);

  if (!page) {
    return (
      <div>
        <BackLink />
        {error ? (
          <ErrorState error={{ ...error, message: websiteErrorMessage(error) }} onRetry={error.status === 404 ? undefined : load} />
        ) : (
          <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading page…</p>
        )}
      </div>
    );
  }

  const dirty = title.trim() !== page.title || content !== (page.content || '');
  const neverPublished = page.status === 'draft' && !page.versions?.length;

  const save = async () => {
    const local = {};
    if (!title.trim()) local.title = 'Give the page a title.';
    else if (title.trim().length > LEGAL_TITLE_MAX) local.title = `At most ${LEGAL_TITLE_MAX} characters.`;
    const problem = legalContentProblem(content);
    if (problem) local.content = problem;
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy('save');
    setError(null);
    try {
      fill(await adminApi.saveLegalPage(slug, { title: title.trim(), content }));
      dispatch(addToast({ tone: 'success', message: page.status === 'published' ? 'Draft saved. The website still shows the live version until you publish.' : 'Draft saved.' }));
    } catch (e) {
      const p = toErrorPayload(e);
      setErrs(fieldErrors(p));
      setError({ ...p, message: websiteErrorMessage(p) });
    } finally {
      setBusy(null);
    }
  };

  const publish = async () => {
    setDialog(null);
    setBusy('publish');
    setError(null);
    try {
      const p = await adminApi.publishLegalPage(slug);
      fill(p);
      dispatch(addToast({ tone: 'success', message: `Published as version ${p.version}. The website shows it within 5 minutes.` }));
    } catch (e) {
      const p = toErrorPayload(e);
      setError({ ...p, message: websiteErrorMessage(p) });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setDialog(null);
    setBusy('delete');
    try {
      await adminApi.deleteLegalPage(slug);
      dispatch(addToast({ tone: 'success', message: `“${page.title}” deleted.` }));
      navigate('/legal-pages', { replace: true });
    } catch (e) {
      const p = toErrorPayload(e);
      setError({ ...p, message: websiteErrorMessage(p) });
      setBusy(null);
    }
  };

  const viewVersion = async (v) => {
    setViewing({ version: v, loading: true });
    try {
      setViewing({ version: v, data: await adminApi.getLegalPageVersion(slug, v) });
    } catch (e) {
      setViewing(null);
      dispatch(addToast({ tone: 'error', message: websiteErrorMessage(toErrorPayload(e)) }));
    }
  };

  const publishBlocked = dirty ? 'Save your changes first' : page.status === 'published' && !page.hasUnpublishedChanges ? 'No changes since the live version' : !content.trim() ? 'The page is empty' : null;

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          <div className="min-w-0 lg:flex-1">
            <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight wrap-break-word text-ink">{title.trim() || page.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-3">
              <LegalStatus page={page} />
              <span className="font-mono text-xs">{page.slug}</span>
              <span>· last edited {formatIstDateTime(page.updatedAt)}{page.updatedBy ? ` by ${page.updatedBy.name}` : ''}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:flex-nowrap lg:pt-1">
            {neverPublished && (
              <Button variant="ghost" icon={Trash2} className="text-oxblood hover:bg-oxblood-soft hover:text-oxblood" disabled={Boolean(busy)} onClick={() => setDialog('delete')}>
                Delete
              </Button>
            )}
            <Button variant="secondary" icon={busy === 'save' ? undefined : Save} onClick={save} disabled={Boolean(busy) || !dirty}>
              {busy === 'save' && <Loader2 className="h-4 w-4 animate-spin" />}
              Save draft
            </Button>
            {isSuper ? (
              <Button icon={busy === 'publish' ? undefined : Send} onClick={() => setDialog('publish')} disabled={Boolean(busy) || Boolean(publishBlocked)} title={publishBlocked || undefined}>
                {busy === 'publish' && <Loader2 className="h-4 w-4 animate-spin" />}
                {page.status === 'published' ? 'Publish changes' : 'Publish'}
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-sunk px-3 py-2 text-xs text-ink-3" title="Only a Super Admin can publish">
                <Lock className="h-3.5 w-3.5" /> A Super Admin publishes
              </span>
            )}
          </div>
        </div>
      </div>

      <ErrorState error={error} />
      {page.status === 'published' && (dirty || page.hasUnpublishedChanges) && (
        <p className="rounded-xl bg-amber-soft px-3.5 py-3 text-sm text-amber">
          The website shows version {page.version}. {dirty ? 'Save your changes, then publish them' : 'Your saved changes aren’t live yet: publish them'} to update the website.
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel>
          <div className="space-y-5 p-5">
            <div>
              <label htmlFor="lp-edit-title" className="mb-1.5 block text-sm font-medium text-ink-2">Title</label>
              <input
                id="lp-edit-title"
                value={title}
                maxLength={LEGAL_TITLE_MAX + 20}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errs.title) setErrs((p) => ({ ...p, title: undefined }));
                }}
                className={cn(inputClass, errs.title && errorClass)}
              />
              {errs.title && <p className="mt-1 text-xs text-oxblood">{errs.title}</p>}
            </div>
            <MarkdownEditor
              id="lp-content"
              label="Page text"
              value={content}
              onChange={(v) => {
                setContent(v);
                if (errs.content) setErrs((p) => ({ ...p, content: undefined }));
              }}
              error={errs.content}
              rows={22}
              placeholder="Write the page here. Use the buttons above for headings, bold text and lists. Links must start with https:// or mailto:"
            />
            <p className={cn('text-right text-xs', content.length > LEGAL_CONTENT_MAX ? 'text-oxblood' : 'text-ink-4')}>
              {content.length.toLocaleString('en-IN')} / {LEGAL_CONTENT_MAX.toLocaleString('en-IN')} characters
            </p>
          </div>
        </Panel>

        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <Panel title="On the website">
            <div className="space-y-2 px-5 pb-5 text-sm">
              {page.status === 'published' ? (
                <>
                  <p className="text-ink-2">Version <span className="font-semibold text-ink">{page.version}</span> is live, published {formatIstDateTime(page.publishedAt)}.</p>
                  <p className="text-xs text-ink-3">A new publish can take up to 5 minutes to show on the website.</p>
                </>
              ) : (
                <p className="text-ink-2">Not published yet. The website shows “not found” for this page until it is published.</p>
              )}
            </div>
          </Panel>

          <Panel title="Version history" subtitle="Every published version, newest first">
            {page.versions?.length ? (
              <ul className="divide-y divide-line px-5 pb-3">
                {page.versions.map((v) => (
                  <li key={v.version} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        Version {v.version}
                        {v.version === page.version && <span className="ml-1.5 text-xs font-normal text-green">live</span>}
                      </p>
                      <p className="truncate text-xs text-ink-3">{formatIstDateTime(v.publishedAt)}{v.publishedBy ? ` · ${v.publishedBy.name}` : ''}</p>
                    </div>
                    <Button variant="ghost" icon={Eye} className="shrink-0 px-2.5 py-1 text-xs" onClick={() => viewVersion(v.version)}>View</Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 px-5 pb-5 text-sm text-ink-3"><History className="h-4 w-4" /> No published versions yet.</p>
            )}
          </Panel>
        </aside>
      </div>

      <Modal
        open={dialog === 'publish'}
        onClose={() => setDialog(null)}
        size="sm"
        title={page.status === 'published' ? 'Publish these changes?' : 'Publish this page?'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button icon={Send} onClick={publish}>Publish</Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-2">
          “{page.title}” becomes version {page.version + 1} and replaces what the website shows (within 5 minutes). Earlier versions stay in the history.
        </p>
      </Modal>
      <ConfirmDialog
        open={dialog === 'delete'}
        title="Delete this page?"
        message="It has never been published, so nothing changes on the website. This cannot be undone."
        confirmLabel="Delete page"
        onClose={() => setDialog(null)}
        onConfirm={remove}
      />

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        size="lg"
        title={viewing ? `Version ${viewing.version}${viewing.data ? `: ${viewing.data.title}` : ''}` : ''}
        subtitle={viewing?.data ? `Published ${formatIstDateTime(viewing.data.publishedAt)}${viewing.data.publishedBy ? ` by ${viewing.data.publishedBy.name}` : ''}` : undefined}
        footer={
          <>
            {viewing?.data && (
              <Button
                variant="ghost"
                className="mr-auto"
                onClick={() => {
                  setTitle(viewing.data.title);
                  setContent(viewing.data.content);
                  setViewing(null);
                  dispatch(addToast({ tone: 'info', message: `Version ${viewing.version} loaded into the editor. Save it, then publish, to make it live again.` }));
                }}
              >
                Load into the editor
              </Button>
            )}
            <Button variant="secondary" onClick={() => setViewing(null)}>Close</Button>
          </>
        }
      >
        {viewing?.loading ? (
          <p className="flex items-center gap-2 py-8 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : (
          viewing?.data && <MarkdownPreview text={viewing.data.content} />
        )}
      </Modal>
    </div>
  );
}
