import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import FormField from './FormField';
import { ErrorState } from './Panel';
import { fieldErrors } from '../../store/apiThunk';

/**
 * "Write a reason, then confirm" dialog shared by reject / remove / close / suspend actions.
 * onSubmit(reason) must return a promise (e.g. dispatch(thunk).unwrap()); the dialog closes on success.
 * min/max are the API's length rules; required=false allows an empty note.
 */
export default function ReasonDialog({
  open, onClose, title, subtitle, label = 'Reason', hint, placeholder, min = 0, max = 500, required = true,
  confirmLabel = 'Confirm', tone = 'primary', onSubmit, children, errorMessages = {},
}) {
  const [reason, setReason] = useState('');
  const [err, setErr] = useState(null);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const len = reason.trim().length;

  const close = () => {
    setReason('');
    setErr(null);
    setFormError(null);
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if ((required || len > 0) && (len < min || len > max)) {
      setErr(min ? `Write ${min} to ${max} characters.` : `Write at most ${max} characters.`);
      return;
    }
    if (required && !len) {
      setErr('Required.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await onSubmit(reason.trim());
      close();
    } catch (error) {
      const fe = fieldErrors(error);
      setErr(fe.reason || fe.note || null);
      setFormError(errorMessages[error.code] ? { message: errorMessages[error.code] } : error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      subtitle={subtitle}
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" form="reason-form" variant={tone} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id="reason-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorState error={formError} />
        {children}
        <div>
          <FormField
            field={{ key: 'reason', label, type: 'textarea', rows: 3, required, placeholder, hint }}
            value={reason}
            error={err}
            onChange={(v) => {
              setReason(v);
              if (err) setErr(null);
            }}
          />
          <p className={`mt-1 text-right text-xs ${len > max ? 'text-oxblood' : 'text-ink-3'}`}>
            {len} / {max}
          </p>
        </div>
      </form>
    </Modal>
  );
}
