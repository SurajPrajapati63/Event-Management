import { EVENT_STATUSES } from './constants.js';

/**
 * Combines an event UTC Date with a HH:mm time string into an exact UTC Date timestamp.
 */
export function combineDateAndTime(dateValue, timeStr = '23:59') {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;

  const [hoursRaw, minsRaw] = String(timeStr || '23:59').split(':');
  const hours = Number.parseInt(hoursRaw, 10);
  const mins = Number.parseInt(minsRaw, 10);

  const combined = new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      Number.isFinite(hours) ? hours : 23,
      Number.isFinite(mins) ? mins : 59,
      59,
      999
    )
  );
  return combined;
}

/**
 * Server-authoritative registration state calculation. Never relies on client clock.
 */
export function computeRegistrationState(event, ticketCategories = [], now = new Date()) {
  if (event.status === EVENT_STATUSES.CANCELLED) {
    return 'cancelled';
  }
  if (event.registrationsClosed) {
    return 'closed_manual';
  }

  const eventEnd = combineDateAndTime(event.date, event.endTime || '23:59');
  if (eventEnd && now > eventEnd) {
    return 'event_ended';
  }

  if (event.registrationStart && now < new Date(event.registrationStart)) {
    return 'not_started';
  }

  if (event.registrationEnd && now > new Date(event.registrationEnd)) {
    return 'closed_date';
  }

  const eventRemaining = Math.max(0, (event.maxRegistrations || 0) - (event.registrationCount || 0));
  if (eventRemaining <= 0) {
    return 'sold_out';
  }

  const activeCategories = ticketCategories.filter((c) => c.isActive);
  if (activeCategories.length > 0) {
    const anyCategoryAvailable = activeCategories.some(
      (c) => Math.max(0, c.quantity - c.registeredCount) > 0
    );
    if (!anyCategoryAvailable) {
      return 'sold_out';
    }
  }

  return 'open';
}

export function attachTicketRemaining(event, ticketCategories = []) {
  const eventRemaining = Math.max(0, (event.maxRegistrations || 0) - (event.registrationCount || 0));
  return ticketCategories.map((cat) => {
    const obj = typeof cat.toObject === 'function' ? cat.toObject() : { ...cat };
    const categoryRemaining = Math.max(0, obj.quantity - obj.registeredCount);
    return {
      ...obj,
      remainingSeats: Math.min(categoryRemaining, eventRemaining),
    };
  });
}

export function getPublishReadinessChecklist(event, ticketCategories = []) {
  const missing = [];

  if (!event.name || !event.name.trim()) {
    missing.push({ field: 'name', message: 'Event name is required' });
  }
  if (!event.date || Number.isNaN(new Date(event.date).getTime())) {
    missing.push({ field: 'date', message: 'Event date is required' });
  }

  const activeTickets = ticketCategories.filter((t) => t.isActive);
  if (activeTickets.length === 0) {
    missing.push({
      field: 'tickets',
      message: 'At least one active ticket category is required',
    });
  }

  if (!event.registrationStart || !event.registrationEnd) {
    missing.push({
      field: 'registrationWindow',
      message: 'Both registration start and end dates are required',
    });
  } else {
    const regStart = new Date(event.registrationStart);
    const regEnd = new Date(event.registrationEnd);
    if (regStart >= regEnd) {
      missing.push({
        field: 'registrationEnd',
        message: 'Registration end must be after registration start',
      });
    }
    const eventEnd = combineDateAndTime(event.date, event.endTime || '23:59');
    if (eventEnd && regEnd > eventEnd) {
      missing.push({
        field: 'registrationEnd',
        message: 'Registration end must be on or before the event end date/time',
      });
    }
  }

  if (!event.maxRegistrations || event.maxRegistrations < 1) {
    missing.push({
      field: 'maxRegistrations',
      message: 'Maximum registrations must be at least 1',
    });
  }

  return missing;
}
