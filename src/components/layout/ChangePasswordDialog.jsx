import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Loader2 } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import { ErrorState } from '../ui/Panel';
import { changePassword } from '../../store/slices/authSlice';
import { addToast } from '../../store/slices/uiSlice';
import { fieldErrors } from '../../store/apiThunk';

const EMPTY = { currentPassword: '', newPassword: '', confirm: '' };

export default function ChangePasswordDialog({ open, onClose }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(EMPTY);
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setForm(EMPTY);
    setErrs({});
    setFormError(null);
    onClose();
  };
  const set = (k) => (v) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errs[k]) setErrs((p) => ({ ...p, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const local = {};
    if (!form.currentPassword) local.currentPassword = 'Enter your current password.';
    if (form.newPassword.length < 12) local.newPassword = 'Use at least 12 characters.';
    else if (form.newPassword.length > 128) local.newPassword = 'Use at most 128 characters.';
    else if (form.newPassword === form.currentPassword) local.newPassword = 'Choose a different password.';
    if (form.confirm !== form.newPassword) local.confirm = "Passwords don't match.";
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setFormError(null);
    try {
      await dispatch(changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword })).unwrap();
      dispatch(addToast({ message: 'Password changed' }));
      close();
    } catch (err) {
      const fe = fieldErrors(err);
      if (err.status === 401 && !Object.keys(fe).length) fe.currentPassword = 'Current password is incorrect.';
      setErrs(fe);
      setFormError(Object.keys(fe).length ? null : err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Change password"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" form="password-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Change password
          </Button>
        </>
      }
    >
      <form id="password-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorState error={formError} />
        <FormField field={{ key: 'currentPassword', label: 'Current password', type: 'password', required: true, autoComplete: 'current-password' }} value={form.currentPassword} error={errs.currentPassword} onChange={set('currentPassword')} />
        <FormField field={{ key: 'newPassword', label: 'New password', type: 'password', required: true, hint: 'At least 12 characters.', autoComplete: 'new-password' }} value={form.newPassword} error={errs.newPassword} onChange={set('newPassword')} />
        <FormField field={{ key: 'confirm', label: 'Confirm new password', type: 'password', required: true, autoComplete: 'new-password' }} value={form.confirm} error={errs.confirm} onChange={set('confirm')} />
      </form>
    </Modal>
  );
}
