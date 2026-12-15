import { useRef, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import { ErrorState } from './Panel';
import { summarizeImport } from '../../services/normalize';
import { cn } from '../../utils/helpers';

const MAX_BYTES = 2 * 1024 * 1024;

function IssueList({ items, tone }) {
  return (
    <div className={cn('max-h-48 overflow-y-auto rounded-xl border', tone === 'error' ? 'border-oxblood/20' : 'border-amber/25')}>
      {items.map((e, i) => (
        <p key={i} className="border-b border-line px-3 py-2 text-xs text-ink-2 last:border-0">
          <span className={cn('font-mono font-medium', tone === 'error' ? 'text-oxblood' : 'text-amber')}>Row {e.row ?? '?'}</span>
          {e.key && <span className="text-ink-3"> ({e.key})</span>} · {e.message}
        </p>
      ))}
    </div>
  );
}

/**
 * Two-step CSV import: preview (nothing saved), then apply (all rows or none).
 * runImport({ csv, apply }) must return a promise (e.g. dispatch(importCourts(...)).unwrap()).
 */
export default function CsvImportDialog({ open, onClose, title, help, runImport, onApplied }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // 'preview' | 'apply'

  const reset = () => {
    setFile(null);
    setCsv('');
    setPreview(null);
    setError(null);
    setBusy(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const pick = async (f) => {
    setPreview(null);
    setError(null);
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setError({ message: 'The file is larger than 2 MB. Split it into smaller files.' });
      return;
    }
    setFile(f);
    setCsv(await f.text());
  };

  const run = async (apply) => {
    setBusy(apply ? 'apply' : 'preview');
    setError(null);
    try {
      const res = await runImport({ csv, apply });
      if (apply) {
        onApplied?.(res);
        close();
      } else setPreview(res ?? {});
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  };

  const result = preview ? summarizeImport(preview) : null;
  const hasErrors = result?.errorCount > 0;

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      subtitle="Preview first. Nothing is saved until you apply."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          {!preview ? (
            <Button onClick={() => run(false)} disabled={!csv || busy}>
              {busy === 'preview' && <Loader2 className="h-4 w-4 animate-spin" />}
              Preview import
            </Button>
          ) : (
            <Button onClick={() => run(true)} disabled={busy || hasErrors}>
              {busy === 'apply' && <Loader2 className="h-4 w-4 animate-spin" />}
              Apply import
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition',
            file ? 'border-navy/30 bg-navy-soft/40' : 'border-line-strong hover:bg-surface-sunk',
          )}
        >
          {file ? <FileSpreadsheet className="h-7 w-7 text-navy" /> : <Upload className="h-7 w-7 text-ink-3" />}
          <span className="text-sm font-medium text-ink">{file ? file.name : 'Choose a CSV file'}</span>
          <span className="text-xs text-ink-3">
            {file ? `${(file.size / 1024).toFixed(1)} KB · click to change` : 'Max 2 MB and 2,000 rows'}
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {help && <p className="text-xs leading-relaxed text-ink-3">{help}</p>}

        <ErrorState error={error} />

        {result && (
          <div className="animate-fade-in space-y-3">
            {result.counts.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {result.counts.map(([label, v]) => (
                  <div key={label} className="rounded-xl bg-surface-sunk px-3 py-2.5">
                    <p className="text-xs text-ink-3">{label}</p>
                    <p className={cn('text-lg font-semibold', label === 'Errors' && v ? 'text-oxblood' : 'text-ink')}>{v}</p>
                  </div>
                ))}
              </div>
            )}
            {hasErrors ? (
              <>
                <IssueList tone="error" items={result.problems} />
                <p className="text-xs text-ink-3">Fix these rows and choose the file again. Nothing is saved while any row has an error.</p>
              </>
            ) : (
              <p className="flex items-center gap-2 rounded-xl bg-green-soft px-3 py-2.5 text-sm text-green">
                <CheckCircle2 className="h-4 w-4" /> No errors found. Apply to save every row.
              </p>
            )}
            {result.warnings.length > 0 && (
              <>
                <p className="text-xs font-medium text-amber">Warnings (these rows will still be saved)</p>
                <IssueList tone="warn" items={result.warnings} />
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
