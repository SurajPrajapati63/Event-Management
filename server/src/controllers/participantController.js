import mongoose from 'mongoose';
import { Registration } from '../models/Registration.js';
import { TicketCategory } from '../models/TicketCategory.js';
import { collectSnapshotColumns, streamRegistrationsCsv } from '../services/csvService.js';
import { sendRegistrationConfirmationEmail } from '../services/emailService.js';
import { cancelRegistration } from '../services/registrationService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { REGISTRATION_STATUSES, sendSuccess } from '../utils/constants.js';
import { attachTicketRemaining } from '../utils/eventState.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRegistrationFilter(eventId, query) {
  const filter = { event: eventId };

  const { search = '', ticketCategory, status, dateFrom, dateTo } = query;

  if (ticketCategory && mongoose.Types.ObjectId.isValid(ticketCategory)) {
    filter.ticketCategory = new mongoose.Types.ObjectId(ticketCategory);
  }

  if (status && Object.values(REGISTRATION_STATUSES).includes(status)) {
    filter.status = status;
  }

  if (dateFrom || dateTo) {
    filter.createdAt = {};
    if (dateFrom) {
      const start = new Date(dateFrom);
      if (!Number.isNaN(start.getTime())) {
        start.setUTCHours(0, 0, 0, 0);
        filter.createdAt.$gte = start;
      }
    }
    if (dateTo) {
      const end = new Date(dateTo);
      if (!Number.isNaN(end.getTime())) {
        // Inclusive of the entire end day
        end.setUTCHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }
    if (Object.keys(filter.createdAt).length === 0) {
      delete filter.createdAt;
    }
  }

  const trimmed = String(search).trim();
  if (trimmed) {
    const safeRegex = new RegExp(escapeRegex(trimmed), 'i');
    filter.$or = [
      { name: safeRegex },
      { email: safeRegex },
      { phone: safeRegex },
      { registrationId: safeRegex },
    ];
  }

  return filter;
}

function resolveSort(sortParam) {
  switch (sortParam) {
    case 'oldest':
      return { createdAt: 1 };
    case 'name_asc':
      return { name: 1, createdAt: -1 };
    case 'name_desc':
      return { name: -1, createdAt: -1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
}

export const listEventRegistrations = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = buildRegistrationFilter(req.event._id, req.query);
  const sortSpec = resolveSort(req.query.sort);

  const [registrations, total, snapshotSamples] = await Promise.all([
    Registration.find(filter)
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('ticketCategory', 'name')
      .lean(),
    Registration.countDocuments(filter),
    Registration.find({ event: req.event._id })
      .select('answersSnapshot.label')
      .limit(250)
      .lean(),
  ]);

  const dynamicColumns = collectSnapshotColumns(snapshotSamples, req.event.formFields || []);

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      registrations,
      columns: dynamicColumns,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
    message: 'Participants fetched successfully',
  });
});

export const getEventRegistrationDetail = asyncHandler(async (req, res) => {
  const { regId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(regId)) {
    throw new ApiError(404, 'Registration not found');
  }

  const registration = await Registration.findOne({ _id: regId, event: req.event._id })
    .populate('ticketCategory', 'name description')
    .lean();

  if (!registration) {
    throw new ApiError(404, 'Registration not found');
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: { registration },
    message: 'Participant details fetched',
  });
});

export const cancelEventRegistration = asyncHandler(async (req, res) => {
  const updated = await cancelRegistration({
    eventId: req.event._id,
    regId: req.params.regId,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: { registration: updated },
    message: 'Registration cancelled and seat freed',
  });
});

export const resendRegistrationEmail = asyncHandler(async (req, res) => {
  const { regId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(regId)) {
    throw new ApiError(404, 'Registration not found');
  }

  const registration = await Registration.findOne({ _id: regId, event: req.event._id });
  if (!registration) {
    throw new ApiError(404, 'Registration not found');
  }

  const ticketCategory = await TicketCategory.findById(registration.ticketCategory).lean();
  const result = await sendRegistrationConfirmationEmail(
    registration,
    req.event,
    ticketCategory
  );

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: result.sent
      ? 'Confirmation email sent successfully'
      : `Could not send email: ${result.reason}`,
  });
});

export const exportEventRegistrationsCsv = asyncHandler(async (req, res) => {
  const filter = buildRegistrationFilter(req.event._id, req.query);
  const sortSpec = resolveSort(req.query.sort);

  const snapshotSamples = await Registration.find(filter)
    .select('answersSnapshot.label')
    .limit(500)
    .lean();
  const dynamicColumns = collectSnapshotColumns(snapshotSamples, req.event.formFields || []);

  const cursor = Registration.find(filter)
    .sort(sortSpec)
    .populate('ticketCategory', 'name')
    .lean()
    .cursor();

  const today = new Date().toISOString().slice(0, 10);
  const filename = `${req.event.slug}-participants-${today}.csv`;

  await streamRegistrationsCsv({
    res,
    filename,
    cursor,
    dynamicColumns,
  });
});

export const getEventStats = asyncHandler(async (req, res) => {
  const eventId = req.event._id;

  const [statusCounts, dailyRaw, tickets] = await Promise.all([
    Registration.aggregate([
      { $match: { event: eventId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Registration.aggregate([
      { $match: { event: eventId, status: REGISTRATION_STATUSES.CONFIRMED } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    TicketCategory.find({ event: eventId }).sort({ order: 1, createdAt: 1 }).lean(),
  ]);

  let totalConfirmed = 0;
  let totalCancelled = 0;
  for (const row of statusCounts) {
    if (row._id === REGISTRATION_STATUSES.CONFIRMED) totalConfirmed = row.count;
    if (row._id === REGISTRATION_STATUSES.CANCELLED) totalCancelled = row.count;
  }

  // Fill missing days over the last 14 days (or from earliest day up to today, capped at 30 days)
  const dayCountsMap = new Map(dailyRaw.map((d) => [d._id, d.count]));
  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);

  const daysWindow = 14;
  const registrationsPerDay = [];
  for (let i = daysWindow - 1; i >= 0; i -= 1) {
    const d = new Date(todayUtc);
    d.setUTCDate(todayUtc.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    registrationsPerDay.push({
      date: key,
      count: dayCountsMap.get(key) || 0,
    });
  }

  const eventRemaining = Math.max(
    0,
    (req.event.maxRegistrations || 0) - (req.event.registrationCount || 0)
  );
  const perCategory = attachTicketRemaining(req.event, tickets).map((t) => ({
    id: t._id,
    name: t.name,
    quantity: t.quantity,
    registeredCount: t.registeredCount,
    remaining: t.remainingSeats,
    isActive: t.isActive,
  }));

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      totalConfirmed,
      totalCancelled,
      maxRegistrations: req.event.maxRegistrations,
      seatsRemaining: eventRemaining,
      perCategory,
      registrationsPerDay,
    },
    message: 'Event statistics fetched successfully',
  });
});
