import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Select from './Select';
import { cn } from '../../utils/helpers';

export const fieldBase =
  'rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-4 transition focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15';
export const inputClass = `w-full ${fieldBase}`;
export const errorClass = 'border-oxblood/60 focus:border-oxblood focus:ring-oxblood/15';

const optionOf = (o) => (typeof o === 'object' ? o : { value: o, label: o });

/**
 * Renders one form control from a field config:
 * { key, label, type, options (strings or { value, label }), required, placeholder, hint, list, full, rows, emptyLabel, autoComplete }
 * type 'password' gets a show/hide toggle.
 */
export default function FormField({ field, value, onChange, error }) {
  const [showPassword, setShowPassword] = useState(false);
  const id = `f-${field.key}`;
  const common = {
    id,
    name: field.key,
    value: value ?? '',
    placeholder: field.placeholder,
    'aria-invalid': Boolean(error),
    className: cn(inputClass, error && errorClass),
  };

  let control;
  if (field.type === 'select') {
    control = (
      <Select
        id={id}
        value={value ?? ''}
        onChange={onChange}
        options={field.options.map(optionOf)}
        emptyLabel={field.emptyLabel ?? 'Select…'}
        searchable={field.searchable}
        invalid={Boolean(error)}
      />
    );
  } else if (field.type === 'textarea') {
    control = <textarea rows={field.rows || 3} {...common} onChange={(e) => onChange(e.target.value)} />;
  } else if (field.type === 'password') {
    control = (
      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          autoComplete={field.autoComplete}
          {...common}
          className={cn(common.className, 'pr-10')}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setShowPassword((s) => !s)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-controls={id}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md p-1.5 text-ink-3 transition hover:bg-surface-sunk hover:text-ink"
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    );
  } else {
    control = (
      <>
        <input
          type={field.type || 'text'}
          list={field.list ? `${id}-list` : undefined}
          step={field.step}
          autoComplete={field.autoComplete}
          {...common}
          onChange={(e) => onChange(field.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value)}
        />
        {field.list && (
          <datalist id={`${id}-list`}>
            {field.list.map(optionOf).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </datalist>
        )}
      </>
    );
  }

  return (
    <div className={cn(field.full && 'sm:col-span-2')}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-2">
        {field.label}
        {field.required && <span className="ml-0.5 text-oxblood">*</span>}
      </label>
      {control}
      {error ? (
        <p className="mt-1 text-xs text-oxblood">{error}</p>
      ) : (
        field.hint && <p className="mt-1 text-xs text-ink-3">{field.hint}</p>
      )}
    </div>
  );
}
