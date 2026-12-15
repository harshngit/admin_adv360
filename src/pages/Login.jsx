import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowRight, BadgeCheck, CheckCircle2, Eye, EyeOff, Info, Loader2, Lock, Mail, Moon, ShieldCheck, Sun,
} from 'lucide-react';
import Logo, { LogoMark } from '../components/ui/Logo';
import { clearAuthMessages, login } from '../store/slices/authSlice';
import { HAS_API } from '../services/api';
import { useTheme } from '../utils/theme';
import { cn } from '../utils/helpers';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Fine concentric "guilloche" lines, like the security print on an ID card. */
function Guilloche({ className }) {
  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden="true" fill="none">
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx="200" cy="200" r={40 + i * 12} stroke="currentColor" strokeWidth="0.75" />
      ))}
      {Array.from({ length: 24 }, (_, i) => (
        <ellipse
          key={`e${i}`}
          cx="200"
          cy="200"
          rx="196"
          ry="70"
          transform={`rotate(${i * 7.5} 200 200)`}
          stroke="currentColor"
          strokeWidth="0.5"
        />
      ))}
    </svg>
  );
}

function IdCardPreview() {
  return (
    <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.09] to-white/[0.02] p-5 shadow-2xl shadow-black/30 backdrop-blur-sm">
      <Guilloche className="absolute -top-24 -right-24 h-64 w-64 text-gold/15" />
      <div className="relative flex items-center justify-between">
        <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-white/50 uppercase">
          <LogoMark plate="always" className="h-7 w-7" />
Advocate 360 Digital ID
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-brass/20 px-2 py-0.5 text-[11px] font-medium text-[#CDA25C] ring-1 ring-brass/40 ring-inset">
          <BadgeCheck className="h-3.5 w-3.5" /> Verified
        </span>
      </div>
      <div className="relative mt-5 flex items-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/10 font-display text-xl font-semibold text-white ring-1 ring-white/15">
          MK
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold text-white">Adv. Meera Kulkarni</p>
          <p className="font-mono text-xs text-white/55">MAH/2841/2016</p>
        </div>
      </div>
      <div className="relative mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-[11px]">
        <div>
          <p className="text-white/40">Court</p>
          <p className="mt-0.5 font-medium text-white/85">Bombay HC</p>
        </div>
        <div>
          <p className="text-white/40">Practice</p>
          <p className="mt-0.5 font-medium text-white/85">Civil</p>
        </div>
        <div>
          <p className="text-white/40">Since</p>
          <p className="mt-0.5 font-medium text-white/85">2016</p>
        </div>
      </div>
    </div>
  );
}

function Field({ id, label, icon: Icon, error, trailing, aside, ...props }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-ink-3" />
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn(
            'h-11 w-full rounded-xl border bg-surface pr-11 pl-10 text-[15px] text-ink shadow-card transition placeholder:text-ink-4',
            'focus:outline-none focus:ring-4',
            error
              ? 'border-oxblood/60 focus:border-oxblood focus:ring-oxblood/15'
              : 'border-line-strong hover:border-ink-4 focus:border-navy focus:ring-navy/15',
          )}
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-xs text-oxblood">
          {error}
        </p>
      )}
    </div>
  );
}

export default function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, status, error, notice } = useSelector((s) => s.auth);
  const { theme, toggle } = useTheme();
  const justReset = Boolean(location.state?.passwordReset);
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({});
  const loading = status === 'loading';

  const from = location.state?.from?.pathname || '/';
  if (user) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!EMAIL_RE.test(email.trim())) errs.email = 'Enter a valid work email.';
    if (!password) errs.password = 'Enter your password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const res = await dispatch(login({ email: email.trim(), password }));
    if (login.fulfilled.match(res)) navigate(from, { replace: true });
  };

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-navy-deep text-white lg:flex lg:flex-col">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse at 30% 40%, #000 20%, transparent 75%)',
          }}
        />
        <Guilloche className="absolute -right-40 -bottom-40 h-[560px] w-[560px] text-gold/[0.12]" />
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-[#4F72CC]/20 blur-3xl" />

        <div className="relative flex flex-1 flex-col justify-between p-10 xl:p-14">
          <Logo light large subtitle="Admin console" className="pb  -5" />

          <div className="max-w-lg animate-rise">
            <p className="text-xs font-semibold tracking-[0.22em] text-gold uppercase">For the 
Advocate 360 team</p>
            <h2 className="mt-4 font-display text-4xl leading-[1.15] font-semibold tracking-tight xl:text-[44px]">
              The registry behind every verified advocate.
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/60">
              Review enrolments, respond to SOS alerts and keep the directory trustworthy, all in one place.
            </p>
            <div className="mt-10 animate-rise" style={{ animationDelay: '150ms' }}>
              <IdCardPreview />
            </div>
          </div>

          <dl className="grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-6">
            {[
              ['24 h', 'Verification target'],
              ['10 min', 'SOS escalation'],
              ['DPDP', 'Act 2023 compliant'],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="font-display text-2xl font-semibold">{v}</dt>
                <dd className="mt-1 text-xs text-white/50">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>

      {/* Form */}
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-end">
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
          <div className="w-full max-w-[400px] animate-rise">
            <LogoMark className="mb-6 h-20 w-20" />
            <h1 className="font-display text-[32px] leading-tight font-semibold tracking-tight text-ink">Welcome back</h1>
            <p className="mt-2 text-[15px] text-ink-2">Sign in to manage verifications, SOS alerts and members.</p>

            {status === 'failed' && error && (
              <div role="alert" className="mt-6 flex items-start gap-2.5 rounded-xl bg-oxblood-soft px-3.5 py-3 text-sm text-oxblood">
                <AlertCircle className="mt-px h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
            {justReset && !error && (
              <div role="status" className="mt-6 flex items-start gap-2.5 rounded-xl bg-green-soft px-3.5 py-3 text-sm text-green">
                <CheckCircle2 className="mt-px h-4 w-4 shrink-0" />
                Password changed. Sign in with your new password.
              </div>
            )}
            {notice && !error && !justReset && (
              <div role="status" className="mt-6 flex items-start gap-2.5 rounded-xl bg-amber-soft px-3.5 py-3 text-sm text-amber">
                <Info className="mt-px h-4 w-4 shrink-0" />
                {notice}
              </div>
            )}

            <form onSubmit={submit} noValidate className="mt-8 space-y-5">
              <Field
                id="email"
                type="email"
                label="Work email"
                icon={Mail}
                autoComplete="username"
                placeholder="you@advo360.in"
                value={email}
                error={errors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                  if (error) dispatch(clearAuthMessages());
                }}
                autoFocus
              />
              <Field
                id="password"
                type={showPw ? 'text' : 'password'}
                label="Password"
                icon={Lock}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                error={errors.password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                  if (error) dispatch(clearAuthMessages());
                }}
                aside={
                  <Link
                    to="/forgot-password"
                    state={{ email: email.trim() }}
                    className="text-sm font-medium text-navy hover:underline"
                  >
                    Forgot password?
                  </Link>
                }
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-ink-3 transition hover:bg-surface-sunk hover:text-ink"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              <button
                type="submit"
                disabled={loading}
                className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-[15px] font-medium text-white shadow-raised transition hover:bg-navy/90 focus:outline-none focus-visible:ring-4 focus-visible:ring-navy/25 disabled:cursor-wait disabled:opacity-80"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                  </>
                ) : (
                  <>
                    Sign in <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            {!HAS_API && (
              <p className="mt-6 rounded-xl border border-dashed border-line-strong px-3.5 py-3 text-xs leading-relaxed text-ink-3">
                <span className="font-semibold text-ink-2">Demo mode.</span> Any email and a password of 6 or more characters
                will sign you in, with sample data. Set <code className="font-mono text-ink-2">VITE_API_URL</code> to use the real admin API.
              </p>
            )}
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-xs text-ink-3">
          <ShieldCheck className="h-3.5 w-3.5 text-green" />
          Authorised staff only. Sign-ins are logged for audit.
        </p>
      </main>
    </div>
  );
}
