import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Rocket,
  Trash2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { applyServerErrorsToForm, getErrorMessage } from '../api/client';
import { eventApi } from '../api/eventApi';
import { TicketManager } from '../components/dashboard/TicketManager';
import { FormBuilder } from '../components/forms/FormBuilder';
import { LandingPageBuilder } from '../components/landing/LandingPageBuilder';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Spinner } from '../components/ui/Feedback';
import { DatePicker, Input, Select, Textarea } from '../components/ui/FormControls';
import { ImageUploader } from '../components/ui/ImageUploader';
import { Stepper } from '../components/ui/NavigationUi';
import { resolveMediaUrl, toDateInputValue, toDateTimeLocalValue } from '../lib/utils';
import { eventDetailsSchema } from '../lib/validators';

const STEPS = [
  { id: 'basic', label: 'Basic Details' },
  { id: 'media', label: 'Media' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'form', label: 'Form' },
  { id: 'landing', label: 'Landing Page' },
  { id: 'review', label: 'Review & Publish' },
];

export function CreateEventWizardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const eventId = searchParams.get('eventId') || '';
  const [step, setStep] = useState(0);
  const [publishing, setPublishing] = useState(false);

  const { data: eventBundle, isLoading, refetch } = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => eventApi.get(eventId),
    enabled: Boolean(eventId),
  });

  const event = eventBundle?.event || null;
  const checklist = eventBundle?.publishChecklist || [];

  const tomorrow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const form = useForm({
    resolver: zodResolver(eventDetailsSchema),
    defaultValues: {
      name: '',
      description: '',
      category: 'Tech & Community',
      date: tomorrow,
      startTime: '10:00',
      endTime: '17:00',
      mode: 'offline',
      venue: { name: '', address: '', mapLink: '' },
      onlineLink: '',
      videoUrl: '',
      contact: { email: '', phone: '' },
      registrationStart: '',
      registrationEnd: '',
      maxRegistrations: 100,
    },
  });

  useEffect(() => {
    if (!event) return;
    form.reset({
      name: event.name || '',
      description: event.description || '',
      category: event.category || 'General',
      date: toDateInputValue(event.date),
      startTime: event.startTime || '09:00',
      endTime: event.endTime || '17:00',
      mode: event.mode || 'offline',
      venue: {
        name: event.venue?.name || '',
        address: event.venue?.address || '',
        mapLink: event.venue?.mapLink || '',
      },
      onlineLink: event.onlineLink || '',
      videoUrl: event.videoUrl || '',
      contact: {
        email: event.contact?.email || '',
        phone: event.contact?.phone || '',
      },
      registrationStart: toDateTimeLocalValue(event.registrationStart),
      registrationEnd: toDateTimeLocalValue(event.registrationEnd),
      maxRegistrations: event.maxRegistrations || 100,
    });
  }, [event, form]);

  const watchMode = form.watch('mode');

  const onSubmitStep1 = async (values) => {
    const payload = {
      ...values,
      registrationStart: values.registrationStart
        ? new Date(values.registrationStart).toISOString()
        : null,
      registrationEnd: values.registrationEnd
        ? new Date(values.registrationEnd).toISOString()
        : null,
    };

    try {
      if (!eventId) {
        const created = await eventApi.create(payload);
        toast.success('Draft event created');
        setSearchParams({ eventId: created._id });
        setStep(1);
      } else {
        await eventApi.update(eventId, payload);
        toast.success('Event details saved');
        await refetch();
        setStep(1);
      }
    } catch (err) {
      applyServerErrorsToForm(err, form.setError);
      toast.error(getErrorMessage(err, 'Could not save event details'));
    }
  };

  const handleUploadMedia = async (fieldName, file) => {
    const fd = new FormData();
    fd.append(fieldName, file);
    try {
      await eventApi.uploadMedia(eventId, fd);
      toast.success('Image uploaded');
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Upload failed'));
    }
  };

  const handleRemoveMedia = async (type, publicId = '') => {
    try {
      await eventApi.removeMedia(eventId, { type, publicId });
      toast.success('Image removed');
      await refetch();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to remove image'));
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await eventApi.updateStatus(eventId, 'publish');
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast.success('Event is now published!');
      navigate(`/dashboard/events/${eventId}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Event is not ready to publish'));
      await refetch();
    } finally {
      setPublishing(false);
    }
  };

  if (eventId && isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {event ? `Setup: ${event.name}` : 'Create New Event'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Complete the steps below. Your progress is saved as a draft after Step 1.
          </p>
        </div>
        {event && (
          <Link to={`/dashboard/events/${event._id}`}>
            <Button variant="outline" size="sm">
              Open Event Dashboard
            </Button>
          </Link>
        )}
      </div>

      <Card className="sticky top-0 z-10">
        <Stepper
          steps={STEPS}
          currentStep={step}
          maxReachableStep={eventId ? STEPS.length - 1 : 0}
          onStepClick={(idx) => {
            if (eventId) {
              refetch();
              setStep(idx);
            }
          }}
        />
      </Card>

      {/* Step 1: Basic Details */}
      {step === 0 && (
        <Card>
          <CardHeader
            title="1. Basic Event Details"
            description="Set event schedule, location/mode, and registration window (times in UTC)."
          />
          <form onSubmit={form.handleSubmit(onSubmitStep1)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Event Name"
                required
                placeholder="React & AI Summit 2026"
                error={form.formState.errors.name?.message}
                {...form.register('name')}
              />
              <Input
                label="Category"
                placeholder="Workshop / Conference / Meetup"
                error={form.formState.errors.category?.message}
                {...form.register('category')}
              />
            </div>

            <Textarea
              label="Event Description"
              rows={4}
              placeholder="Share what attendees will learn or experience..."
              error={form.formState.errors.description?.message}
              {...form.register('description')}
            />

            <div className="grid gap-4 sm:grid-cols-4">
              <DatePicker
                label="Event Date"
                required
                error={form.formState.errors.date?.message}
                {...form.register('date')}
              />
              <Input
                label="Start Time (UTC)"
                type="time"
                required
                error={form.formState.errors.startTime?.message}
                {...form.register('startTime')}
              />
              <Input
                label="End Time (UTC)"
                type="time"
                required
                error={form.formState.errors.endTime?.message}
                {...form.register('endTime')}
              />
              <Select
                label="Event Mode"
                required
                options={[
                  { value: 'offline', label: 'In-Person (Offline)' },
                  { value: 'online', label: 'Online' },
                  { value: 'hybrid', label: 'Hybrid' },
                ]}
                error={form.formState.errors.mode?.message}
                {...form.register('mode')}
              />
            </div>

            {(watchMode === 'offline' || watchMode === 'hybrid') && (
              <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-3 dark:border-slate-800">
                <Input
                  label="Venue Name"
                  placeholder="Innovation Hub Auditorium"
                  error={form.formState.errors.venue?.name?.message}
                  {...form.register('venue.name')}
                />
                <Input
                  label="Venue Address"
                  placeholder="100 MG Road, Bengaluru"
                  error={form.formState.errors.venue?.address?.message}
                  {...form.register('venue.address')}
                />
                <Input
                  label="Google Maps Link"
                  placeholder="https://maps.google.com/..."
                  error={form.formState.errors.venue?.mapLink?.message}
                  {...form.register('venue.mapLink')}
                />
              </div>
            )}

            {(watchMode === 'online' || watchMode === 'hybrid') && (
              <Input
                label="Online Meeting / Stream Link"
                placeholder="https://meet.google.com/..."
                error={form.formState.errors.onlineLink?.message}
                {...form.register('onlineLink')}
              />
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Registration Opens"
                type="datetime-local"
                error={form.formState.errors.registrationStart?.message}
                {...form.register('registrationStart')}
              />
              <Input
                label="Registration Closes"
                type="datetime-local"
                error={form.formState.errors.registrationEnd?.message}
                {...form.register('registrationEnd')}
              />
              <Input
                label="Event Capacity (Max Seats)"
                type="number"
                required
                min={1}
                error={form.formState.errors.maxRegistrations?.message}
                {...form.register('maxRegistrations')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Support Email"
                type="email"
                placeholder="support@acme.org"
                error={form.formState.errors.contact?.email?.message}
                {...form.register('contact.email')}
              />
              <Input
                label="Support Phone"
                placeholder="+91 9876543210"
                error={form.formState.errors.contact?.phone?.message}
                {...form.register('contact.phone')}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={form.formState.isSubmitting}>
                Save Draft &amp; Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Step 2: Media */}
      {step === 1 && event && (
        <Card className="space-y-6">
          <CardHeader
            title="2. Event Media"
            description="Upload a banner image (max 5 MB), event logo (max 2 MB), and optional gallery photos."
          />

          <div className="grid gap-6 md:grid-cols-2">
            <ImageUploader
              label="Event Banner (16:9, max 5 MB)"
              valueUrl={event.bannerUrl}
              maxMb={5}
              onSelectFile={(f) => handleUploadMedia('banner', f)}
              onRemove={event.bannerUrl ? () => handleRemoveMedia('banner') : undefined}
            />
            <ImageUploader
              label="Event Logo (max 2 MB)"
              valueUrl={event.logoUrl}
              maxMb={2}
              aspectClass="aspect-video"
              onSelectFile={(f) => handleUploadMedia('logo', f)}
              onRemove={event.logoUrl ? () => handleRemoveMedia('logo') : undefined}
            />
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Gallery Photos ({event.images?.length || 0}/8)</span>
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700">
                  Add Gallery Photo
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadMedia('gallery', f);
                  }}
                />
              </label>
            </div>
            {(event.images || []).length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {event.images.map((img) => (
                  <div key={img.publicId} className="group relative aspect-video overflow-hidden rounded-xl border">
                    <img src={resolveMediaUrl(img.url)} alt="Gallery" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemoveMedia('gallery', img.publicId)}
                      className="absolute top-1.5 right-1.5 rounded-lg bg-rose-600 p-1 text-white opacity-90 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(0)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button onClick={() => setStep(2)}>
              Next: Tickets
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* Step 3: Tickets */}
      {step === 2 && event && (
        <div className="space-y-5">
          <TicketManager
            eventId={event._id}
            maxRegistrations={event.maxRegistrations}
            onCapacityChange={() => refetch()}
          />
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button onClick={() => setStep(3)}>
              Next: Registration Form
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 4: Form Builder */}
      {step === 3 && event && (
        <div className="space-y-5">
          <FormBuilder
            eventId={event._id}
            initialFields={event.formFields || []}
            existingFieldIds={(event.formFields || []).map((f) => f.id)}
            hasRegistrations={event.registrationCount > 0}
            onSaved={() => refetch()}
          />
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button onClick={() => setStep(4)}>
              Next: Landing Page
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 5: Landing Page Builder */}
      {step === 4 && event && (
        <div className="space-y-5">
          <LandingPageBuilder event={event} onSaved={() => refetch()} />
          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(3)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <Button
              onClick={() => {
                refetch();
                setStep(5);
              }}
            >
              Next: Review &amp; Publish
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 6: Review & Publish */}
      {step === 5 && event && (
        <Card className="space-y-6">
          <CardHeader
            title="6. Review & Publish"
            description="Verify all publish requirements before making your public registration link live."
          />

          <div className="rounded-2xl border border-slate-200 p-5 dark:border-slate-800 space-y-3">
            <h3 className="font-semibold text-slate-900 dark:text-white">Publish Readiness</h3>
            {checklist.length === 0 ? (
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
                Everything looks complete! You are ready to publish.
              </div>
            ) : (
              <ul className="space-y-2">
                {checklist.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-sm text-rose-600">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {item.message}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" onClick={() => setStep(4)}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`/dashboard/events/${event._id}/preview`}
                target="_blank"
                rel="noreferrer"
              >
                <Button variant="outline">
                  <ExternalLink className="h-4 w-4" />
                  Preview Draft Page
                </Button>
              </a>
              <Link to={`/dashboard/events/${event._id}`}>
                <Button variant="secondary">Keep as Draft</Button>
              </Link>
              <Button
                onClick={handlePublish}
                loading={publishing}
                disabled={checklist.length > 0}
              >
                <Rocket className="h-4 w-4" />
                Publish Event Now
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
