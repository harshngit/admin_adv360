import { Component } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RotateCw } from 'lucide-react';

/**
 * Catches render errors in a page so the rest of the console (sidebar, top bar) keeps working.
 * Layout keys it by route, so navigating away clears the error.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center py-20 text-center">
        <span className="rounded-2xl bg-oxblood-soft p-4 text-oxblood">
          <AlertTriangle className="h-8 w-8" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-semibold text-ink">This page ran into a problem</h1>
        <p className="mt-2 text-sm text-ink-3">The rest of the console still works. Try reloading, or go back to the dashboard.</p>
        <pre className="mt-5 w-full overflow-x-auto rounded-xl bg-surface-sunk px-4 py-3 text-left font-mono text-xs text-ink-2">
          {String(error?.message || error)}
        </pre>
        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-lg bg-navy px-3.5 py-2 text-sm font-medium text-white hover:bg-navy/90"
          >
            <RotateCw className="h-4 w-4" /> Reload
          </button>
          <Link to="/" className="rounded-lg border border-line-strong px-3.5 py-2 text-sm font-medium text-ink-2 hover:bg-surface-sunk">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }
}
