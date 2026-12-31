import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { FileText, Info, Loader2, Plus, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState } from '../components/ui/Panel';
import DataTable from '../components/ui/DataTable';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { errorClass, inputClass } from '../components/ui/FormField';
import { addToast } from '../store/slices/uiSlice';
import { selectIsSuper } from '../store/slices/authSlice';
import { fieldErrors } from '../store/apiThunk';
import { adminApi } from '../services/adminApi';
import { toErrorPayload } from '../services/api';
import { toList } from '../services/normalize';
import { formatIstDateTime } from '../config/coupons';
import { LEGAL_TITLE_MAX, SLUG_PATTERN, slugFromTitle, websiteErrorMessage } from '../config/website';
import { cn } from '../utils/helpers';

/** Draft / Live vN, plus "Changes not published" when the saved draft differs from the live version. */
export function LegalStatus({ page }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {page.status === 'published' ? <Badge tone="green">Live · version {page.version}</Badge> : <Badge tone="slate">Draft, never published</Badge>}
      {page.status === 'published' && page.hasUnpublishedChanges && <Badge tone="amber" dot={false}>Changes not published</Badge>}
    </span>
  );
}

function NewPageDialog({ onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!title.trim()) local.title = 'Give the page a title, e.g. “Cookie Policy”.';
    else if (title.trim().length > LEGAL_TITLE_MAX) local.title = `At most ${LEGAL_TITLE_MAX} characters.`;
    if (!SLUG_PATTERN.test(slug) || slug.length > 80) local.slug = 'Use lowercase letters and numbers joined by single hyphens, e.g. cookie-policy.';
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setError(null);
    try {
      const page = await adminApi.createLegalPage({ slug, title: title.trim() });
      onCreated(page);
    } catch (err) {
      const p = toErrorPayload(err);
      const fe = fieldErrors(p);
      if (p.code === 'SLUG_TAKEN') fe.slug = websiteErrorMessage(p);
      setErrs(fe);
      if (!Object.keys(fe).length) setError({ ...p, message: websiteErrorMessage(p) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="New legal page"
      subtitle="It starts as a draft. Nothing shows on the website until a Super Admin publishes it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="new-legal-page" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Create draft
          </Button>
        </>
      }
    >
      <form id="new-legal-page" onSubmit={submit} noValidate className="space-y-4">
        <ErrorState error={error} />
        <div>
          <label htmlFor="lp-title" className="mb-1.5 block text-sm font-medium text-ink-2">Title</label>
          <input
            id="lp-title"
            value={title}
            maxLength={LEGAL_TITLE_MAX + 20}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugFromTitle(e.target.value));
            }}
            placeholder="Cookie Policy"
            className={cn(inputClass, errs.title && errorClass)}
          />
          {errs.title && <p className="mt-1 text-xs text-oxblood">{errs.title}</p>}
        </div>
        <div>
          <label htmlFor="lp-slug" className="mb-1.5 block text-sm font-medium text-ink-2">Web address name</label>
          <div className={cn('flex items-center rounded-lg border bg-surface focus-within:border-navy focus-within:ring-2 focus-within:ring-navy/15', errs.slug ? 'border-oxblood/60' : 'border-line-strong')}>
            <input
              id="lp-slug"
              value={slug}
              maxLength={80}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
              }}
              placeholder="cookie-policy"
              className="w-full min-w-0 bg-transparent px-3 py-2 font-mono text-sm text-ink focus:outline-none"
            />
          </div>
          {errs.slug ? (
            <p className="mt-1 text-xs text-oxblood">{errs.slug}</p>
          ) : (
            <p className="mt-1 text-xs text-ink-3">The last part of the page’s web address, made from the title. It can’t be changed after creating the page.</p>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default function LegalPages() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isSuper = useSelector(selectIsSuper);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(toList(await adminApi.listLegalPages()).items);
    } catch (e) {
      setError(toErrorPayload(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const columns = [
    {
      key: 'title',
      label: 'Page',
      render: (p) => (
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
          <div className="min-w-0">
            <p className="font-medium text-ink">{p.title}</p>
            <p className="font-mono text-xs text-ink-3">{p.slug}</p>
          </div>
        </div>
      ),
    },
    { key: 'status', label: 'On the website', render: (p) => <LegalStatus page={p} /> },
    { key: 'publishedAt', label: 'Published', hideBelow: 'xl', render: (p) => <span className="whitespace-nowrap text-ink-3">{p.publishedAt ? formatIstDateTime(p.publishedAt) : '—'}</span> },
    {
      key: 'updatedAt',
      label: 'Last edited',
      render: (p) => (
        <div className="text-xs whitespace-nowrap text-ink-3">
          <p>{formatIstDateTime(p.updatedAt)}</p>
          {p.updatedBy && <p>by {p.updatedBy.name}</p>}
        </div>
      ),
    },
  ];

  const drafts = (items || []).filter((p) => p.status === 'draft').length;
  const pending = (items || []).filter((p) => p.status === 'published' && p.hasUnpublishedChanges).length;

  return (
    <div>
      <PageHeader
        title="Legal pages"
        subtitle="Terms, privacy policy and other pages on the website. Write and save a draft, then a Super Admin publishes it."
        actions={
          <>
            <Button variant="secondary" icon={RotateCw} onClick={load} disabled={loading}>Refresh</Button>
            <Button icon={Plus} onClick={() => setCreating(true)}>New page</Button>
          </>
        }
      />
      {items && (drafts > 0 || pending > 0) && (
        <p className="mb-4 flex items-start gap-2.5 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {drafts > 0 && `${drafts} page${drafts === 1 ? ' is' : 's are'} not on the website yet (the website shows “not found” for ${drafts === 1 ? 'it' : 'them'}). `}
            {pending > 0 && `${pending} live page${pending === 1 ? ' has' : 's have'} saved changes waiting to be published. `}
            {!isSuper && 'A Super Admin publishes pages.'}
          </span>
        </p>
      )}
      <Panel>
        <ErrorState error={error ? { ...error, message: websiteErrorMessage(error) } : null} onRetry={load} className="m-4" />
        <DataTable
          columns={columns}
          rows={(items || []).map((p) => ({ ...p, id: p.slug }))}
          loading={loading && !items}
          onRowClick={(p) => navigate(`/legal-pages/${encodeURIComponent(p.slug)}`)}
          emptyText="No legal pages yet"
        />
      </Panel>
      <p className="mt-3 text-xs text-ink-3">After publishing, the website can take up to 5 minutes to show the change.</p>

      {creating && (
        <NewPageDialog
          onClose={() => setCreating(false)}
          onCreated={(page) => {
            dispatch(addToast({ tone: 'success', message: `“${page.title}” created as a draft.` }));
            navigate(`/legal-pages/${encodeURIComponent(page.slug)}`);
          }}
        />
      )}
    </div>
  );
}
