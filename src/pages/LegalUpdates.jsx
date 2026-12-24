import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, ExternalLink, FileText, Newspaper, PenLine, Plus, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import NewsImage from '../components/NewsImage';
import { Segmented } from '../components/ui/FormSteps';
import { fetchMoreUpdates, fetchUpdates } from '../store/slices/legalUpdatesSlice';
import { selectRoles } from '../store/slices/authSlice';
import { canAccess } from '../config/resources';
import { humanize } from '../services/normalize';
import { compact } from '../utils/hooks';
import { formatDate } from '../utils/helpers';

// Blogs: draft → published → archived. Imported news: waiting for review (pending) → published / rejected.
const TABS = {
  editorial: [
    { value: '', label: 'All' },
    { value: 'draft', label: 'Drafts' },
    { value: 'published', label: 'Published' },
    { value: 'archived', label: 'Archived' },
  ],
  news: [
    { value: '', label: 'All' },
    { value: 'pending', label: 'Waiting for review' },
    { value: 'published', label: 'Published' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'archived', label: 'Archived' },
  ],
};
const TYPES = [
  { value: 'editorial', label: 'Blogs' },
  { value: 'news', label: 'Imported news' },
];
export const UPDATE_TONE = { draft: 'amber', published: 'green', archived: 'slate', rejected: 'red', pending: 'blue', pending_review: 'blue' };
export const UPDATE_STATUS_LABEL = { pending: 'Waiting for review', pending_review: 'Waiting for review' };
export const statusLabel = (s) => UPDATE_STATUS_LABEL[s] || humanize(s);
export const UPDATE_CATEGORIES = ['judgment', 'legislation', 'notification', 'court_practice', 'bar_council', 'other'];

/** Imported from a news feed (vs. a blog written by an admin). Imported news can't be edited. */
export const isNews = (u) => u?.sourceType === 'news';
/** Who to credit: the news publisher, else the source line. */
export const publisherOf = (u) => u?.publisher || u?.source || 'Advo360 Editorial';
/** The original article for news, else the source link. */
export const originalLinkOf = (u) => u?.originalUrl || u?.sourceUrl || null;
/** Cover photo: a blog's signed cover link (short-lived: show it, never save it), else the news photo. */
export const coverOf = (u) => u?.coverImage?.url || u?.imageUrl || null;

/** One update as a news box: photo, title, summary and where it came from. */
function NewsCard({ u }) {
  const news = isNews(u);
  const link = originalLinkOf(u);
  const when = u.publishedAt || u.updatedAt;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-card-edge bg-surface shadow-card transition hover:-translate-y-0.5 hover:shadow-raised">
      <div className="relative">
        <NewsImage src={coverOf(u)} alt="" label={news ? publisherOf(u) : 'Blog'} className="aspect-video w-full" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <Badge tone={UPDATE_TONE[u.status] || 'slate'} className="bg-surface/95 shadow-card backdrop-blur">{statusLabel(u.status)}</Badge>
          <Badge tone={news ? 'blue' : 'brass'} dot={false} className="bg-surface/95 shadow-card backdrop-blur">
            {news ? 'News' : 'Blog'}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-[11px] font-semibold tracking-wider text-navy uppercase">
          {[humanize(u.category), u.court].filter(Boolean).join(' · ')}
        </p>
        <h3 className="mt-1.5 line-clamp-2 font-display text-lg leading-snug font-semibold text-ink">
          {/* The whole card opens the update; the "Original" link below sits above this overlay. */}
          <Link to={`/legal-updates/${encodeURIComponent(u.id)}`} className="after:absolute after:inset-0 focus:outline-none">
            {u.title || 'Untitled update'}
          </Link>
        </h3>
        {u.excerpt && <p className="mt-1.5 line-clamp-3 text-sm leading-6 text-ink-3">{u.excerpt}</p>}

        <div className="mt-auto flex items-center gap-2 pt-4 text-xs text-ink-3">
          {/* News credits the publisher; a blog shows who wrote it. */}
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-sunk text-[10px] font-semibold text-ink-2">
            {(news ? publisherOf(u) : u.author?.name || 'A').charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 truncate font-medium text-ink-2">{news ? publisherOf(u) : `By ${u.author?.name || 'an admin'}`}</span>
          {when && <span className="shrink-0">· {formatDate(when)}</span>}
          {u.readMins ? (
            <span className="flex shrink-0 items-center gap-1">
              · <Clock className="h-3 w-3" /> {u.readMins} min
            </span>
          ) : null}
          {u.file && <FileText className="h-3.5 w-3.5 shrink-0 text-ink-3" aria-label="Has PDF" />}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noreferrer noopener"
              className="relative z-10 ml-auto inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 font-medium text-navy hover:bg-navy-soft"
              title="Open the original article"
            >
              Original <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
        {u.attribution && <p className="mt-2 truncate text-[11px] text-ink-4">{u.attribution}</p>}
      </div>
    </article>
  );
}

export default function LegalUpdates() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, nextCursor, status, moreStatus, error, params } = useSelector((s) => s.legalUpdates);
  const roles = useSelector(selectRoles);
  const canNews = canAccess(roles, ['Moderator']); // verifiers write blogs but don't see imported news
  const isSuper = canAccess(roles, []);
  const [type, setType] = useState(canNews && params.sourceType === 'news' ? 'news' : 'editorial');
  const [tab, setTab] = useState(params.status || '');
  const news = type === 'news';
  const changeType = (t) => {
    setType(t);
    setTab('');
  };

  const query = useMemo(() => compact({ sourceType: type, status: tab, limit: 20 }), [type, tab]);
  const load = () => dispatch(fetchUpdates(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  return (
    <div>
      <PageHeader
        title="News & blogs"
        subtitle={
          news
            ? 'News imported automatically for the app’s News section. It can’t be edited: approve it to show it, or reject, archive or delete it.'
            : `Blogs written by admins for the Blogs tab in the app’s News section. ${isSuper ? 'You can see and edit every blog.' : 'You see the blogs you wrote.'}`
        }
        actions={
          <>
            <Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>
            <Button icon={Plus} onClick={() => navigate('/legal-updates/new')}>Write a blog</Button>
          </>
        }
      />
      {canNews && (
        <div className="mb-4">
          <Segmented label="Show" options={TYPES} value={type} onChange={changeType} />
        </div>
      )}
      <Panel>
        <Tabs tabs={TABS[type]} value={tab} onChange={setTab} />
        <div className="p-4">
          <ErrorState error={status === 'failed' ? error : null} onRetry={load} className="mb-4" />
          {status === 'loading' && !items.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-card-edge">
                  <div className="aspect-video animate-pulse bg-surface-sunk" />
                  <div className="space-y-2 p-4">
                    <div className="h-3 w-1/3 animate-pulse rounded bg-surface-sunk" />
                    <div className="h-5 w-5/6 animate-pulse rounded bg-surface-sunk" />
                    <div className="h-3 w-full animate-pulse rounded bg-surface-sunk" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length ? (
            <div className={`grid gap-5 transition sm:grid-cols-2 xl:grid-cols-3 ${status === 'loading' ? 'opacity-60' : ''}`}>
              {items.map((u) => <NewsCard key={u.id} u={u} />)}
            </div>
          ) : (
            status !== 'failed' && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-line-strong px-6 py-14 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-sunk text-ink-3">
                  {news ? <Newspaper className="h-6 w-6" /> : <PenLine className="h-6 w-6" />}
                </span>
                <p className="text-sm text-ink-2">{tab ? 'Nothing here.' : news ? 'No imported news yet.' : 'No blogs yet.'}</p>
                {!tab && !news && <Button icon={Plus} onClick={() => navigate('/legal-updates/new')}>Write the first blog</Button>}
              </div>
            )
          )}
        </div>
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreUpdates())} noun={news ? 'news items' : 'blogs'} />
      </Panel>
    </div>
  );
}
