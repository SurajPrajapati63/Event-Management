import { cn } from '../../lib/utils';

const TONE_CLASSES = {
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  success: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  warning: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  danger: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  info: 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        TONE_CLASSES[tone] || TONE_CLASSES.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

const STATUS_MAP = {
  draft: { label: 'Draft', tone: 'neutral' },
  published: { label: 'Published', tone: 'success' },
  unpublished: { label: 'Unpublished', tone: 'warning' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  open: { label: 'Open', tone: 'success' },
  not_started: { label: 'Opening Soon', tone: 'info' },
  closed_manual: { label: 'Closed', tone: 'warning' },
  closed_date: { label: 'Window Ended', tone: 'neutral' },
  sold_out: { label: 'Sold Out', tone: 'danger' },
  event_ended: { label: 'Ended', tone: 'neutral' },
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'neutral' },
};

export function StatusPill({ status, className = '' }) {
  const cfg = STATUS_MAP[status] || { label: status || 'Unknown', tone: 'neutral' };
  return (
    <Badge tone={cfg.tone} className={className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {cfg.label}
    </Badge>
  );
}
