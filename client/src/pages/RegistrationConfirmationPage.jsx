import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarPlus,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { publicApi } from '../api/publicApi';
import { StatusPill } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Feedback';
import { copyToClipboard, downloadIcsCalendar, formatDate } from '../lib/utils';
import { NotFoundPage } from './ErrorPages';

export function RegistrationConfirmationPage() {
  const { registrationId } = useParams();

  const { data: registration, isLoading, isError } = useQuery({
    queryKey: ['public-registration', registrationId],
    queryFn: () => publicApi.getRegistration(registrationId),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError || !registration) {
    return (
      <NotFoundPage
        title="Registration not found"
        description="We could not locate a registration with that ID."
      />
    );
  }

  const { event, ticketCategory } = registration;

  const handleCopyId = async () => {
    await copyToClipboard(registration.registrationId);
    toast.success('Registration ID copied');
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <StatusPill status={registration.status} />
          <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
            {registration.status === 'cancelled'
              ? 'Registration Cancelled'
              : 'You are registered!'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Confirmation for <strong>{event?.name}</strong>
          </p>

          <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-3">
            <div className="text-left">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                Registration ID
              </p>
              <p className="font-mono text-xl font-bold tracking-wider text-indigo-950">
                {registration.registrationId}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyId}
              aria-label="Copy registration ID"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white text-indigo-700 shadow-xs hover:bg-indigo-100"
            >
              <Copy className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => downloadIcsCalendar(event, registration)}>
              <CalendarPlus className="h-4 w-4" />
              Add to Calendar (.ics)
            </Button>
            <a
              href={publicApi.getTicketPdfUrl(registration.registrationId)}
              target="_blank"
              rel="noreferrer"
            >
              <Button>
                <Download className="h-4 w-4" />
                Download Ticket PDF (QR)
              </Button>
            </a>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Event &amp; Ticket Summary</h2>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Ticket Category</p>
              <p className="font-semibold text-slate-900">{ticketCategory?.name || 'General'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Date &amp; Time</p>
              <p className="font-semibold text-slate-900">
                {formatDate(event?.date)} &bull; {event?.startTime}–{event?.endTime} UTC
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-slate-500">Location / Access</p>
              <p className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <MapPin className="h-4 w-4 text-indigo-600" />
                {event?.mode === 'online'
                  ? event.onlineLink || 'Online Event'
                  : [event?.venue?.name, event?.venue?.address].filter(Boolean).join(', ') ||
                    'See event page'}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Submitted Details
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(registration.answersSnapshot || []).map((item) => (
                <div key={item.fieldId} className="rounded-xl bg-slate-50 p-3 text-sm">
                  <p className="text-xs text-slate-500">{item.label}</p>
                  <p className="font-medium text-slate-900 break-words">
                    {Array.isArray(item.value)
                      ? item.value.join(', ') || '—'
                      : item.value || '—'}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 text-right">
            <Link
              to={`/event/${event?.slug}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-indigo-700 hover:underline"
            >
              Back to Event Page
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
