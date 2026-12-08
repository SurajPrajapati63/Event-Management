import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Users,
} from 'lucide-react';
import { dashboardApi } from '../api/dashboardApi';
import { StatusPill } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState, Skeleton } from '../components/ui/Feedback';
import { Tabs } from '../components/ui/NavigationUi';
import { formatDate, formatDateTime } from '../lib/utils';

export function DashboardHomePage() {
  const [eventTab, setEventTab] = useState('upcoming');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: dashboardApi.getSummary,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="Could not load dashboard summary"
        description="Please check your connection and try again."
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  const statCards = [
    {
      label: 'Total Events',
      value: data?.totalEvents ?? 0,
      icon: CalendarDays,
      color: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400',
    },
    {
      label: 'Active Published',
      value: data?.activeEvents ?? 0,
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400',
    },
    {
      label: 'Total Registrations',
      value: data?.totalRegistrations ?? 0,
      icon: Users,
      color: 'bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400',
    },
  ];

  const displayedEvents = eventTab === 'upcoming' ? data?.upcoming || [] : data?.past || [];

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
            Overview of your events and recent attendee registrations
          </p>
        </div>
        <Link to="/dashboard/events/new">
          <Button>
            <CalendarPlus className="h-4 w-4" />
            Create Event
          </Button>
        </Link>
      </div>

      {/* Stat cards */}
      <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-3">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    {stat.label}
                  </p>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                    {stat.value}
                  </p>
                </div>
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${stat.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-5 min-w-0">
        {/* Upcoming / Past Events */}
        <Card className="lg:col-span-3 min-w-0">
          <CardHeader
            title="Your Events"
            action={
              <Link
                to="/dashboard/events"
                className="inline-flex min-h-[40px] lg:min-h-0 items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800 dark:text-indigo-300"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <Tabs
            activeTab={eventTab}
            onChange={setEventTab}
            tabs={[
              { id: 'upcoming', label: 'Upcoming', count: data?.upcoming?.length ?? 0 },
              { id: 'past', label: 'Past / Cancelled', count: data?.past?.length ?? 0 },
            ]}
          />

          <div className="mt-3.5 space-y-2.5 min-w-0">
            {displayedEvents.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title={eventTab === 'upcoming' ? 'No upcoming events' : 'No past events'}
                description={
                  eventTab === 'upcoming'
                    ? 'Create your first event to start building its landing page and collecting registrations.'
                    : 'Completed or cancelled events will appear here.'
                }
                action={
                  eventTab === 'upcoming' ? (
                    <Link to="/dashboard/events/new">
                      <Button size="sm">Create Event</Button>
                    </Link>
                  ) : null
                }
              />
            ) : (
              displayedEvents.map((ev) => (
                <div
                  key={ev._id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <Link
                        to={`/dashboard/events/${ev._id}`}
                        title={ev.name}
                        className="inline-flex min-h-[40px] lg:min-h-0 items-center truncate max-w-full font-semibold text-slate-900 hover:text-indigo-600 dark:text-white py-1"
                      >
                        {ev.name}
                      </Link>
                      <StatusPill status={ev.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {formatDate(ev.date)} &bull; {ev.registrationCount}/{ev.maxRegistrations} registered
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {ev.status === 'published' && !ev.isTakenDown && (
                      <Link
                        to={`/event/${ev.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Open public page for ${ev.name}`}
                        className="inline-flex min-h-[40px] min-w-[40px] lg:min-h-[34px] lg:min-w-[34px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
                        title="Open public page"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                    )}
                    <Link to={`/dashboard/events/${ev._id}`} className="inline-flex">
                      <Button size="sm" variant="outline">
                        Manage
                      </Button>
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Registrations */}
        <Card className="lg:col-span-2 min-w-0">
          <CardHeader title="Recent Registrations" description="Latest signups across all events" />
          {(data?.recentRegistrations || []).length === 0 ? (
            <EmptyState
              icon={Users}
              title="No registrations yet"
              description="Once you publish an event and share its link, new attendees will appear here."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentRegistrations.map((reg) => (
                <div key={reg._id} className="py-2.5 first:pt-0 last:pb-0 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {reg.name}
                    </p>
                    <StatusPill status={reg.status} />
                  </div>
                  <p className="truncate text-xs text-slate-600 dark:text-slate-300">{reg.email}</p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="truncate">
                      {reg.event?.name} &bull; {reg.ticketCategory?.name}
                    </span>
                    <span className="shrink-0">{formatDateTime(reg.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
