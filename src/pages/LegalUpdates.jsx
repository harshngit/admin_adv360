import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, ExternalLink, FileText, Newspaper, Plus, RotateCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Panel, { ErrorState, LoadMore } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import NewsImage from '../components/NewsImage';
import { fetchMoreUpdates, fetchUpdates } from '../store/slices/legalUpdatesSlice';
import { humanize } from '../services/normalize';
import { compact } from '../utils/hooks';
import { formatDate } from '../utils/helpers';

const TABS = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];
export const UPDATE_TONE = { draft: 'amber', published: 'green', archived: 'slate', rejected: 'red', pending: 'blue', pending_review: 'blue' };
export const UPDATE_CATEGORIES = ['judgment', 'legislation', 'notification', 'court_practice', 'bar_council', 'other'];

/** Imported from a news feed (vs. written by our team). */
export const isNews = (u) => u?.sourceType === 'news' || Boolean(u?.importedAt);
/** Who to credit: the news publisher, else the source line. */
export const publisherOf = (u) => u?.publisher || u?.source || 'Advo360 Editorial';
/** The original article for news, else the source link. */
export const originalLinkOf = (u) => u?.originalUrl || u?.sourceUrl || null;

/** One update as a news box: photo, title, summary and where it came from. */
function NewsCard({ u }) {
  const news = isNews(u);
  const link = originalLinkOf(u);
  const when = u.publishedAt || u.updatedAt;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-card-edge bg-surface shadow-card transition hover:-translate-y-0.5 hover:shadow-raised">
      <div className="relative">
        <NewsImage src={u.imageUrl} alt="" label={publisherOf(u)} className="aspect-video w-full" />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <Badge tone={UPDATE_TONE[u.status] || 'slate'} className="bg-surface/95 shadow-card backdrop-blur">{humanize(u.status)}</Badge>
          <Badge tone={news ? 'blue' : 'brass'} dot={false} className="bg-surface/95 shadow-card backdrop-blur">
            {news ? 'News' : 'Our write-up'}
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
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-sunk text-[10px] font-semibold text-ink-2">
            {publisherOf(u).charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 truncate font-medium text-ink-2">{publisherOf(u)}</span>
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
  const [tab, setTab] = useState(params.status || '');

  const query = useMemo(() => compact({ status: tab, limit: 20 }), [tab]);
  const load = () => dispatch(fetchUpdates(query));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    load();
  }, [dispatch, query]);

  return (
    <div>
      <PageHeader
        title="Legal updates"
        subtitle="News and short write-ups for the app's Updates feed. News links to the original article; write-ups are our own words."
        actions={
          <>
            <Button variant="secondary" icon={RotateCw} onClick={load} disabled={status === 'loading'}>Refresh</Button>
            <Button icon={Plus} onClick={() => navigate('/legal-updates/new')}>New update</Button>
          </>
        }
      />
      <Panel>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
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
                  <Newspaper className="h-6 w-6" />
                </span>
                <p className="text-sm text-ink-2">{tab ? 'Nothing here.' : 'No legal updates yet.'}</p>
                {!tab && <Button icon={Plus} onClick={() => navigate('/legal-updates/new')}>Write the first one</Button>}
              </div>
            )
          )}
        </div>
        <LoadMore count={items.length} hasMore={Boolean(nextCursor)} loading={moreStatus === 'loading'} onLoadMore={() => dispatch(fetchMoreUpdates())} noun="updates" />
      </Panel>
    </div>
  );
}
