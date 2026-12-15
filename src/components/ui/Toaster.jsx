import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CheckCircle2, Info, XCircle, X } from 'lucide-react';
import { removeToast } from '../../store/slices/uiSlice';

const ICONS = {
  success: <CheckCircle2 className="h-5 w-5 text-green" />,
  error: <XCircle className="h-5 w-5 text-oxblood" />,
  info: <Info className="h-5 w-5 text-navy" />,
};

function Toast({ toast }) {
  const dispatch = useDispatch();
  useEffect(() => {
    const t = setTimeout(() => dispatch(removeToast(toast.id)), 3200);
    return () => clearTimeout(t);
  }, [dispatch, toast.id]);

  return (
    <div className="pointer-events-auto flex w-80 animate-slide-in items-start gap-3 rounded-xl border border-line-strong bg-surface p-3.5 shadow-pop">
      {ICONS[toast.tone] || ICONS.info}
      <p className="flex-1 text-sm text-ink-2">{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => dispatch(removeToast(toast.id))}
        className="text-ink-3 hover:text-ink-2"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function Toaster() {
  const toasts = useSelector((s) => s.ui.toasts);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[70] flex flex-col gap-2">
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} />
      ))}
    </div>
  );
}
