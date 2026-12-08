import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Check, Ticket } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../api/client';
import { publicApi } from '../api/publicApi';
import { DynamicForm } from '../components/forms/DynamicForm';
import { LandingPageRenderer } from '../components/landing/LandingPageRenderer';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Feedback';
import { REGISTRATION_STATE_META, resolveMediaUrl } from '../lib/utils';
import { NotFoundPage } from './ErrorPages';

export function PublicEventPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState([]);
  const [formBannerError, setFormBannerError] = useState('');
  const idempotencyKeyRef = useRef(
    crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['public-event', slug],
    queryFn: () => publicApi.getEventBySlug(slug),
    retry: false,
  });

  useEffect(() => {
    if (!data?.tickets) return;
    const firstAvailable = data.tickets.find((t) => t.remainingSeats > 0);
    if (firstAvailable && !selectedTicketId) {
      setSelectedTicketId(firstAvailable._id);
    }
  }, [data?.tickets, selectedTicketId]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError || !data?.event) {
    return (
      <NotFoundPage
        title="Event not found"
        description="This event may have been unpublished, removed, or the link is incorrect."
      />
    );
  }

  const { event, organization, tickets = [], registrationState } = data;
  const stateMeta = REGISTRATION_STATE_META[registrationState] || REGISTRATION_STATE_META.closed_date;
  const isOpen = registrationState === 'open';
  const primaryColor = event.landingPage?.theme?.primaryColor || '#4F46E5';

  const scrollToRegister = () => {
    const el = document.getElementById('register-section');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleRegisterSubmit = async ({ answers, fileMap, honeypot }) => {
    if (!selectedTicketId) {
      toast.error('Please select a ticket category');
      return;
    }

    setSubmitting(true);
    setServerErrors([]);
    setFormBannerError('');

    try {
      const hasFiles = Object.values(fileMap || {}).some(Boolean);
      let result;

      if (hasFiles) {
        const fd = new FormData();
        fd.append('ticketCategoryId', selectedTicketId);
        fd.append('answers', JSON.stringify(answers));
        fd.append('website', honeypot || '');
        for (const [fieldId, file] of Object.entries(fileMap || {})) {
          if (file) fd.append(`file_${fieldId}`, file);
        }
        result = await publicApi.register(slug, fd, {
          isMultipart: true,
          idempotencyKey: idempotencyKeyRef.current,
        });
      } else {
        result = await publicApi.register(
          slug,
          {
            ticketCategoryId: selectedTicketId,
            answers,
            website: honeypot || '',
          },
          { idempotencyKey: idempotencyKeyRef.current }
        );
      }

      toast.success('Registration confirmed!');
      navigate(`/registration/${result.registration.registrationId}`, { replace: true });
    } catch (err) {
      // Generate a fresh idempotency key if server rejected the attempt so user can correct & retry
      idempotencyKeyRef.current = crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;

      const errs = err?.response?.data?.errors;
      if (Array.isArray(errs) && errs.length > 0) {
        setServerErrors(errs);
      }
      const msg = getErrorMessage(err, 'Could not complete registration');
      setFormBannerError(msg);
      toast.error(msg);
      if (err?.response?.status === 409) {
        refetch();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const registrationSection = (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Register for Free</h2>
          <p className="mt-1 text-sm text-slate-600">{stateMeta.message}</p>
        </div>
        <Badge tone={stateMeta.tone}>{stateMeta.label}</Badge>
      </div>

      {/* Ticket category cards */}
      <div className="mt-6 space-y-3">
        <h3 className="text-sm font-semibold text-slate-800">1. Choose a Ticket Category</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {tickets.map((t) => {
            const soldOut = t.remainingSeats <= 0;
            const selected = selectedTicketId === t._id && !soldOut;
            const pct = t.quantity > 0 ? Math.min(100, Math.round(((t.quantity - t.remainingSeats) / t.quantity) * 100)) : 100;

            return (
              <button
                key={t._id}
                type="button"
                disabled={!isOpen || soldOut}
                onClick={() => setSelectedTicketId(t._id)}
                className={`relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                  selected
                    ? 'border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                } ${soldOut || !isOpen ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 text-indigo-600" />
                      <span className="font-semibold text-slate-900">{t.name}</span>
                    </div>
                    {t.description && (
                      <p className="mt-1 text-xs text-slate-500">{t.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone="success">FREE</Badge>
                    {selected && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {soldOut
                        ? 'Sold Out'
                        : t.remainingSeats <= 5
                        ? `Only ${t.remainingSeats} left!`
                        : `${t.remainingSeats} seats left`}
                    </span>
                    <span className="text-slate-600">{t.quantity} total</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        soldOut ? 'bg-rose-500' : t.remainingSeats <= 5 ? 'bg-amber-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Registration Form or Closed Banner */}
      {isOpen ? (
        <div className="mt-8 border-t border-slate-100 pt-6">
          <h3 className="mb-4 text-sm font-semibold text-slate-800">2. Attendee Details</h3>

          {formBannerError && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {formBannerError}
            </div>
          )}

          <DynamicForm
            formFields={event.formFields || []}
            onSubmit={handleRegisterSubmit}
            loading={submitting}
            disabled={!selectedTicketId || submitting}
            serverErrors={serverErrors}
            primaryColor={primaryColor}
            buttonStyle={event.landingPage?.theme?.buttonStyle}
            submitLabel={submitting ? 'Reserving your seat…' : 'Complete Free Registration'}
          />
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600">
          {stateMeta.message}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh pb-24 md:pb-0">
      <Helmet>
        <title>{event.name} | EventHub</title>
        <meta
          name="description"
          content={(event.description || `Register for ${event.name}`).slice(0, 155)}
        />
        <meta property="og:title" content={event.name} />
        <meta
          property="og:description"
          content={(event.description || `Register for ${event.name}`).slice(0, 155)}
        />
        {event.bannerUrl && <meta property="og:image" content={resolveMediaUrl(event.bannerUrl)} />}
      </Helmet>

      <LandingPageRenderer
        config={event.landingPage}
        event={event}
        organization={organization}
        onRegisterClick={scrollToRegister}
        registrationSlot={registrationSection}
      />

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 pt-2.5 pb-safe backdrop-blur-md md:hidden">
        <Button
          onClick={scrollToRegister}
          style={{ backgroundColor: primaryColor }}
          className="w-full"
        >
          {isOpen ? event.landingPage?.hero?.ctaText || 'Register Now' : stateMeta.label}
        </Button>
      </div>
    </div>
  );
}
