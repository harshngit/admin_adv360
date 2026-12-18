import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, Flag, Loader2, MapPin, Phone, ShieldOff, XCircle } from 'lucide-react';
import Panel, { DetailList, ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import ReasonDialog from '../components/ui/ReasonDialog';
import { closeSos, fetchSosIncident, reviewFalseAlert } from '../store/slices/sosSlice';
import { addToast } from '../store/slices/uiSlice';
import { humanize } from '../services/normalize';
import { SOS_TONE, SosCategory } from './SosMonitor';
import { formatDateTime } from '../utils/helpers';

// Rendered in their own sections; anything else the API sends is listed under "Other details".
const SHOWN = new Set([
  'id', 'code', 'status', 'statusLabel', 'open', 'category', 'band', 'createdAt', 'raisedAt', 'activatedAt', 'endedAt', 'resolution',
  'countdownEndsAt', 'counts', 'responders', 'participants', 'chatThreadId', 'lastLocation', 'location', 'addressText', 'note',
  'videoAvailable', 'requester', 'user', 'raisedBy', 'requesterName', 'requesterId', 'requesterPhone', 'falseAlertReports', 'reports',
  'falseAlertReported', 'calls', 'timeline', 'myRole',
]);

const timeOf = (e) => e.at || e.createdAt || e.time || e.timestamp;

export default function SosDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { data: s, status, error } = useSelector((st) => st.sos.current);
  const [dialog, setDialog] = useState(null); // 'close' | 'confirm' | 'dismiss'

  useEffect(() => {
    dispatch(fetchSosIncident(id));
  }, [dispatch, id]);

  const loaded = s && s.id === id;
  const back = (
    <Link to="/sos" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> SOS monitor
    </Link>
  );

  if (!loaded) {
    return (
      <div>
        {back}
        {status === 'failed' ? (
          <ErrorState error={error} onRetry={() => dispatch(fetchSosIncident(id))} />
        ) : (
          <p className="flex items-center gap-2 py-16 text-sm text-ink-3"><Loader2 className="h-4 w-4 animate-spin" /> Loading incident…</p>
        )}
      </div>
    );
  }

  const others = Object.entries(s).filter(
    ([k, v]) => !SHOWN.has(k) && v !== null && v !== '' && ['string', 'number', 'boolean'].includes(typeof v),
  );
  const mapUrl = s.location && `https://www.google.com/maps?q=${s.location.lat},${s.location.lng}`;
  const pendingFalse = s.falseAlertReported && s.status !== 'false_alert';

  return (
    <div className="space-y-6">
      <div>
        {back}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <SosCategory category={s.category} />
            <div>
              <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink">
                SOS {s.code || s.id.slice(0, 8)}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-3">
                <Badge tone={SOS_TONE[s.status] || 'slate'}>{s.statusLabel}</Badge>
                <span>Raised {formatDateTime(s.createdAt)}</span>
                {s.resolution && <span>· {humanize(s.resolution)}</span>}
              </p>
            </div>
          </div>
          {s.open && (
            <Button variant="danger" icon={XCircle} onClick={() => setDialog('close')}>Close SOS</Button>
          )}
        </div>
      </div>

      {pendingFalse && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber/30 bg-amber-soft p-4 sm:flex-row sm:items-center">
          <Flag className="h-5 w-5 shrink-0 text-amber" />
          <div className="flex-1 text-sm">
            <p className="font-semibold text-ink">Reported as a false alert</p>
            <p className="text-ink-2">
              Confirming gives the requester a 24-hour SOS cooldown; two confirmed in 90 days suspends their SOS.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setDialog('dismiss')}>Dismiss reports</Button>
            <Button variant="danger" onClick={() => setDialog('confirm')}>Confirm false alert</Button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Incident">
            <div className="px-5 pb-5">
              <DetailList
                items={[
                  ['Requester', s.requesterName],
                  ['Phone', s.requesterPhone && <a href={`tel:${s.requesterPhone}`} className="inline-flex items-center gap-1 text-navy hover:underline"><Phone className="h-3.5 w-3.5" />{s.requesterPhone}</a>],
                  ['Category', s.category],
                  ['Band', s.band],
                  ['Activated', s.activatedAt && formatDateTime(s.activatedAt)],
                  ['Ended', s.endedAt && formatDateTime(s.endedAt)],
                  ['Address', s.addressText, { full: true }],
                  ['Location', mapUrl && (
                    <a href={mapUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-navy hover:underline">
                      <MapPin className="h-3.5 w-3.5" /> {s.location.lat.toFixed(5)}, {s.location.lng.toFixed(5)} <ExternalLink className="h-3 w-3" />
                    </a>
                  )],
                  ['Note from requester', s.note, { full: true }],
                  ...others.map(([k, v]) => [humanize(k), typeof v === 'boolean' ? (v ? 'Yes' : 'No') : /At$/.test(k) ? formatDateTime(v) : String(v)]),
                ]}
              />
            </div>
          </Panel>

          {s.timeline.length > 0 && (
            <Panel title="Timeline">
              <ol className="space-y-3 px-5 pb-5">
                {s.timeline.map((e, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-navy/50" />
                    <span className="flex-1 text-ink-2">{e.label || humanize(e.key || e.type || e.event)}</span>
                    <span className="text-xs text-ink-3">{timeOf(e) ? formatDateTime(timeOf(e)) : ''}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}

          {s.calls.length > 0 && (
            <Panel title="Calls">
              <ul className="divide-y divide-line border-t border-line">
                {s.calls.map((c) => (
                  <li key={c.callId || c.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                    <span className="text-ink-2">{formatDateTime(c.startedAt)}</span>
                    <Badge tone={c.status === 'ended' || c.status === 'active' ? 'green' : 'slate'} dot={false}>{humanize(c.status)}</Badge>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title="Responders">
            <div className="grid grid-cols-4 gap-2 px-5 pb-4 text-center">
              {['notified', 'seen', 'accepted', 'reached'].map((k) => (
                <div key={k} className="rounded-xl bg-surface-sunk py-2">
                  <p className="text-lg font-semibold text-ink">{s.counts[k]}</p>
                  <p className="text-[11px] text-ink-3">{humanize(k)}</p>
                </div>
              ))}
            </div>
            <ul className="divide-y divide-line border-t border-line">
              {s.responders.length === 0 && <li className="px-5 py-4 text-sm text-ink-3">Nobody has accepted yet.</li>}
              {s.responders.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <span className="truncate text-ink">{r.name || 'Advocate'}</span>
                  <span className="flex items-center gap-1.5 text-xs text-ink-3">
                    {r.distanceKm != null && `${r.distanceKm.toFixed(1)} km`}
                    <Badge tone={r.status === 'reached' ? 'green' : 'blue'} dot={false}>{humanize(r.status)}</Badge>
                    {r.reachConfirmed && <CheckCircle2 className="h-3.5 w-3.5 text-green" aria-label="Reach confirmed" />}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          {s.falseAlertReports.length > 0 && (
            <Panel title="False-alert reports">
              <ul className="divide-y divide-line border-t border-line">
                {s.falseAlertReports.map((r, i) => (
                  <li key={r.id || i} className="px-5 py-2.5 text-sm">
                    <p className="text-ink">{r.reporter?.name || r.reporterName || 'Responder'}</p>
                    {(r.note || r.reason) && <p className="text-xs text-ink-3">{r.note || r.reason}</p>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {s.requesterId && (
            <p className="flex items-start gap-2 text-xs text-ink-3">
              <ShieldOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              To suspend this person's SOS or lift their daily limit, open them in App users.
            </p>
          )}
        </div>
      </div>

      <ReasonDialog
        open={dialog === 'close'}
        onClose={() => setDialog(null)}
        title="Close this SOS?"
        subtitle="Use this when the situation is over but nobody marked it safe."
        min={3}
        max={500}
        confirmLabel="Close SOS"
        tone="danger"
        placeholder="Confirmed safe by phone."
        onSubmit={async (reason) => {
          await dispatch(closeSos({ id, reason })).unwrap();
          dispatch(addToast({ message: 'SOS closed' }));
        }}
      />
      <ReasonDialog
        open={dialog === 'confirm' || dialog === 'dismiss'}
        onClose={() => setDialog(null)}
        title={dialog === 'confirm' ? 'Confirm this was a false alert?' : 'Dismiss the false-alert reports?'}
        subtitle={
          dialog === 'confirm'
            ? 'The incident ends as a false alert and the requester gets a 24-hour cooldown.'
            : 'The reports are closed. Nothing happens to the requester.'
        }
        label="Note"
        required={false}
        max={500}
        confirmLabel={dialog === 'confirm' ? 'Confirm false alert' : 'Dismiss reports'}
        tone={dialog === 'confirm' ? 'danger' : 'primary'}
        onSubmit={async (note) => {
          const res = await dispatch(reviewFalseAlert({ id, decision: dialog, note })).unwrap();
          dispatch(
            addToast({
              message: dialog === 'confirm'
                ? res.requesterSuspended ? 'Confirmed. This was their second in 90 days, so their SOS is now suspended.' : 'Confirmed as a false alert'
                : 'Reports dismissed',
              tone: 'info',
            }),
          );
        }}
      />
    </div>
  );
}
