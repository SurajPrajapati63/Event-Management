import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Edit2, Plus, Ticket, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { applyServerErrorsToForm, getErrorMessage } from '../../api/client';
import { eventApi } from '../../api/eventApi';
import { StatusPill } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState, Spinner } from '../ui/Feedback';
import { Checkbox, Input, Textarea } from '../ui/FormControls';
import { Modal } from '../ui/Modal';
import { ticketSchema } from '../../lib/validators';

export function TicketManager({ eventId, maxRegistrations, onCapacityChange }) {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState(null);
  const [capInput, setCapInput] = useState(maxRegistrations || 100);

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['event-tickets', eventId],
    queryFn: () => eventApi.listTickets(eventId),
    enabled: Boolean(eventId),
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(ticketSchema),
    defaultValues: { name: '', description: '', quantity: 50, isActive: true },
  });

  const openCreate = () => {
    setEditingTicket(null);
    reset({ name: '', description: '', quantity: 50, isActive: true });
    setModalOpen(true);
  };

  const openEdit = (ticket) => {
    setEditingTicket(ticket);
    reset({
      name: ticket.name,
      description: ticket.description || '',
      quantity: ticket.quantity,
      isActive: ticket.isActive,
    });
    setModalOpen(true);
  };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['event-tickets', eventId] });
    queryClient.invalidateQueries({ queryKey: ['event', eventId] });
  };

  const onSaveTicket = async (values) => {
    try {
      if (editingTicket) {
        await eventApi.updateTicket(eventId, editingTicket._id, values);
        toast.success('Ticket category updated');
      } else {
        await eventApi.createTicket(eventId, values);
        toast.success('Ticket category created');
      }
      setModalOpen(false);
      invalidate();
    } catch (err) {
      applyServerErrorsToForm(err, setError);
      toast.error(getErrorMessage(err, 'Failed to save ticket category'));
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (ticketId) => eventApi.deleteTicket(eventId, ticketId),
    onSuccess: () => {
      toast.success('Ticket category deleted');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not delete ticket category')),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (ticket) =>
      eventApi.updateTicket(eventId, ticket._id, { isActive: !ticket.isActive }),
    onSuccess: () => {
      toast.success('Ticket status updated');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const moveTicket = async (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= tickets.length) return;
    const reordered = [...tickets];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIndex, 0, moved);
    try {
      await eventApi.reorderTickets(
        eventId,
        reordered.map((t) => t._id)
      );
      invalidate();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to reorder tickets'));
    }
  };

  const handleSaveCap = async () => {
    try {
      await eventApi.update(eventId, { maxRegistrations: Number(capInput) });
      toast.success('Event capacity updated');
      invalidate();
      onCapacityChange?.(Number(capInput));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update capacity'));
    }
  };

  const totalCategoryQuantity = tickets.reduce((acc, t) => acc + (t.isActive ? t.quantity : 0), 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Event-Wide Capacity"
          description="Maximum total confirmed registrations allowed across all ticket categories combined."
        />
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-48">
            <Input
              label="Max Registrations"
              type="number"
              min={1}
              value={capInput}
              onChange={(e) => setCapInput(e.target.value)}
            />
          </div>
          <Button variant="outline" onClick={handleSaveCap}>
            Update Cap
          </Button>
          {totalCategoryQuantity > Number(capInput) && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Note: Active category quantities sum to {totalCategoryQuantity}, which exceeds the
              event cap ({capInput}). Remaining seats will still be capped at {capInput}.
            </p>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Free Ticket Categories"
          description="Define one or more ticket tiers (e.g. General Pass, Student, VIP). At least 1 active ticket is required to publish."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Ticket
            </Button>
          }
        />

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title="No ticket categories yet"
            description="Create a free ticket category so visitors can choose a pass when registering."
            action={
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add First Ticket
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {tickets.map((t, index) => (
              <div
                key={t._id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{t.name}</span>
                    <StatusPill status={t.isActive ? 'active' : 'inactive'} />
                  </div>
                  {t.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t.description}</p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Registered: <strong>{t.registeredCount}</strong> / {t.quantity} &bull;{' '}
                    Remaining (effective): <strong>{t.remainingSeats}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveTicket(index, -1)}
                    aria-label="Move up"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === tickets.length - 1}
                    onClick={() => moveTicket(index, 1)}
                    aria-label="Move down"
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => toggleActiveMutation.mutate(t)}
                  >
                    {t.isActive ? 'Deactivate' : 'Activate'}
                  </Button>

                  <Button size="sm" variant="outline" onClick={() => openEdit(t)}>
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={t.registeredCount > 0 || deleteMutation.isPending}
                    title={
                      t.registeredCount > 0
                        ? 'Categories with registrations cannot be deleted; deactivate instead'
                        : 'Delete category'
                    }
                    onClick={() => deleteMutation.mutate(t._id)}
                    className="text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTicket ? 'Edit Ticket Category' : 'Add Ticket Category'}
        description="All tickets are free. You cannot lower quantity below existing registrations."
      >
        <form onSubmit={handleSubmit(onSaveTicket)} className="space-y-4">
          <Input
            label="Category Name"
            required
            placeholder="General Admission"
            error={errors.name?.message}
            {...register('name')}
          />
          <Textarea
            label="Description"
            rows={2}
            placeholder="Includes access to all main stage talks and workshops"
            error={errors.description?.message}
            {...register('description')}
          />
          <Input
            label="Seat Quantity"
            type="number"
            required
            min={editingTicket ? Math.max(1, editingTicket.registeredCount) : 1}
            hint={
              editingTicket && editingTicket.registeredCount > 0
                ? `Minimum allowed: ${editingTicket.registeredCount} (already registered)`
                : undefined
            }
            error={errors.quantity?.message}
            {...register('quantity')}
          />
          <Checkbox
            label="Active (visible on public registration page)"
            {...register('isActive')}
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {editingTicket ? 'Save Changes' : 'Create Ticket'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
