import { Link } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';

export default function NotFound({ forbidden = false }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <span className="rounded-2xl bg-surface-sunk p-4 text-ink-3">
        <ShieldOff className="h-8 w-8" />
      </span>
      <h1 className="mt-5 text-xl font-semibold text-ink">
        {forbidden ? 'You do not have access to this page' : 'Page not found'}
      </h1>
      <p className="mt-1 text-sm text-ink-3">
        {forbidden ? 'Ask a Super Admin to change your role.' : 'The page you are looking for does not exist.'}
      </p>
      <Link to="/" className="mt-6 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white hover:bg-navy/90">
        Back to dashboard
      </Link>
    </div>
  );
}
