import { cloneElement, useId } from 'react';
import { cn } from '../../utils/cn.js';

// Label above, helper text below, error in red with icon (Blueprint G.6).
// Wraps a single input-like child and wires id / aria attributes automatically.
export function FormField({ label, required = false, helper, error, children, className }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : helper ? `${id}-help` : undefined;
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-xs font-medium text-slate-700">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {cloneElement(children, {
        id,
        required,
        'aria-required': required || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        invalid: Boolean(error),
      })}
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1 text-xs text-brand-danger">
          <span aria-hidden="true">&#9888;</span>
          {error}
        </p>
      ) : (
        helper && (
          <p id={`${id}-help`} className="text-xs text-slate-500">
            {helper}
          </p>
        )
      )}
    </div>
  );
}

export function Input({ invalid = false, className, ...rest }) {
  return (
    <input
      className={cn(
        'h-10 w-full rounded-md border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400',
        'focus:outline-none focus:ring-2 focus:ring-navy-800 disabled:bg-slate-100',
        invalid ? 'border-brand-danger' : 'border-slate-300',
        className,
      )}
      {...rest}
    />
  );
}

const FIELD_BASE =
  'w-full rounded-md border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy-800 disabled:bg-slate-100';

export function Select({ invalid = false, className, children, ...rest }) {
  return (
    <select
      className={cn(
        FIELD_BASE,
        'h-10',
        invalid ? 'border-brand-danger' : 'border-slate-300',
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
}

export function Textarea({ invalid = false, className, rows = 3, ...rest }) {
  return (
    <textarea
      rows={rows}
      className={cn(
        FIELD_BASE,
        'py-2',
        invalid ? 'border-brand-danger' : 'border-slate-300',
        className,
      )}
      {...rest}
    />
  );
}
