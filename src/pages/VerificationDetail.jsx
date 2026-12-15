import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, BadgeCheck, CircleX, ExternalLink, Eye, FileText, Hand, IdCard, Image, Loader2, ScrollText, Trash2, UserRound,
} from 'lucide-react';
import Panel, { CheckboxGroup, DetailList, ErrorState } from '../components/ui/Panel';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import FormField from '../components/ui/FormField';
import { Avatar } from '../components/ui/PersonCell';
import {
  approveVerification, fetchFileUrl, fetchVerification, rejectVerification, startReview,
} from '../store/slices/verificationsSlice';
import { addToast } from '../store/slices/uiSlice';
import { fieldErrors } from '../store/apiThunk';
import { councilName, humanize, VERIFICATION_STATUS } from '../services/normalize';
import { verificationTone } from './Verifications';
import { formatDate, formatDateTime, toLocalInput } from '../utils/helpers';

const FIX_FIELDS = [
  { value: 'photo', label: 'Photo' },
  { value: 'details', label: 'Details' },
  { value: 'certificate', label: 'Certificate' },
  { value: 'idCard', label: 'ID card' },
];
const FILE_ICON = { photo: Image, certificate: ScrollText, idFront: IdCard, idBack: IdCard };
// Shown with their own labels; anything else in `details` is listed generically.
const DETAIL_SHOWN = new Set(['rollName', 'stateBarCouncil', 'enrolmentNo', 'primaryCourtId']);

const fmtBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n > 0 ? `${Math.round(n / 1024)} KB` : '');
const fmtValue = (v) => (Array.isArray(v) ? v.map(humanize).join(', ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v));

function DocumentViewer({ doc, onClose }) {
  const [broken, setBroken] = useState(false);
  if (!doc) return null;
  const isPdf = doc.mime === 'application/pdf' || /\.pdf($|\?)/i.test(doc.url);
  return (
    <Modal
      open
      onClose={onClose}
      title={doc.name}
      subtitle="Signed link, valid for about 5 minutes. Reopen the document if it stops loading."
      size="lg"
      footer={
        <a href={doc.url} target="_blank" rel="noreferrer noopener">
          <Button variant="secondary" icon={ExternalLink}>Open in new tab</Button>
        </a>
      }
    >
      {isPdf ? (
        <iframe title={doc.name} src={doc.url} className="h-[65vh] w-full rounded-lg border border-line" />
      ) : broken ? (
        <p className="py-10 text-center text-sm text-ink-3">This file can't be previewed here. Open it in a new tab.</p>
      ) : (
        <img src={doc.url} alt={doc.name} onError={() => setBroken(true)} className="mx-auto max-h-[65vh] rounded-lg border border-line" />
      )}
    </Modal>
  );
}

export default function VerificationDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const me = useSelector((s) => s.auth.user);
  const { data: v, status, error } = useSelector((s) => s.verifications.current);
  const [busy, setBusy] = useState(null);
  const [dialog, setDialog] = useState(null); // 'approve' | 'reject' | 'takeover'
  const [conflict, setConflict] = useState('');
  const [doc, setDoc] = useState(null);
  const [loadingFile, setLoadingFile] = useState(null);
  const [roll, setRoll] = useState({});
  const [rej, setRej] = useState({ reason: '', fieldsToFix: [] });
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    dispatch(fetchVerification(id));
  }, [dispatch, id]);

  const toast = (message, tone = 'success') => dispatch(addToast({ message, tone }));
  const loaded = v && v.id === id;

  const mine = loaded && v.status === 'in_review' && v.claimedById && v.claimedById === me?.id;
  const claimedByOther = loaded && v.status === 'in_review' && v.claimedById && !mine;
  const decided = loaded && ['approved', 'rejected'].includes(v.status);

  const claim = async (takeover = false) => {
    setBusy('claim');
    try {
      await dispatch(startReview({ id, takeover })).unwrap();
      setDialog(null);
      toast(takeover ? 'You took over this review' : 'Review started. It is now assigned to you.');
    } catch (e) {
      if (e.status === 409 && !takeover) {
        setConflict(e.message);
        setDialog('takeover');
      } else toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const openDoc = async (file) => {
    // The detail response already carries a signed link; only ask for a new one if it has expired.
    const fresh = file.url && new Date(file.expiresAt).getTime() - Date.now() > 15000;
    if (fresh) {
      setDoc({ url: file.url, name: file.name, mime: file.mime });
      return;
    }
    setLoadingFile(file.id);
    try {
      const url = await dispatch(fetchFileUrl({ id, fileId: file.id })).unwrap();
      if (!url) throw new Error('No link was returned for this file.');
      setDoc({ url, name: file.name, mime: file.mime });
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setLoadingFile(null);
    }
  };

  const openApprove = () => {
    setRoll({
      source: v.council ? `Bar Council of ${councilName(v.council)} roll` : '',
      matchedName: v.rollName || v.name,
      checkedAt: toLocalInput(),
    });
    setErrs({});
    setFormError(null);
    setDialog('approve');
  };

  const submitApprove = async (e) => {
    e.preventDefault();
    const local = {};
    ['source', 'matchedName', 'checkedAt'].forEach((k) => {
      if (!String(roll[k] || '').trim()) local[`rollCheck.${k}`] = 'Required.';
    });
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy('approve');
    setFormError(null);
    try {
      await dispatch(
        approveVerification({
          id,
          rollCheck: { source: roll.source.trim(), matchedName: roll.matchedName.trim(), checkedAt: new Date(roll.checkedAt).toISOString() },
        }),
      ).unwrap();
      toast(`${v.name} approved. Their Digital ID has been issued.`);
      navigate('/verifications');
    } catch (err) {
      setErrs(fieldErrors(err));
      setFormError(err);
    } finally {
      setBusy(null);
    }
  };

  const submitReject = async (e) => {
    e.preventDefault();
    const len = rej.reason.trim().length;
    if (len < 10 || len > 500) {
      setErrs({ reason: 'Write 10 to 500 characters so the advocate knows what to fix.' });
      return;
    }
    setBusy('reject');
    setFormError(null);
    try {
      await dispatch(rejectVerification({ id, reason: rej.reason.trim(), fieldsToFix: rej.fieldsToFix })).unwrap();
      toast(`${v.name} rejected. They've been asked to fix their submission.`, 'info');
      navigate('/verifications');
    } catch (err) {
      setErrs(fieldErrors(err));
      setFormError(err);
    } finally {
      setBusy(null);
    }
  };

  if (!loaded) {
    return (
      <div>
        <BackLink />
        {status === 'failed' ? (
          <ErrorState error={error} onRetry={() => dispatch(fetchVerification(id))} />
        ) : (
          <div className="flex items-center gap-2 py-16 text-sm text-ink-3">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading submission…
          </div>
        )}
      </div>
    );
  }

  const extraDetails = Object.entries(v.details)
    .filter(([k, val]) => !DETAIL_SHOWN.has(k) && val !== null && val !== '' && typeof val !== 'object')
    .concat(Object.entries(v.details).filter(([k, val]) => !DETAIL_SHOWN.has(k) && Array.isArray(val) && val.length));
  const rollCheck = v.rollCheck && typeof v.rollCheck === 'object' ? v.rollCheck : null;

  return (
    <div className="space-y-6">
      <div>
        <BackLink />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={v.name} size="h-14 w-14 text-base" />
            <div>
              <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink">{v.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-3">
                <Badge tone={verificationTone(v.status)}>{v.statusLabel}</Badge>
                <span>Submitted {formatDateTime(v.submittedAt)}</span>
                {!decided && v.overdue && <Badge tone="red" dot={false}>Past 24-hour target</Badge>}
              </p>
            </div>
          </div>
          {v.advocateId && (
            <Link to={`/advocates/${encodeURIComponent(v.advocateId)}`}>
              <Button variant="secondary" icon={UserRound}>Advocate profile</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Review bar */}
      {!decided && (
        <div className="flex flex-col gap-3 rounded-2xl border border-card-edge bg-surface p-4 shadow-card sm:flex-row sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-navy">
            <Hand className="h-5 w-5" />
          </span>
          <div className="flex-1 text-sm">
            {v.status === 'submitted' && (
              <>
                <p className="font-semibold text-ink">Not claimed yet</p>
                <p className="text-ink-3">Start the review to assign it to yourself. Nobody else can act on it while you review.</p>
              </>
            )}
            {mine && (
              <>
                <p className="font-semibold text-ink">You are reviewing this submission</p>
                <p className="text-ink-3">Check the enrolment against the Bar Council roll, then approve or reject.</p>
              </>
            )}
            {claimedByOther && (
              <>
                <p className="font-semibold text-ink">{v.claimedBy} is reviewing this</p>
                <p className="text-ink-3">Take over only if they're unavailable. They will lose the claim.</p>
              </>
            )}
            {v.status === 'in_review' && !v.claimedById && <p className="font-semibold text-ink">In review</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {v.status === 'submitted' && (
              <Button onClick={() => claim(false)} disabled={busy === 'claim'}>
                {busy === 'claim' && <Loader2 className="h-4 w-4 animate-spin" />}
                Start review
              </Button>
            )}
            {claimedByOther && (
              <Button variant="secondary" onClick={() => claim(true)} disabled={busy === 'claim'}>
                {busy === 'claim' && <Loader2 className="h-4 w-4 animate-spin" />}
                Take over
              </Button>
            )}
            {v.status === 'in_review' && !claimedByOther && (
              <>
                <Button
                  variant="secondary"
                  icon={CircleX}
                  onClick={() => {
                    setRej({ reason: '', fieldsToFix: [] });
                    setErrs({});
                    setFormError(null);
                    setDialog('reject');
                  }}
                >
                  Reject
                </Button>
                <Button icon={BadgeCheck} onClick={openApprove}>Approve</Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Decision record */}
      {v.status === 'rejected' && v.rejectReason && (
        <div className="rounded-2xl border border-oxblood/20 bg-oxblood-soft px-4 py-3 text-sm">
          <p className="font-semibold text-oxblood">Rejected{v.reviewedAt ? ` on ${formatDateTime(v.reviewedAt)}` : ''}</p>
          <p className="mt-0.5 text-ink-2">{v.rejectReason}</p>
          {v.fieldsToFix?.length > 0 && <p className="mt-1 text-xs text-ink-3">To fix: {v.fieldsToFix.map(humanize).join(', ')}</p>}
        </div>
      )}
      {v.digitalId && (
        <div className="flex flex-col gap-3 rounded-2xl border border-brass/30 bg-brass-soft px-4 py-3 text-sm sm:flex-row sm:items-center">
          <BadgeCheck className="h-5 w-5 shrink-0 text-brass" />
          <p className="flex-1 text-ink-2">
            <span className="font-semibold text-ink">Digital ID {v.digitalId.idNumber}</span> · {humanize(v.digitalId.status)} · issued{' '}
            {formatDate(v.digitalId.issuedAt)}
          </p>
          {v.digitalId.qrUrl && (
            <a href={v.digitalId.qrUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-brass hover:underline">
              Public verification page <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Submission">
            <div className="px-5 pb-5">
              <DetailList
                items={[
                  ['Account name', v.account?.fullName],
                  ['Name on the roll', v.rollName],
                  ['Enrolment number', v.enrolmentNo, { mono: true }],
                  ['State Bar Council', v.council ? `${councilName(v.council)} (${v.council})` : null],
                  ['Email', v.email],
                  ['Mobile', v.phone],
                  ['Primary court', v.courtName],
                  ['High Court', v.court?.highCourt?.name],
                  ['District', [v.district, v.state].filter(Boolean).join(', ')],
                  ['Reviewer', v.claimedBy],
                  ...extraDetails.map(([k, val]) => [humanize(k), fmtValue(val)]),
                  ['Submission ID', v.id, { mono: true }],
                ]}
              />
            </div>
          </Panel>

          {rollCheck && (
            <Panel title="Roll check">
              <div className="px-5 pb-5">
                <DetailList
                  items={[
                    ['Roll checked', rollCheck.source],
                    ['Name as on the roll', rollCheck.matchedName],
                    ['Checked at', rollCheck.checkedAt && formatDateTime(rollCheck.checkedAt)],
                  ]}
                />
              </div>
            </Panel>
          )}

          {v.history.length > 0 && (
            <Panel title="Earlier submissions" subtitle="Previous attempts by this advocate">
              <ul className="divide-y divide-line border-t border-line">
                {v.history.map((h) => (
                  <li key={h.id} className="px-5 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={verificationTone(h.status)}>{VERIFICATION_STATUS[h.status] || humanize(h.status)}</Badge>
                      <span className="text-ink-3">
                        Submitted {formatDateTime(h.submittedAt)}
                        {h.reviewedAt && ` · reviewed ${formatDateTime(h.reviewedAt)}`}
                        {h.reviewer?.name && ` by ${h.reviewer.name}`}
                      </span>
                    </div>
                    {h.rejectReason && <p className="mt-1 text-ink-2">{h.rejectReason}</p>}
                    {h.fieldsToFix?.length > 0 && <p className="mt-0.5 text-xs text-ink-3">To fix: {h.fieldsToFix.map(humanize).join(', ')}</p>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <Panel title="Documents" subtitle="Signed links, valid for about 5 minutes">
          {v.documentsPurgedAt ? (
            <p className="mx-5 mb-5 flex items-start gap-2 rounded-xl bg-surface-sunk px-3.5 py-3 text-sm text-ink-2">
              <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
              Documents were deleted on {formatDate(v.documentsPurgedAt)} under the data-retention rule.
            </p>
          ) : (
            <ul className="space-y-1 px-3 pb-4">
              {v.files.length === 0 && <li className="px-2 py-6 text-center text-sm text-ink-3">No documents attached</li>}
              {v.files.map((f) => {
                const Icon = FILE_ICON[f.kind] || FileText;
                return (
                  <li key={f.id || f.kind}>
                    <button
                      type="button"
                      onClick={() => openDoc(f)}
                      disabled={loadingFile === f.id}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-surface-sunk"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-sunk text-ink-2">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{f.name}</span>
                        <span className="block text-xs text-ink-3">
                          {[f.mime?.split('/').pop()?.toUpperCase(), fmtBytes(f.sizeBytes)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      {loadingFile === f.id ? <Loader2 className="h-4 w-4 animate-spin text-ink-3" /> : <Eye className="h-4 w-4 text-ink-3" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <DocumentViewer doc={doc} onClose={() => setDoc(null)} />

      {/* Take over after a 409 */}
      <Modal
        open={dialog === 'takeover'}
        onClose={() => setDialog(null)}
        title="Someone else is reviewing this"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button onClick={() => claim(true)} disabled={busy === 'claim'}>
              {busy === 'claim' && <Loader2 className="h-4 w-4 animate-spin" />}
              Take over
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-2">{conflict} Take over only if they're unavailable.</p>
      </Modal>

      {/* Approve */}
      <Modal
        open={dialog === 'approve'}
        onClose={() => setDialog(null)}
        title={`Approve ${v.name}`}
        subtitle="Record where you matched this advocate on the roll."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button type="submit" form="approve-form" icon={busy === 'approve' ? undefined : BadgeCheck} disabled={busy === 'approve'}>
              {busy === 'approve' && <Loader2 className="h-4 w-4 animate-spin" />}
              Approve and issue Digital ID
            </Button>
          </>
        }
      >
        <form id="approve-form" onSubmit={submitApprove} noValidate className="space-y-4">
          <ErrorState error={formError} />
          <FormField
            field={{ key: 'source', label: 'Roll checked', required: true, hint: 'e.g. Bar Council of Maharashtra & Goa roll' }}
            value={roll.source}
            error={errs['rollCheck.source']}
            onChange={(val) => setRoll((p) => ({ ...p, source: val }))}
          />
          <FormField
            field={{ key: 'matchedName', label: 'Name as on the roll', required: true }}
            value={roll.matchedName}
            error={errs['rollCheck.matchedName']}
            onChange={(val) => setRoll((p) => ({ ...p, matchedName: val }))}
          />
          <FormField
            field={{ key: 'checkedAt', label: 'Checked at', type: 'datetime-local', required: true }}
            value={roll.checkedAt}
            error={errs['rollCheck.checkedAt']}
            onChange={(val) => setRoll((p) => ({ ...p, checkedAt: val }))}
          />
          <p className="rounded-xl bg-brass-soft px-3.5 py-3 text-sm text-ink-2">
            Approving marks the advocate as <span className="font-semibold text-brass">Verified</span> and issues their Digital ID.
          </p>
        </form>
      </Modal>

      {/* Reject */}
      <Modal
        open={dialog === 'reject'}
        onClose={() => setDialog(null)}
        title={`Reject ${v.name}`}
        subtitle="The advocate sees this reason and can resubmit."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button type="submit" form="reject-form" variant="danger" disabled={busy === 'reject'}>
              {busy === 'reject' && <Loader2 className="h-4 w-4 animate-spin" />}
              Reject submission
            </Button>
          </>
        }
      >
        <form id="reject-form" onSubmit={submitReject} noValidate className="space-y-4">
          <ErrorState error={formError} />
          <div>
            <FormField
              field={{ key: 'reason', label: 'Reason', type: 'textarea', rows: 4, required: true, placeholder: 'Certificate photo is not readable.' }}
              value={rej.reason}
              error={errs.reason}
              onChange={(val) => setRej((p) => ({ ...p, reason: val }))}
            />
            <p className="mt-1 text-right text-xs text-ink-3">{rej.reason.trim().length} / 500</p>
          </div>
          <CheckboxGroup
            label="What should they fix?"
            options={FIX_FIELDS}
            value={rej.fieldsToFix}
            error={errs.fieldsToFix}
            onChange={(val) => setRej((p) => ({ ...p, fieldsToFix: val }))}
          />
        </form>
      </Modal>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/verifications" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Verification queue
    </Link>
  );
}
