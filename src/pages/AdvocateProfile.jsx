import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, ExternalLink, Loader2, RotateCcw } from 'lucide-react';
import Panel, { DetailList, ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import FormField from '../components/ui/FormField';
import { Avatar } from '../components/ui/PersonCell';
import CreditsPanel from '../components/CreditsPanel';
import { fetchAdvocate, reinstateAdvocate, suspendAdvocate } from '../store/slices/advocatesSlice';
import { selectIsSuper } from '../store/slices/authSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { councilName, humanize, VERIFICATION_STATUS } from '../services/normalize';
import { verificationTone } from './Verifications';
import { formatDate, formatDateTime } from '../utils/helpers';

const TONE = { verified: 'brass', suspended: 'red', pending: 'amber', rejected: 'red', not_started: 'slate' };

export default function AdvocateProfile() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isSuper = useSelector(selectIsSuper);
  const entry = useSelector((s) => s.advocates.byId[id]);
  const [dialog, setDialog] = useState(null);
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(fetchAdvocate(id));
  }, [dispatch, id]);

  const a = entry?.data;
  const toast = (message, tone = 'success') => dispatch(addToast({ message, tone }));

  const suspend = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 10) {
      setErrs({ reason: 'Write at least 10 characters explaining why.' });
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await dispatch(suspendAdvocate({ id, reason: reason.trim() })).unwrap();
      toast(`${a.name} suspended`, 'info');
      setDialog(null);
    } catch (err) {
      setErrs(fieldErrors(err));
      setFormError(err);
    } finally {
      setBusy(false);
    }
  };

  const reinstate = async () => {
    setBusy(true);
    try {
      await dispatch(reinstateAdvocate(id)).unwrap();
      toast(`${a.name} reinstated`);
      setDialog(null);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <button type="button" onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Back
    </button>
  );

  if (!a) {
    return (
      <div>
        {back}
        {entry?.status === 'failed' ? (
          <ErrorState error={entry.error} onRetry={() => dispatch(fetchAdvocate(id))} />
        ) : (
          <div className="flex items-center gap-2 py-16 text-sm text-ink-3">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading advocate…
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        {back}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={a.name} size="h-14 w-14 text-base" />
            <div>
              <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink">{a.name}</h1>
              <p className="mt-1 flex items-center gap-2 text-sm text-ink-3">
                <Badge tone={TONE[a.status] || 'slate'}>{a.statusLabel || 'Unknown'}</Badge>
                {a.enrolmentNo && <span className="font-mono text-xs">{a.enrolmentNo}</span>}
              </p>
            </div>
          </div>
          {isSuper && (
            <div className="flex gap-2">
              {a.suspended ? (
                <Button variant="secondary" icon={RotateCcw} onClick={() => setDialog('reinstate')}>Reinstate</Button>
              ) : (
                a.status === 'verified' && (
                  <Button
                    variant="danger"
                    icon={Ban}
                    onClick={() => {
                      setReason('');
                      setErrs({});
                      setFormError(null);
                      setDialog('suspend');
                    }}
                  >
                    Suspend
                  </Button>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {a.suspended && (
        <div className="rounded-2xl border border-oxblood/20 bg-oxblood-soft px-4 py-3 text-sm text-oxblood">
          <p className="font-semibold">Suspended{a.suspendedAt ? ` on ${formatDateTime(a.suspendedAt)}` : ''}</p>
          {a.suspensionReason && <p className="mt-0.5 text-ink-2">{a.suspensionReason}</p>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Profile" className="lg:col-span-2">
          <div className="px-5 pb-5">
            <DetailList
              items={[
                ['Account name', a.fullName],
                ['Name on the roll', a.rollName],
                ['Enrolment number', a.enrolmentNo, { mono: true }],
                ['State Bar Council', a.council ? `${councilName(a.council)} (${a.council})` : null],
                ['Email', a.email],
                ['Mobile', a.phone],
                ['Account status', humanize(a.accountStatus)],
                ['Verified on', a.verifiedAt && formatDateTime(a.verifiedAt)],
                ['Joined', a.createdAt && formatDate(a.createdAt)],
                ['Advocate ID', a.id, { mono: true }],
              ]}
            />
          </div>
        </Panel>

        <div className="space-y-6">
          <Panel title="Digital ID">
            <div className="px-5 pb-5 text-sm">
              {a.digitalId ? (
                <div className="space-y-2">
                  <p className="font-mono text-base font-semibold text-ink">{a.digitalId.idNumber}</p>
                  <p className="flex items-center gap-2 text-ink-3">
                    <Badge tone={a.digitalId.status === 'active' ? 'brass' : 'red'}>{humanize(a.digitalId.status)}</Badge>
                    Issued {formatDate(a.digitalId.issuedAt)}
                  </p>
                  {a.digitalId.revokedAt && <p className="text-ink-3">Revoked {formatDateTime(a.digitalId.revokedAt)}</p>}
                  {a.digitalId.qrUrl && (
                    <a href={a.digitalId.qrUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-navy hover:underline">
                      Public verification page <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-ink-3">Not issued yet. It is issued when a submission is approved.</p>
              )}
            </div>
          </Panel>

          {isSuper && <CreditsPanel advocateId={a.id} />}

          <Panel title="Submissions">
            <ul className="divide-y divide-line border-t border-line">
              {a.submissions.length === 0 && <li className="px-5 py-4 text-sm text-ink-3">No submissions</li>}
              {a.submissions.map((s) => (
                <li key={s.id}>
                  <Link to={`/verifications/${encodeURIComponent(s.id)}`} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-surface-sunk/60">
                    <span className="text-ink-2">{formatDateTime(s.submittedAt)}</span>
                    <Badge tone={verificationTone(s.status)}>{VERIFICATION_STATUS[s.status] || humanize(s.status)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <p className="text-xs text-ink-3">
        Need the full history? See this advocate in the{' '}
        <Link to={`/audit-log?targetType=advocate&targetId=${encodeURIComponent(a.id)}`} className="font-medium text-navy hover:underline">
          audit log
        </Link>
        .
      </p>

      <Modal
        open={dialog === 'suspend'}
        onClose={() => setDialog(null)}
        title={`Suspend ${a.name}?`}
        subtitle="They lose verified status until reinstated."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button type="submit" form="suspend-form" variant="danger" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Suspend advocate
            </Button>
          </>
        }
      >
        <form id="suspend-form" onSubmit={suspend} noValidate className="space-y-4">
          <ErrorState error={formError} />
          <FormField
            field={{ key: 'reason', label: 'Reason', type: 'textarea', rows: 4, required: true, hint: 'At least 10 characters. Recorded in the audit log.' }}
            value={reason}
            error={errs.reason}
            onChange={setReason}
          />
        </form>
      </Modal>

      <Modal
        open={dialog === 'reinstate'}
        onClose={() => setDialog(null)}
        title={`Reinstate ${a.name}?`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={reinstate} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Reinstate
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-2">This lifts the suspension and restores their verified status.</p>
      </Modal>
    </div>
  );
}
