import { API_ORIGIN } from '../api/client';

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  if (url.startsWith('/')) {
    return `${API_ORIGIN}${url}`;
  }
  return url;
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDateInputValue(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function toDateTimeLocalValue(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

/**
 * Picks dark or white foreground text based on WCAG relative luminance of a hex background.
 */
export function getContrastTextColor(hexColor) {
  if (!hexColor || !/^#[0-9A-Fa-f]{6}$/.test(hexColor)) {
    return '#FFFFFF';
  }
  const r = parseInt(hexColor.slice(1, 3), 16) / 255;
  const g = parseInt(hexColor.slice(3, 5), 16) / 255;
  const b = parseInt(hexColor.slice(5, 7), 16) / 255;

  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.42 ? '#0F172A' : '#FFFFFF';
}

export async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

export function downloadIcsCalendar(event, registration) {
  const dateObj = new Date(event.date);
  const [sh = '09', sm = '00'] = (event.startTime || '09:00').split(':');
  const [eh = '17', em = '00'] = (event.endTime || '17:00').split(':');

  const start = new Date(
    Date.UTC(
      dateObj.getUTCFullYear(),
      dateObj.getUTCMonth(),
      dateObj.getUTCDate(),
      Number(sh),
      Number(sm),
      0
    )
  );
  const end = new Date(
    Date.UTC(
      dateObj.getUTCFullYear(),
      dateObj.getUTCMonth(),
      dateObj.getUTCDate(),
      Number(eh),
      Number(em),
      0
    )
  );

  const fmtIcs = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const location =
    event.mode === 'online'
      ? event.onlineLink || 'Online Event'
      : [event.venue?.name, event.venue?.address].filter(Boolean).join(', ');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EventHub//Event Registration//EN',
    'BEGIN:VEVENT',
    `UID:${registration.registrationId}@eventhub`,
    `DTSTAMP:${fmtIcs(new Date())}`,
    `DTSTART:${fmtIcs(start)}`,
    `DTEND:${fmtIcs(end)}`,
    `SUMMARY:${(event.name || 'Event').replace(/[\r\n]/g, ' ')}`,
    `DESCRIPTION:Registration ID: ${registration.registrationId}`,
    `LOCATION:${(location || '').replace(/[\r\n]/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.slug || 'event'}-${registration.registrationId}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const REGISTRATION_STATE_META = {
  open: {
    label: 'Registrations Open',
    tone: 'success',
    message: 'Select your free ticket below to reserve your spot.',
  },
  not_started: {
    label: 'Opening Soon',
    tone: 'info',
    message: 'Registrations have not opened yet. Check back soon!',
  },
  closed_manual: {
    label: 'Registrations Closed',
    tone: 'warning',
    message: 'The organizer has temporarily closed registrations for this event.',
  },
  closed_date: {
    label: 'Registration Ended',
    tone: 'neutral',
    message: 'The registration window for this event has closed.',
  },
  sold_out: {
    label: 'Sold Out',
    tone: 'danger',
    message: 'All available seats have been claimed.',
  },
  event_ended: {
    label: 'Event Ended',
    tone: 'neutral',
    message: 'This event has already taken place.',
  },
  cancelled: {
    label: 'Event Cancelled',
    tone: 'danger',
    message: 'This event has been cancelled by the organizer.',
  },
};
