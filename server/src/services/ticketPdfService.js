import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { env } from '../config/env.js';

export async function streamTicketPdf({ res, registration }) {
  const event = registration.event;
  const verifyUrl = `${env.CLIENT_URL}/registration/${encodeURIComponent(
    registration.registrationId
  )}`;

  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    width: 180,
    margin: 1,
    color: { dark: '#1e1b4b', light: '#ffffff' },
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="ticket-${registration.registrationId}.pdf"`
  );

  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  doc.pipe(res);

  // Header Banner
  doc.rect(48, 48, 499, 86).fill('#4F46E5');
  doc
    .fillColor('#E0E7FF')
    .fontSize(10)
    .text('EVENTHUB FREE ADMISSION PASS', 68, 66);
  doc
    .fillColor('#FFFFFF')
    .fontSize(20)
    .text(event?.name || 'Event Ticket', 68, 84, { width: 450, ellipsis: true });

  // Ticket Card Body
  doc.roundedRect(48, 152, 499, 280, 10).stroke('#CBD5E1');

  const eventDateStr = event?.date
    ? new Date(event.date).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : 'TBD';

  const locationStr =
    event?.mode === 'online'
      ? event?.onlineLink || 'Online Event'
      : [event?.venue?.name, event?.venue?.address].filter(Boolean).join(', ') || 'See event page';

  doc.fillColor('#64748B').fontSize(9).text('REGISTRATION ID', 72, 176);
  doc
    .fillColor('#4F46E5')
    .fontSize(18)
    .text(registration.registrationId, 72, 190);

  doc.fillColor('#64748B').fontSize(9).text('ATTENDEE', 72, 228);
  doc.fillColor('#0F172A').fontSize(13).text(registration.name, 72, 242);
  doc.fillColor('#475569').fontSize(10).text(registration.email, 72, 260);

  doc.fillColor('#64748B').fontSize(9).text('TICKET CATEGORY', 72, 290);
  doc
    .fillColor('#0F172A')
    .fontSize(12)
    .text(registration.ticketCategory?.name || 'General Admission', 72, 304);

  doc.fillColor('#64748B').fontSize(9).text('DATE & TIME', 72, 338);
  doc
    .fillColor('#0F172A')
    .fontSize(11)
    .text(`${eventDateStr} (${event?.startTime || ''} - ${event?.endTime || ''} UTC)`, 72, 352, {
      width: 280,
    });

  doc.fillColor('#64748B').fontSize(9).text('LOCATION', 72, 384);
  doc
    .fillColor('#0F172A')
    .fontSize(10)
    .text(locationStr, 72, 398, { width: 280 });

  // QR Code on right side of card
  doc.image(qrBuffer, 385, 185, { width: 136, height: 136 });
  doc
    .fillColor('#64748B')
    .fontSize(8)
    .text('Scan to verify registration', 385, 330, { width: 136, align: 'center' });

  doc
    .fillColor('#94A3B8')
    .fontSize(9)
    .text(`Status: ${String(registration.status || 'confirmed').toUpperCase()}`, 48, 456);

  doc.end();
}
