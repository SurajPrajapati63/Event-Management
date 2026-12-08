import { cn } from '../../lib/utils';

export function Card({ children, className = '', padding = true }) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-2xl border border-slate-200/90 bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900',
        padding && 'p-4 sm:p-5',
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className = '' }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 mb-3.5 min-w-0', className)}>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
        {description && (
          <p className="mt-0.5 text-body-sm text-slate-600 dark:text-slate-300">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
