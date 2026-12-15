import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Check, KeyRound, Loader2, Mail, Moon, Sun, Timer } from 'lucide-react';
import { LogoMark } from '../components/ui/Logo';
import FormField from '../components/ui/FormField';
import { forgotPassword, resetPassword } from '../store/slices/authSlice';
import { useTheme } from '../utils/theme';
import { cn } from '../utils/helpers';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Friendly text for the errors the two endpoints can return. */
function messageFor(err, step) {
  if (err.status === 404 || err.code === 'ACCOUNT_NOT_FOUND') return 'No active admin account uses that email. Check it, or ask a Super Admin.';
  if (err.code === 'TOKEN_INVALID' || err.status === 422)
    return 'This reset has expired or a newer one was requested. Start again to get a fresh one.';
  if (err.status === 429) return 'Too many reset attempts. Wait a while and try again (the limit is 10 per hour).';
  if (err.status === 403) return 'Password resets only work from the office network (admin IP allow-list).';
  if (err.status === 0) return 'Could not reach the server. Check your connection.';
  return err.message || (step === 1 ? 'Could not start the reset.' : 'Could not change the password.');
}

/** mm:ss until `iso`, ticking every second. */
function useCountdown(iso) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!iso) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  if (!iso) return { left: 0, label: '' };
  const left = Math.max(0, Math.floor((new Date(iso).getTime() - now) / 1000));
  return { left, label: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` };
}

function Steps({ step }) {
  return (
    <ol className="mb-8 flex items-center gap-3 text-xs font-medium">
      {['Your email', 'New password'].map((label, i) => {
        const n = i + 1;
        const done = step > n;
        const active = step === n;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-full text-[11px]',
                done ? 'bg-green text-white' : active ? 'bg-navy text-white' : 'bg-surface-sunk text-ink-3',
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : n}
            </span>
            <span className={active ? 'text-ink' : 'text-ink-3'}>{label}</span>
            {n === 1 && <span className="mx-1 h-px w-8 bg-line-strong" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function ForgotPassword() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((s) => s.auth.user);
  const { theme, toggle } = useTheme();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(location.state?.email || '');
  const [token, setToken] = useState(null); // { resetToken, expiresAt }: component state only
  const [pw, setPw] = useState({ newPassword: '', confirm: '' });
  const [errs, setErrs] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { left, label } = useCountdown(token?.expiresAt);
  const expired = step === 2 && token && left === 0;

  if (user) return <Navigate to="/" replace />;

  const start = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setErrs({ email: 'Enter your admin email.' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await dispatch(forgotPassword(email.trim())).unwrap();
      setToken(res);
      setPw({ newPassword: '', confirm: '' });
      setErrs({});
      setStep(2);
    } catch (err) {
      setError(messageFor(err, 1));
    } finally {
      setBusy(false);
    }
  };

  const finish = async (e) => {
    e.preventDefault();
    const local = {};
    if (pw.newPassword.length < 8) local.newPassword = 'Use at least 8 characters.';
    else if (pw.newPassword.length > 128) local.newPassword = 'Use at most 128 characters.';
    if (pw.confirm !== pw.newPassword) local.confirm = "Passwords don't match.";
    setErrs(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setError(null);
    try {
      await dispatch(resetPassword({ resetToken: token.resetToken, newPassword: pw.newPassword })).unwrap();
      setToken(null);
      navigate('/login', { replace: true, state: { passwordReset: true, email: email.trim() } });
    } catch (err) {
      if (err.code === 'TOKEN_INVALID' || err.status === 422) setToken(null);
      setError(messageFor(err, 2));
      setErrs(Object.fromEntries((err.fields || []).map((f) => [f.path, f.message])));
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setStep(1);
    setToken(null);
    setError(null);
    setErrs({});
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper px-5 py-6 sm:px-10">
      <div className="flex items-center justify-between">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-3 hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="rounded-xl border border-line p-2.5 text-ink-2 transition hover:bg-surface-sunk hover:text-ink"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center py-10">
        <div className="w-full max-w-[420px] animate-rise">
          <LogoMark className="mb-6 h-16 w-16" />
          <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight text-ink">
            {step === 1 ? 'Forgot your password?' : 'Set a new password'}
          </h1>
          <p className="mt-2 mb-7 text-[15px] text-ink-2">
            {step === 1
              ? 'Enter the email you use for the admin console.'
              : <>For <span className="font-medium text-ink">{email.trim()}</span>. You'll be signed out everywhere and can then sign in with it.</>}
          </p>

          <Steps step={step} />

          {error && (
            <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl bg-oxblood-soft px-3.5 py-3 text-sm text-oxblood">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" />
              <span className="flex-1">{error}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={start} noValidate className="space-y-5">
              <FormField
                field={{ key: 'email', label: 'Work email', type: 'email', required: true, placeholder: 'you@advo360.in', autoComplete: 'username' }}
                value={email}
                error={errs.email}
                onChange={(v) => {
                  setEmail(v);
                  setErrs({});
                  setError(null);
                }}
              />
              <button
                type="submit"
                disabled={busy}
                className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-[15px] font-medium text-white shadow-raised transition hover:bg-navy/90 focus:outline-none focus-visible:ring-4 focus-visible:ring-navy/25 disabled:cursor-wait disabled:opacity-80"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                {busy ? 'Checking…' : 'Continue'}
                {!busy && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />}
              </button>
            </form>
          ) : (
            <form onSubmit={finish} noValidate className="space-y-5">
              {token && (
                <p
                  className={cn(
                    'flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm',
                    expired ? 'bg-oxblood-soft text-oxblood' : left < 120 ? 'bg-amber-soft text-amber' : 'bg-surface-sunk text-ink-2',
                  )}
                >
                  <Timer className="h-4 w-4 shrink-0" />
                  {expired ? 'This reset has expired.' : <>Finish within <span className="font-mono font-semibold">{label}</span></>}
                </p>
              )}
              <FormField
                field={{ key: 'newPassword', label: 'New password', type: 'password', required: true, hint: 'At least 8 characters.', autoComplete: 'new-password' }}
                value={pw.newPassword}
                error={errs.newPassword}
                onChange={(v) => setPw((p) => ({ ...p, newPassword: v }))}
              />
              <FormField
                field={{ key: 'confirm', label: 'Confirm new password', type: 'password', required: true, autoComplete: 'new-password' }}
                value={pw.confirm}
                error={errs.confirm}
                onChange={(v) => setPw((p) => ({ ...p, confirm: v }))}
              />
              {token && !expired ? (
                <button
                  type="submit"
                  disabled={busy}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-[15px] font-medium text-white shadow-raised transition hover:bg-navy/90 focus:outline-none focus-visible:ring-4 focus-visible:ring-navy/25 disabled:cursor-wait disabled:opacity-80"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  {busy ? 'Saving…' : 'Change password'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={restart}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line-strong text-[15px] font-medium text-ink-2 transition hover:bg-surface-sunk"
                >
                  Start again
                </button>
              )}
              {token && !expired && (
                <button type="button" onClick={restart} className="w-full text-center text-sm text-ink-3 hover:text-ink">
                  Use a different email
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
