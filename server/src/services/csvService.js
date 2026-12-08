/**
 * Neutralizes spreadsheet formula injection (CSV/Excel) and escapes quotes/commas/newlines.
 */
export function formatCsvCell(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    return '';
  }

  let str = Array.isArray(rawValue) ? rawValue.join('; ') : String(rawValue);

  // Prefix formula-triggering leading characters with a single quote
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function buildCsvRow(cells) {
  return `${cells.map(formatCsvCell).join(',')}\r\n`;
}

export function collectSnapshotColumns(registrations, eventFormFields = []) {
  const orderedLabels = [];
  const seen = new Set();

  for (const field of eventFormFields) {
    if (field.label && !seen.has(field.label)) {
      seen.add(field.label);
      orderedLabels.push(field.label);
    }
  }

  for (const reg of registrations) {
    for (const snap of reg.answersSnapshot || []) {
      if (snap.label && !seen.has(snap.label)) {
        seen.add(snap.label);
        orderedLabels.push(snap.label);
      }
    }
  }

  return orderedLabels;
}

export async function streamRegistrationsCsv({
  res,
  filename,
  cursor,
  dynamicColumns,
}) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  // Write UTF-8 BOM so Microsoft Excel opens Unicode text cleanly
  res.write('\uFEFF');

  const fixedHeaders = [
    'Registration ID',
    'Name',
    'Email',
    'Phone',
    'Ticket Category',
    'Status',
    'Email Sent',
    'Registered At (UTC)',
  ];

  res.write(buildCsvRow([...fixedHeaders, ...dynamicColumns]));

  for await (const reg of cursor) {
    const answerByLabel = new Map();
    for (const snap of reg.answersSnapshot || []) {
      answerByLabel.set(snap.label, snap.value);
    }

    const fixedValues = [
      reg.registrationId,
      reg.name,
      reg.email,
      reg.phone || '',
      reg.ticketCategory?.name || 'Unknown',
      reg.status,
      reg.emailSent ? 'Yes' : 'No',
      reg.createdAt ? new Date(reg.createdAt).toISOString() : '',
    ];

    const dynamicValues = dynamicColumns.map((label) => {
      const val = answerByLabel.get(label);
      return val === undefined || val === null ? '' : val;
    });

    res.write(buildCsvRow([...fixedValues, ...dynamicValues]));
  }

  res.end();
}
