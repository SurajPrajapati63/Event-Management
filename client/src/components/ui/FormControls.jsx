import { forwardRef, useId } from 'react';
import { cn } from '../../lib/utils';

function FieldWrapper({ id, label, required, hint, error, children, className = '' }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          {label}
          {required && <span className="ml-1 text-rose-500" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {hint && !error && (
        <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}

const baseControlClasses =
  'w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500';

export const Input = forwardRef(function Input(
  { label, required, hint, error, className = '', id: providedId, rightElement, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <FieldWrapper id={id} label={label} required={required} hint={hint} error={error}>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          aria-invalid={Boolean(error)}
          className={cn(
            baseControlClasses,
            error
              ? 'border-rose-400 focus:border-rose-500'
              : 'border-slate-300 dark:border-slate-700 focus:border-indigo-500',
            rightElement && 'pr-10',
            className
          )}
          {...props}
        />
        {rightElement && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3">{rightElement}</div>
        )}
      </div>
    </FieldWrapper>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, required, hint, error, className = '', id: providedId, rows = 4, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <FieldWrapper id={id} label={label} required={required} hint={hint} error={error}>
      <textarea
        id={id}
        ref={ref}
        rows={rows}
        aria-invalid={Boolean(error)}
        className={cn(
          baseControlClasses,
          error
            ? 'border-rose-400 focus:border-rose-500'
            : 'border-slate-300 dark:border-slate-700 focus:border-indigo-500',
          className
        )}
        {...props}
      />
    </FieldWrapper>
  );
});

export const Select = forwardRef(function Select(
  { label, required, hint, error, children, options = [], placeholder, className = '', id: providedId, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <FieldWrapper id={id} label={label} required={required} hint={hint} error={error}>
      <select
        id={id}
        ref={ref}
        aria-invalid={Boolean(error)}
        className={cn(
          baseControlClasses,
          error
            ? 'border-rose-400 focus:border-rose-500'
            : 'border-slate-300 dark:border-slate-700 focus:border-indigo-500',
          className
        )}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.length > 0
          ? options.map((opt) => {
              const value = typeof opt === 'string' ? opt : opt.value;
              const text = typeof opt === 'string' ? opt : opt.label;
              return (
                <option key={value} value={value}>
                  {text}
                </option>
              );
            })
          : children}
      </select>
    </FieldWrapper>
  );
});

export const Checkbox = forwardRef(function Checkbox(
  { label, description, error, className = '', id: providedId, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <div className={cn('space-y-1', className)}>
      <label htmlFor={id} className="inline-flex items-start gap-2.5 cursor-pointer">
        <input
          id={id}
          ref={ref}
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
          {...props}
        />
        <span className="text-sm text-slate-700 dark:text-slate-200">
          <span className="font-medium">{label}</span>
          {description && (
            <span className="block text-xs text-slate-500 dark:text-slate-400">{description}</span>
          )}
        </span>
      </label>
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
});

export function RadioGroup({ label, required, hint, error, options = [], value, onChange, name }) {
  return (
    <fieldset className="space-y-2">
      {label && (
        <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {label}
          {required && <span className="ml-1 text-rose-500">*</span>}
        </legend>
      )}
      <div className="space-y-2">
        {options.map((opt) => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const text = typeof opt === 'string' ? opt : opt.label;
          return (
            <label
              key={val}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 cursor-pointer hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <input
                type="radio"
                name={name}
                value={val}
                checked={value === val}
                onChange={() => onChange?.(val)}
                className="h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>{text}</span>
            </label>
          );
        })}
      </div>
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export const DatePicker = forwardRef(function DatePicker({ type = 'date', ...props }, ref) {
  return <Input ref={ref} type={type} {...props} />;
});
