import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BarChart3,
  Copy,
  ExternalLink,
  FileText,
  LayoutTemplate,
  Lock,
  Rocket,
  Settings,
  Ticket,
  Unlock,
  Users,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../api/client';
import { eventApi } from '../api/eventApi';
import { EventSettingsPanel } from '../components/dashboard/EventSettingsPanel';
import { ParticipantsPanel } from '../components/dashboard/ParticipantsPanel';
import { TicketManager } from '../components/dashboard/TicketManager';
import { FormBuilder } from '../components/forms/FormBuilder';
import { LandingPageBuilder } from '../components/landing/LandingPageBuilder';
import { StatusPill } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState, Spinner } from '../components/ui/Feedback';
import { Tabs } from '../components/ui/NavigationUi';
import { copyToClipboard, formatDate } from '../lib/utils';

export function EventManagePage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['event', id],
    queryFn: () => eventApi.get(id),
  });

  const { data: stats } = useQuery({
    queryKey: ['event-stats', id],
    queryFn: () => eventApi.getStats(id),
    enabled: activeTab === 'overview' && Boolean(id),
  });

  const statusMutation = useMutation({
    mutationFn: (action) => eventApi.updateStatus(id, action),
    onSuccess: (_ev, action) => {
      toast.success(`Event ${action} completed`);
      queryClient.invalidateQueries({ queryKey: ['event', id] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not update status')),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError || !data?.event) {
    return (
      <EmptyState
        title="Event not found"
        description="This event does not exist or you do not have access to it."
        action={
          <Link to="/dashboard/events">
            <Button>Back to Events</Button>
          </Link>
        }
      />
    );
  }

  const { event, tickets = [], registrationState, publishChecklist = [] } = data;
  const publicUrl = `${window.location.origin}/event/${event.slug}`;

  const handleCopy = async () => {
    await copyToClipboard(publicUrl);
    toast.success('Public link copied!');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {event.name}
            </h1>
            <StatusPill status={event.status} />
            <StatusPill status={registrationState} />
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {formatDate(event.date)} &bull; {event.startTime}–{event.endTime} UTC &bull;{' '}
            <span className="font-mono text-xs">/event/{event.slug}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/dashboard/events/${event._id}/preview`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex"
          >
            <Button size="sm" variant="outline">
              <ExternalLink className="h-3.5 w-3.5" />
              Preview
            </Button>
          </a>

          {event.status === 'published' && !event.isTakenDown && (
            <Button size="sm" variant="outline" onClick={handleCopy}>
              <Copy className="h-3.5 w-3.5" />
              Copy Public Link
            </Button>
          )}

          {event.status !== 'published' && event.status !== 'cancelled' && (
            <Button
              size="sm"
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate('publish')}
            >
              <Rocket className="h-3.5 w-3.5" />
              Publish
            </Button>
          )}

          {event.status === 'published' && (
            <Button
              size="sm"
              variant="secondary"
              loading={statusMutation.isPending}
              onClick={() =>
                statusMutation.mutate(event.registrationsClosed ? 'reopen' : 'close')
              }
            >
              {event.registrationsClosed ? (
                <>
                  <Unlock className="h-3.5 w-3.5" />
                  Reopen Regs
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  Close Regs
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {event.isTakenDown && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">This event was taken down by an administrator</p>
            {event.takenDownReason && <p className="mt-0.5 text-xs">Reason: {event.takenDownReason}</p>}
          </div>
        </div>
      )}

      {event.status !== 'published' && publishChecklist.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-semibold">Complete these items to publish:</p>
          <ul className="mt-1.5 list-disc pl-5 text-xs space-y-1">
            {publishChecklist.map((c, idx) => (
              <li key={idx}>{c.message}</li>
            ))}
          </ul>
        </div>
      )}

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          {
            id: 'participants',
            label: 'Participants',
            icon: Users,
            count: event.registrationCount,
          },
          { id: 'landing', label: 'Landing Page', icon: LayoutTemplate },
          { id: 'form', label: 'Registration Form', icon: FileText },
          { id: 'tickets', label: 'Tickets', icon: Ticket, count: tickets.length },
          { id: 'settings', label: 'Settings', icon: Settings },
        ]}
      />

      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-3.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Confirmed</p>
              <p className="mt-1.5 text-2xl font-bold">{stats?.totalConfirmed ?? event.registrationCount}</p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Cancelled</p>
              <p className="mt-1.5 text-2xl font-bold">{stats?.totalCancelled ?? 0}</p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Seats Remaining</p>
              <p className="mt-1.5 text-2xl font-bold">
                {stats?.seatsRemaining ?? Math.max(0, event.maxRegistrations - event.registrationCount)}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Total Capacity</p>
              <p className="mt-1.5 text-2xl font-bold">{event.maxRegistrations}</p>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Registrations Over Time (Last 14 Days)"
                description="Daily confirmed signups (UTC)"
              />
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats?.registrationsPerDay || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <RechartsTooltip />
                    <Bar dataKey="count" name="Registrations" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader title="Share Public Link" description="Scan or copy link for attendees" />
              <div className="flex flex-col items-center gap-3.5">
                <div className="rounded-2xl border border-slate-200 bg-white p-3">
                  <QRCodeSVG
                    value={publicUrl}
                    size={140}
                    title={`QR code for ${event.name}`}
                    role="img"
                    aria-label={`QR code for ${event.name}`}
                  />
                </div>
                <p className="break-all text-center font-mono text-xs text-slate-600 dark:text-slate-300">
                  {publicUrl}
                </p>
                <div className="flex w-full gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={handleCopy}>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </Button>
                  {event.status === 'published' && !event.isTakenDown && (
                    <a href={publicUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1">
                      <Button size="sm" className="w-full">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Capacity by Ticket Category" />
            <div className="space-y-3">
              {(stats?.perCategory || tickets).map((t) => {
                const pct = t.quantity > 0 ? Math.min(100, Math.round((t.registeredCount / t.quantity) * 100)) : 0;
                return (
                  <div key={t.id || t._id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{t.name}</span>
                      <span className="text-xs text-slate-600 dark:text-slate-300">
                        {t.registeredCount} / {t.quantity} claimed ({t.remaining ?? t.remainingSeats} left)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'participants' && <ParticipantsPanel eventId={id} tickets={tickets} />}

      {activeTab === 'landing' && (
        <LandingPageBuilder event={event} onSaved={() => refetch()} />
      )}

      {activeTab === 'form' && (
        <FormBuilder
          eventId={id}
          initialFields={event.formFields || []}
          existingFieldIds={(event.formFields || []).map((f) => f.id)}
          hasRegistrations={event.registrationCount > 0}
          onSaved={() => refetch()}
        />
      )}

      {activeTab === 'tickets' && (
        <TicketManager
          eventId={id}
          maxRegistrations={event.maxRegistrations}
          onCapacityChange={() => refetch()}
        />
      )}

      {activeTab === 'settings' && (
        <EventSettingsPanel event={event} onUpdated={() => refetch()} />
      )}
    </div>
  );
}
