import { env } from '../config/env.js';
import { getMailTransporter } from '../config/mailer.js';
import { Registration } from '../models/Registration.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEventDate(dateValue) {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function buildConfirmationEmailHtml({ registration, event, ticketCategory }) {
  const confirmationUrl = `${env.CLIENT_URL}/registration/${encodeURIComponent(
    registration.registrationId
  )}`;

  const locationText =
    event.mode === 'online'
      ? `Online (${event.onlineLink || 'Link shared by organizer'})`
      : [event.venue?.name, event.venue?.address].filter(Boolean).join(', ') || 'See event page';

  const summaryRows = (registration.answersSnapshot || [])
    .slice(0, 12)
    .map((item) => {
      const displayVal = Array.isArray(item.value) ? item.value.join(', ') : item.value ?? '—';
      return `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:40%;">
            ${escapeHtml(item.label)}
          </td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:500;">
            ${escapeHtml(displayVal || '—')}
          </td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Registration Confirmed</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:24px auto;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:28px 32px;color:#ffffff;">
      <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">
        EventHub Confirmation
      </p>
      <h1 style="margin:0;font-size:22px;font-weight:700;">You're registered for ${escapeHtml(event.name)}</h1>
    </div>

    <div style="padding:28px 32px;">
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
        Hi ${escapeHtml(registration.name)}, your free registration is confirmed. Keep your registration ID handy at check-in.
      </p>

      <div style="background:#f1f5f9;border-radius:10px;padding:16px 20px;margin-bottom:24px;">
        <div style="font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Registration ID</div>
        <div style="font-size:22px;font-weight:700;color:#4f46e5;letter-spacing:0.04em;margin-top:4px;">
          ${escapeHtml(registration.registrationId)}
        </div>
        <div style="margin-top:10px;font-size:14px;color:#334155;">
          <strong>Ticket:</strong> ${escapeHtml(ticketCategory?.name || 'General Admission')}
        </div>
        <div style="margin-top:4px;font-size:14px;color:#334155;">
          <strong>Date:</strong> ${escapeHtml(formatEventDate(event.date))} (${escapeHtml(event.startTime)} - ${escapeHtml(event.endTime)} UTC)
        </div>
        <div style="margin-top:4px;font-size:14px;color:#334155;">
          <strong>Location:</strong> ${escapeHtml(locationText)}
        </div>
      </div>

      ${
        summaryRows
          ? `<h3 style="margin:0 0 10px;font-size:14px;color:#334155;">Submitted Details</h3>
             <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:24px;">
               ${summaryRows}
             </table>`
          : ''
      }

      <div style="text-align:center;margin:24px 0 8px;">
        <a href="${escapeHtml(confirmationUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
          View Ticket &amp; Confirmation
        </a>
      </div>
    </div>

    <div style="padding:16px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;text-align:center;">
      Sent by EventHub on behalf of ${escapeHtml(event.organizer?.name || 'Event Organizer')}
    </div>
  </div>
</body>
</html>`;
}

export async function sendRegistrationConfirmationEmail(registration, event, ticketCategory) {
  const transporter = getMailTransporter();
  if (!transporter) {
    console.warn(
      `SMTP not configured; skipping confirmation email for ${registration.registrationId}`
    );
    return { sent: false, reason: 'SMTP is not configured' };
  }

  try {
    await transporter.sendMail({
      from: env.MAIL_FROM,
      to: registration.email,
      subject: `Registration Confirmed: ${event.name} (${registration.registrationId})`,
      html: buildConfirmationEmailHtml({ registration, event, ticketCategory }),
    });

    await Registration.updateOne({ _id: registration._id }, { $set: { emailSent: true } });
    return { sent: true };
  } catch (err) {
    console.error(
      `Failed to send confirmation email for ${registration.registrationId}:`,
      err.message
    );
    await Registration.updateOne({ _id: registration._id }, { $set: { emailSent: false } });
    return { sent: false, reason: err.message };
  }
}
