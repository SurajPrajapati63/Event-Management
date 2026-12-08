import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  CalendarPlus,
  Copy,
  ExternalLink,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { eventApi } from '../api/eventApi';
import { StatusPill } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, Skeleton } from '../components/ui/Feedback';
import { Pagination } from '../components/ui/NavigationUi';
import { copyToClipboard, formatDate, resolveMediaUrl } from '../lib/utils';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'unpublished', label: 'Unpublished' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function EventsListPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['events', { status, search: debouncedSearch, page }],
    queryFn: () => eventApi.list({ status, search: debouncedSearch, page, limit: 9 }),
  });

  const handleCopyLink = async (slug) => {
    const url = `${window.location.origin}/event/${slug}`;
    await copyToClipboard(url);
    toast.success('Public link copied to clipboard');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Events
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create, customize, publish, and track all your organization&apos;s events
          </p>
        </div>
        <Link to="/dashboard/events/new">
          <Button>
            <CalendarPlus className="h-4 w-4" />
            Create Event
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value || 'all'}
              type="button"
              onClick={() => {
                setStatus(f.value);
                setPage(1);
              }}
              className={`min-h-[40px] lg:min-h-[34px] rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                status === f.value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search events by name or slug..."
            aria-label="Search events"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : isError ? (
        <EmptyState
          icon={CalendarDays}
          title="Could not load events"
          description="Something went wrong fetching your events."
          action={<Button onClick={() => refetch()}>Retry</Button>}
        />
      ) : (data?.events || []).length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={debouncedSearch || status ? 'No matching events found' : 'No events yet'}
          description={
            debouncedSearch || status
              ? 'Try clearing your search or status filter.'
              : 'Launch your first event with our 6-step wizard.'
          }
          action={
            debouncedSearch || status ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchInput('');
                  setStatus('');
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Link to="/dashboard/events/new">
                <Button>Create First Event</Button>
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.events.map((ev) => (
              <Card key={ev._id} padding={false} className="overflow-hidden flex flex-col">
                <div className="relative aspect-[16/9] bg-gradient-to-br from-indigo-600 to-violet-600">
                  {ev.bannerUrl ? (
                    <img
                      src={resolveMediaUrl(ev.bannerUrl)}
                      alt={ev.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-4 text-center text-white/95 font-semibold line-clamp-2">
                      {ev.name}
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <StatusPill status={ev.status} />
                    {ev.isTakenDown && <StatusPill status="cancelled" />}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5 min-w-0">
                  <Link
                    to={`/dashboard/events/${ev._id}`}
                    title={ev.name}
                    className="flex min-h-[40px] lg:min-h-0 items-center py-1 text-base font-semibold text-slate-900 hover:text-indigo-600 dark:text-white"
                  >
                    <span className="truncate">{ev.name}</span>
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {formatDate(ev.date)} &bull; {ev.startTime}–{ev.endTime} UTC &bull;{' '}
                    <span className="capitalize">{ev.mode}</span>
                  </p>

                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <Users className="h-4 w-4 text-slate-500 dark:text-slate-300" />
                    <span>
                      <strong>{ev.registrationCount}</strong> / {ev.maxRegistrations} registered
                    </span>
                  </div>

                  <div className="mt-auto pt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      {ev.status === 'published' && !ev.isTakenDown && (
                        <>
                          <Link
                            to={`/event/${ev.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open public page for ${ev.name}`}
                            className="inline-flex min-h-[40px] min-w-[40px] lg:min-h-[34px] lg:min-w-[34px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="View public page"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(ev.slug)}
                            aria-label={`Copy public link for ${ev.name}`}
                            className="inline-flex min-h-[40px] min-w-[40px] lg:min-h-[34px] lg:min-w-[34px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="Copy public link"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      {ev.status === 'draft' && (
                        <Link to={`/dashboard/events/new?eventId=${ev._id}`}>
                          <Button size="sm" variant="ghost">
                            Resume Wizard
                          </Button>
                        </Link>
                      )}
                    </div>

                    <Link to={`/dashboard/events/${ev._id}`} className="inline-flex">
                      <Button size="sm" variant="outline">
                        <Settings className="h-3.5 w-3.5" />
                        Manage
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
