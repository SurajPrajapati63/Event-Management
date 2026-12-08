import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Mail, Search, Users, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../../api/client';
import { eventApi } from '../../api/eventApi';
import { formatDateTime } from '../../lib/utils';
import { StatusPill } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState, Spinner } from '../ui/Feedback';
import { Drawer } from '../ui/Modal';
import { Pagination } from '../ui/NavigationUi';
import { Table } from '../ui/Table';

export function ParticipantsPanel({ eventId, tickets = [] }) {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [ticketCategory, setTicketCategory] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [selectedReg, setSelectedReg] = useState(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const queryParams = {
    search: debouncedSearch,
    ticketCategory,
    status,
    dateFrom,
    dateTo,
    sort,
    page,
    limit: 15,
  };

  const { data, isLoading } = useQuery({
    queryKey: ['event-registrations', eventId, queryParams],
    queryFn: () => eventApi.listRegistrations(eventId, queryParams),
  });

  const cancelMutation = useMutation({
    mutationFn: (regId) => eventApi.cancelRegistration(eventId, regId),
    onSuccess: (updated) => {
      toast.success('Registration cancelled and seat freed');
      setSelectedReg((prev) => (prev ? { ...prev, status: updated.status } : null));
      setCancelConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ['event-registrations', eventId] });
      queryClient.invalidateQueries({ queryKey: ['event', eventId] });
      queryClient.invalidateQueries({ queryKey: ['event-stats', eventId] });
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not cancel registration')),
  });

  const resendMutation = useMutation({
    mutationFn: (regId) => eventApi.resendEmail(eventId, regId),
    onSuccess: (res) => {
      if (res.sent) {
        toast.success('Confirmation email resent');
        setSelectedReg((prev) => (prev ? { ...prev, emailSent: true } : null));
        queryClient.invalidateQueries({ queryKey: ['event-registrations', eventId] });
      } else {
        toast.error(res.reason || 'Email failed to send');
      }
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Failed to resend email')),
  });

  const hasFilters = Boolean(debouncedSearch || ticketCategory || status || dateFrom || dateTo);

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setTicketCategory('');
    setStatus('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const registrations = data?.registrations || [];
  const dynamicCols = (data?.columns || []).slice(0, 3); // Keep table scannable; full answers in drawer & CSV

  const columns = [
    {
      key: 'registrationId',
      header: 'Reg ID',
      render: (r) => <span className="font-mono text-xs font-semibold text-indigo-600">{r.registrationId}</span>,
    },
    {
      key: 'name',
      header: 'Participant',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{r.name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'ticketCategory',
      header: 'Ticket',
      render: (r) => r.ticketCategory?.name || '—',
    },
    ...dynamicCols
      .filter((lbl) => !['full name', 'email address', 'phone number'].includes(lbl.toLowerCase()))
      .map((label) => ({
        key: `snap_${label}`,
        header: label,
        render: (r) => {
          const hit = (r.answersSnapshot || []).find((s) => s.label === label);
          if (!hit || hit.value === null || hit.value === undefined || hit.value === '') return '—';
          return Array.isArray(hit.value) ? hit.value.join(', ') : String(hit.value);
        },
      })),
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusPill status={r.status} />,
    },
    {
      key: 'createdAt',
      header: 'Registered',
      render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.createdAt)}</span>,
    },
  ];

  const exportUrl = eventApi.getExportCsvUrl(eventId, {
    search: debouncedSearch,
    ticketCategory,
    status,
    dateFrom,
    dateTo,
    sort,
  });

  return (
    <div className="space-y-4">
      <Card>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Search
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Name, email, phone, EVT-..."
                  className="min-h-[44px] sm:min-h-[40px] w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ticket Category
              </label>
              <select
                value={ticketCategory}
                onChange={(e) => {
                  setTicketCategory(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] sm:min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Tickets</option>
                {tickets.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] sm:min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Sort
              </label>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-h-[44px] sm:min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name_asc">Name (A–Z)</option>
                <option value="name_desc">Name (Z–A)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="From date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <span className="text-xs text-slate-600 dark:text-slate-300">to</span>
              <input
                type="date"
                aria-label="To date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <a href={exportUrl} download>
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </a>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : (
        <>
          <Table
            columns={columns}
            data={registrations}
            onRowClick={(row) => setSelectedReg(row)}
            emptyState={
              <EmptyState
                icon={Users}
                title={hasFilters ? 'No matching participants' : 'No registrations yet'}
                description={
                  hasFilters
                    ? 'Try adjusting your search or filter criteria.'
                    : 'Share your event page link to start collecting registrations.'
                }
                action={
                  hasFilters ? (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  ) : null
                }
              />
            }
          />
          {data?.pagination && (
            <Pagination
              page={data.pagination.page}
              totalPages={data.pagination.totalPages}
              total={data.pagination.total}
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <Drawer
        open={Boolean(selectedReg)}
        onClose={() => setSelectedReg(null)}
        title={selectedReg?.name || 'Participant Details'}
        description={selectedReg ? `Registration ${selectedReg.registrationId}` : ''}
      >
        {selectedReg && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <div>
                <p className="text-xs text-slate-500">Ticket Category</p>
                <p className="font-semibold">{selectedReg.ticketCategory?.name || '—'}</p>
              </div>
              <StatusPill status={selectedReg.status} />
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                <span className="text-slate-500">Email</span>
                <span className="font-medium">{selectedReg.email}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                <span className="text-slate-500">Phone</span>
                <span className="font-medium">{selectedReg.phone || '—'}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                <span className="text-slate-500">Confirmation Email</span>
                <span className="font-medium">{selectedReg.emailSent ? 'Sent' : 'Not sent'}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                <span className="text-slate-500">Registered At</span>
                <span className="font-medium">{formatDateTime(selectedReg.createdAt)}</span>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Form Responses (Snapshot)
              </h4>
              <div className="space-y-2.5 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                {(selectedReg.answersSnapshot || []).map((item) => (
                  <div key={item.fieldId} className="text-sm">
                    <p className="text-xs text-slate-500">{item.label}</p>
                    <p className="font-medium text-slate-900 dark:text-white break-words">
                      {Array.isArray(item.value)
                        ? item.value.join(', ') || '—'
                        : item.value || '—'}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <Button
                variant="outline"
                loading={resendMutation.isPending}
                onClick={() => resendMutation.mutate(selectedReg._id)}
              >
                <Mail className="h-4 w-4" />
                Resend Email
              </Button>
              {selectedReg.status === 'confirmed' && (
                <Button
                  variant="danger"
                  onClick={() => setCancelConfirmOpen(true)}
                >
                  <XCircle className="h-4 w-4" />
                  Cancel Registration
                </Button>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => selectedReg && cancelMutation.mutate(selectedReg._id)}
        title="Cancel registration?"
        description="This will mark the participant's ticket as cancelled and immediately free 1 seat back into available capacity."
        confirmLabel="Yes, Cancel Registration"
        loading={cancelMutation.isPending}
      />
    </div>
  );
}
