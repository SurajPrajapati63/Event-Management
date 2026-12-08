import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { applyServerErrorsToForm, getErrorMessage } from '../../api/client';
import { eventApi } from '../../api/eventApi';
import { toDateInputValue, toDateTimeLocalValue } from '../../lib/utils';
import { eventDetailsSchema } from '../../lib/validators';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { DatePicker, Input, Select, Textarea } from '../ui/FormControls';
import { ImageUploader } from '../ui/ImageUploader';

export function EventSettingsPanel({ event, onUpdated }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [slug, setSlug] = useState(event.slug || '');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const form = useForm({
    resolver: zodResolver(eventDetailsSchema),
    defaultValues: {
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
    },
  });

  const watchMode = form.watch('mode');

  const onSaveDetails = async (values) => {
    try {
      const payload = {
        ...values,
        slug: slug.trim().toLowerCase(),
        registrationStart: values.registrationStart
          ? new Date(values.registrationStart).toISOString()
          : null,
        registrationEnd: values.registrationEnd
          ? new Date(values.registrationEnd).toISOString()
          : null,
      };
      await eventApi.update(event._id, payload);
      toast.success('Event settings saved');
      onUpdated?.();
    } catch (err) {
      applyServerErrorsToForm(err, form.setError);
      toast.error(getErrorMessage(err, 'Failed to save event settings'));
    }
  };

  const handleUploadMedia = async (fieldName, file) => {
    const fd = new FormData();
    fd.append(fieldName, file);
    try {
      await eventApi.uploadMedia(event._id, fd);
      toast.success('Image uploaded');
      onUpdated?.();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Upload failed'));
    }
  };

  const handleRemoveMedia = async (type) => {
    try {
      await eventApi.removeMedia(event._id, { type });
      toast.success('Image removed');
      onUpdated?.();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Remove failed'));
    }
  };

  const handleStatusAction = async (action) => {
    try {
      await eventApi.updateStatus(event._id, action);
      toast.success(`Event ${action} completed`);
      onUpdated?.();
    } catch (err) {
      toast.error(getErrorMessage(err, `Could not ${action} event`));
    }
  };

  const handleDelete = async (confirmName) => {
    setDeleting(true);
    try {
      await eventApi.delete(event._id, confirmName);
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast.success('Event deleted');
      navigate('/dashboard/events', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete event'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Event Settings & Schedule" description="Update core details, public URL slug, and registration window." />
        <form onSubmit={form.handleSubmit(onSaveDetails)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Event Name"
              required
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
            <Input
              label="Public URL Slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              hint={`Public URL: /event/${slug || 'your-slug'}`}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Category"
              error={form.formState.errors.category?.message}
              {...form.register('category')}
            />
            <Input
              label="Promo Video URL (optional)"
              placeholder="https://youtube.com/watch?v=..."
              error={form.formState.errors.videoUrl?.message}
              {...form.register('videoUrl')}
            />
          </div>

          <Textarea
            label="Description"
            rows={4}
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
              label="Mode"
              options={[
                { value: 'offline', label: 'Offline' },
                { value: 'online', label: 'Online' },
                { value: 'hybrid', label: 'Hybrid' },
              ]}
              {...form.register('mode')}
            />
          </div>

          {(watchMode === 'offline' || watchMode === 'hybrid') && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Venue Name" {...form.register('venue.name')} />
              <Input label="Venue Address" {...form.register('venue.address')} />
              <Input
                label="Map Link"
                error={form.formState.errors.venue?.mapLink?.message}
                {...form.register('venue.mapLink')}
              />
            </div>
          )}

          {(watchMode === 'online' || watchMode === 'hybrid') && (
            <Input
              label="Online Link"
              error={form.formState.errors.onlineLink?.message}
              {...form.register('onlineLink')}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Registration Start"
              type="datetime-local"
              {...form.register('registrationStart')}
            />
            <Input
              label="Registration End"
              type="datetime-local"
              error={form.formState.errors.registrationEnd?.message}
              {...form.register('registrationEnd')}
            />
            <Input
              label="Max Registrations"
              type="number"
              min={Math.max(1, event.registrationCount || 0)}
              error={form.formState.errors.maxRegistrations?.message}
              {...form.register('maxRegistrations')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Support Email" type="email" {...form.register('contact.email')} />
            <Input label="Support Phone" {...form.register('contact.phone')} />
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={form.formState.isSubmitting}>
              <Save className="h-4 w-4" />
              Save Settings
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader title="Event Media" description="Replace or remove banner and logo images." />
        <div className="grid gap-6 md:grid-cols-2">
          <ImageUploader
            label="Event Banner (max 5 MB)"
            valueUrl={event.bannerUrl}
            maxMb={5}
            onSelectFile={(f) => handleUploadMedia('banner', f)}
            onRemove={event.bannerUrl ? () => handleRemoveMedia('banner') : undefined}
          />
          <ImageUploader
            label="Event Logo (max 2 MB)"
            valueUrl={event.logoUrl}
            maxMb={2}
            onSelectFile={(f) => handleUploadMedia('logo', f)}
            onRemove={event.logoUrl ? () => handleRemoveMedia('logo') : undefined}
          />
        </div>
      </Card>

      <Card className="border-rose-200 dark:border-rose-900">
        <CardHeader
          title="Danger Zone"
          description="Control visibility or permanently remove this event."
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {event.status === 'published' && (
              <Button variant="outline" onClick={() => handleStatusAction('unpublish')}>
                Unpublish Event
              </Button>
            )}
            {event.status !== 'cancelled' && (
              <Button variant="outline" onClick={() => handleStatusAction('cancel')}>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Cancel Event
              </Button>
            )}
          </div>

          <Button variant="danger" onClick={() => setDeleteDialogOpen(true)}>
            <Trash2 className="h-4 w-4" />
            Delete Event
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Delete Event Permanently?"
        description={
          event.registrationCount > 0
            ? `This event has ${event.registrationCount} registrations. Deleting it will permanently erase all tickets, registrations, and uploaded assets. Consider cancelling instead.`
            : 'This will permanently delete the event, its ticket categories, and media.'
        }
        confirmLabel="Delete Event"
        loading={deleting}
        requireTypedMatch={event.registrationCount > 0 ? event.name : ''}
      />
    </div>
  );
}
