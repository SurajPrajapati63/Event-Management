import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarDays, ShieldAlert, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../api/adminApi';
import { getErrorMessage } from '../api/client';
import { StatusPill } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Feedback';
import { Input } from '../components/ui/FormControls';
import { Modal } from '../components/ui/Modal';
import { Pagination, Tabs } from '../components/ui/NavigationUi';
import { Table } from '../components/ui/Table';
import { formatDate } from '../lib/utils';

export function AdminPanelPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('organizations');
  const [orgPage, setOrgPage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const [takedownTarget, setTakedownTarget] = useState(null);
  const [takedownReason, setTakedownReason] = useState('');

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: adminApi.getStats,
  });

  const { data: orgData, isLoading: orgLoading } = useQuery({
    queryKey: ['admin-orgs', orgPage],
    queryFn: () => adminApi.listOrganizations({ page: orgPage, limit: 15 }),
  });

  const { data: evData, isLoading: evLoading } = useQuery({
    queryKey: ['admin-events', eventPage],
    queryFn: () => adminApi.listEvents({ page: eventPage, limit: 15 }),
  });

  const orgMutation = useMutation({
    mutationFn: ({ id, isActive }) => adminApi.setOrgActive(id, { isActive }),
    onSuccess: () => {
      toast.success('Organization status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-orgs'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const takedownMutation = useMutation({
    mutationFn: ({ id, isTakenDown, reason }) =>
      adminApi.setEventTakedown(id, { isTakenDown, reason }),
    onSuccess: () => {
      toast.success('Event moderation updated');
      setTakedownTarget(null);
      setTakedownReason('');
      queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const orgColumns = [
    {
      key: 'name',
      header: 'Organization',
      render: (o) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{o.name}</p>
          <p className="text-xs text-slate-500">{o.email}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <StatusPill status={o.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'createdAt',
      header: 'Joined',
      render: (o) => <span className="text-xs text-slate-500">{formatDate(o.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (o) => (
        <Button
          size="sm"
          variant={o.isActive ? 'danger' : 'outline'}
          onClick={() => orgMutation.mutate({ id: o._id, isActive: !o.isActive })}
        >
          {o.isActive ? 'Deactivate' : 'Activate'}
        </Button>
      ),
    },
  ];

  const eventColumns = [
    {
      key: 'name',
      header: 'Event',
      render: (ev) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{ev.name}</p>
          <p className="text-xs text-slate-500">
            /{ev.slug} &bull; {ev.organization?.name}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'State',
      render: (ev) => (
        <div className="flex flex-wrap gap-1.5">
          <StatusPill status={ev.status} />
          {ev.isTakenDown && <StatusPill status="cancelled" />}
        </div>
      ),
    },
    {
      key: 'registrations',
      header: 'Seats',
      render: (ev) => `${ev.registrationCount} / ${ev.maxRegistrations}`,
    },
    {
      key: 'actions',
      header: 'Moderation',
      render: (ev) =>
        ev.isTakenDown ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              takedownMutation.mutate({ id: ev._id, isTakenDown: false, reason: '' })
            }
          >
            Restore
          </Button>
        ) : (
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              setTakedownTarget(ev);
              setTakedownReason('');
            }}
          >
            Take Down
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Platform Admin Panel
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Moderate organizations, monitor events, and enforce platform policies
        </p>
      </div>

      <div className="grid gap-3.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Organizations</p>
              <p className="mt-1 text-2xl font-bold">{stats?.totalOrganizations ?? 0}</p>
            </div>
            <Building2 className="h-6 w-6 text-indigo-500 shrink-0" />
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Published Events</p>
              <p className="mt-1 text-2xl font-bold">{stats?.publishedEvents ?? 0}</p>
            </div>
            <CalendarDays className="h-6 w-6 text-emerald-500 shrink-0" />
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Taken Down</p>
              <p className="mt-1 text-2xl font-bold">{stats?.takenDownEvents ?? 0}</p>
            </div>
            <ShieldAlert className="h-6 w-6 text-rose-500 shrink-0" />
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Total Registrations</p>
              <p className="mt-1 text-2xl font-bold">{stats?.totalRegistrations ?? 0}</p>
            </div>
            <Users className="h-6 w-6 text-violet-500 shrink-0" />
          </div>
        </Card>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'organizations', label: 'Organizations' },
          { id: 'events', label: 'All Events' },
        ]}
      />

      {activeTab === 'organizations' && (
        <>
          {orgLoading ? (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          ) : (
            <>
              <Table columns={orgColumns} data={orgData?.organizations || []} />
              {orgData?.pagination && (
                <Pagination
                  page={orgData.pagination.page}
                  totalPages={orgData.pagination.totalPages}
                  total={orgData.pagination.total}
                  onPageChange={setOrgPage}
                />
              )}
            </>
          )}
        </>
      )}

      {activeTab === 'events' && (
        <>
          {evLoading ? (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          ) : (
            <>
              <Table columns={eventColumns} data={evData?.events || []} />
              {evData?.pagination && (
                <Pagination
                  page={evData.pagination.page}
                  totalPages={evData.pagination.totalPages}
                  total={evData.pagination.total}
                  onPageChange={setEventPage}
                />
              )}
            </>
          )}
        </>
      )}

      <Modal
        open={Boolean(takedownTarget)}
        onClose={() => setTakedownTarget(null)}
        title={`Take down "${takedownTarget?.name}"`}
        description="Public visitors will immediately receive a 404 on this event's page."
      >
        <div className="space-y-4">
          <Input
            label="Audit Reason"
            placeholder="e.g. Misleading event information / policy violation"
            value={takedownReason}
            onChange={(e) => setTakedownReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTakedownTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={takedownMutation.isPending}
              onClick={() =>
                takedownMutation.mutate({
                  id: takedownTarget._id,
                  isTakenDown: true,
                  reason: takedownReason,
                })
              }
            >
              Confirm Takedown
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
