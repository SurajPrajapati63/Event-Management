import mongoose from 'mongoose';
import { customAlphabet } from 'nanoid';
import { ZodError } from 'zod';
import { supportsTransactions } from '../config/db.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { TicketCategory } from '../models/TicketCategory.js';
import { ApiError } from '../utils/ApiError.js';
import { EVENT_STATUSES, REGISTRATION_STATUSES } from '../utils/constants.js';
import { computeRegistrationState } from '../utils/eventState.js';
import { buildDynamicAnswersSchema } from '../validators/dynamicFormValidator.js';
import { sendRegistrationConfirmationEmail } from './emailService.js';

const generateRegCode = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 8);

// Bounded in-memory idempotency cache (2 min TTL) to absorb accidental double-click submits
const idempotencyCache = new Map();
const IDEMPOTENCY_TTL_MS = 2 * 60 * 1000;

function getCachedIdempotentResult(key) {
  if (!key) return null;
  const entry = idempotencyCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    idempotencyCache.delete(key);
    return null;
  }
  return entry.result;
}

function setCachedIdempotentResult(key, result) {
  if (!key) return;
  if (idempotencyCache.size >= 500) {
    const oldestKey = idempotencyCache.keys().next().value;
    if (oldestKey) idempotencyCache.delete(oldestKey);
  }
  idempotencyCache.set(key, {
    result,
    expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
  });
}

function extractCoreParticipantInfo(formFields, parsedAnswers) {
  let name = '';
  let email = '';
  let phone = '';

  for (const field of formFields) {
    const val = parsedAnswers[field.id];
    if (val === undefined || val === null || val === '') continue;

    if (!email && (field.key === 'email' || field.type === 'email')) {
      email = String(val).trim().toLowerCase();
    } else if (
      !name &&
      (field.key === 'full_name' || field.key === 'name' || (field.isCore && field.type === 'text'))
    ) {
      name = String(val).trim();
    } else if (!phone && (field.key === 'phone' || field.type === 'phone')) {
      phone = String(val).trim();
    }
  }

  return { name, email, phone };
}

function stateToFriendlyError(state) {
  const messages = {
    cancelled: 'This event has been cancelled and is no longer accepting registrations',
    closed_manual: 'Registrations for this event have been closed by the organizer',
    event_ended: 'This event has already ended',
    not_started: 'Registrations for this event have not started yet',
    closed_date: 'The registration window for this event has closed',
    sold_out: 'All tickets for this event are sold out',
  };
  return messages[state] || 'Registrations are currently closed for this event';
}

export async function registerForEvent({
  slug,
  ticketCategoryId,
  answers = {},
  honeypot = '',
  idempotencyKey = '',
}) {
  if (honeypot && String(honeypot).trim() !== '') {
    throw new ApiError(400, 'Invalid submission detected');
  }

  const scopedIdempotencyKey = idempotencyKey ? `${slug}:${idempotencyKey}` : '';
  const cached = getCachedIdempotentResult(scopedIdempotencyKey);
  if (cached) {
    return cached;
  }

  const event = await Event.findOne({
    slug: String(slug).toLowerCase(),
    status: EVENT_STATUSES.PUBLISHED,
    isTakenDown: false,
  });

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (!ticketCategoryId || !mongoose.Types.ObjectId.isValid(ticketCategoryId)) {
    throw new ApiError(400, 'Please select a valid ticket category', [
      { field: 'ticketCategoryId', message: 'Invalid ticket category' },
    ]);
  }

  const allTickets = await TicketCategory.find({ event: event._id }).lean();
  const state = computeRegistrationState(event, allTickets);
  if (state !== 'open') {
    throw new ApiError(409, stateToFriendlyError(state));
  }

  const selectedTicket = allTickets.find(
    (t) => t._id.toString() === String(ticketCategoryId) && t.isActive
  );
  if (!selectedTicket) {
    throw new ApiError(404, 'Selected ticket category is unavailable', [
      { field: 'ticketCategoryId', message: 'Ticket category not found or inactive' },
    ]);
  }

  // Validate dynamic form answers against runtime Zod schema built from event.formFields
  const dynamicSchema = buildDynamicAnswersSchema(event.formFields || []);
  let parsedAnswers;
  try {
    parsedAnswers = dynamicSchema.parse(answers);
  } catch (err) {
    if (err instanceof ZodError) {
      const mappedErrors = err.issues.map((issue) => ({
        field: issue.path.length > 0 ? `answers.${issue.path.join('.')}` : 'answers',
        message: issue.message,
      }));
      throw new ApiError(400, 'Please fix the highlighted form errors', mappedErrors);
    }
    throw err;
  }

  const { name, email, phone } = extractCoreParticipantInfo(event.formFields || [], parsedAnswers);
  if (!name || !email) {
    throw new ApiError(400, 'Participant name and email are required');
  }

  const answersSnapshot = (event.formFields || [])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((field) => ({
      fieldId: field.id,
      label: field.label,
      type: field.type,
      value: parsedAnswers[field.id] ?? null,
    }));

  const registrationId = `EVT-${generateRegCode()}`;

  const registrationPayload = {
    event: event._id,
    ticketCategory: selectedTicket._id,
    registrationId,
    answers: parsedAnswers,
    answersSnapshot,
    name,
    email,
    phone,
    status: REGISTRATION_STATUSES.CONFIRMED,
    emailSent: false,
  };

  let createdRegistration;
  const useTransaction = await supportsTransactions();

  if (useTransaction) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const ticketUpdate = await TicketCategory.findOneAndUpdate(
          {
            _id: selectedTicket._id,
            event: event._id,
            isActive: true,
            $expr: { $lt: ['$registeredCount', '$quantity'] },
          },
          { $inc: { registeredCount: 1 } },
          { new: true, session }
        );
        if (!ticketUpdate) {
          throw new ApiError(409, 'Selected ticket category is sold out');
        }

        const eventUpdate = await Event.findOneAndUpdate(
          {
            _id: event._id,
            status: EVENT_STATUSES.PUBLISHED,
            isTakenDown: false,
            registrationsClosed: false,
            $expr: { $lt: ['$registrationCount', '$maxRegistrations'] },
          },
          { $inc: { registrationCount: 1 } },
          { new: true, session }
        );
        if (!eventUpdate) {
          throw new ApiError(409, 'Event has reached maximum capacity');
        }

        try {
          const [doc] = await Registration.create([registrationPayload], { session });
          createdRegistration = doc;
        } catch (err) {
          if (err.code === 11000) {
            if (err.keyPattern?.email || err.keyPattern?.['event_1_email_1'] || err.message?.includes('email')) {
              throw new ApiError(
                409,
                'You have already registered for this event with this email address',
                [{ field: 'email', message: 'Already registered for this event' }]
              );
            }
          }
          throw err;
        }
      });
    } finally {
      await session.endSession();
    }
  } else {
    // Atomic 3-step reservation with compensating rollbacks for standalone MongoDB
    const ticketUpdate = await TicketCategory.findOneAndUpdate(
      {
        _id: selectedTicket._id,
        event: event._id,
        isActive: true,
        $expr: { $lt: ['$registeredCount', '$quantity'] },
      },
      { $inc: { registeredCount: 1 } },
      { new: true }
    );

    if (!ticketUpdate) {
      throw new ApiError(409, 'Selected ticket category is sold out');
    }

    const eventUpdate = await Event.findOneAndUpdate(
      {
        _id: event._id,
        status: EVENT_STATUSES.PUBLISHED,
        isTakenDown: false,
        registrationsClosed: false,
        $expr: { $lt: ['$registrationCount', '$maxRegistrations'] },
      },
      { $inc: { registrationCount: 1 } },
      { new: true }
    );

    if (!eventUpdate) {
      // Compensating rollback for Step 1
      await TicketCategory.updateOne(
        { _id: selectedTicket._id, registeredCount: { $gt: 0 } },
        { $inc: { registeredCount: -1 } }
      );
      throw new ApiError(409, 'Event has reached maximum capacity');
    }

    let created = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        if (attempt > 0) {
          registrationPayload.registrationId = `EVT-${generateRegCode()}`;
        }
        created = await Registration.create(registrationPayload);
        break;
      } catch (err) {
        // Retry only on rare registrationId collision; otherwise roll back both seat counters
        if (err.code === 11000 && err.keyPattern?.registrationId && attempt < 2) {
          continue;
        }

        await Event.updateOne(
          { _id: event._id, registrationCount: { $gt: 0 } },
          { $inc: { registrationCount: -1 } }
        );
        await TicketCategory.updateOne(
          { _id: selectedTicket._id, registeredCount: { $gt: 0 } },
          { $inc: { registeredCount: -1 } }
        );

        if (err.code === 11000) {
          throw new ApiError(
            409,
            'You have already registered for this event with this email address',
            [{ field: 'email', message: 'Already registered for this event' }]
          );
        }
        throw err;
      }
    }
    createdRegistration = created;
  }

  // Send confirmation email asynchronously after commit so email issues never fail registration
  setImmediate(() => {
    sendRegistrationConfirmationEmail(createdRegistration, event, selectedTicket).catch((err) => {
      console.error('Async email dispatch error:', err.message);
    });
  });

  const result = {
    registration: {
      id: createdRegistration._id,
      registrationId: createdRegistration.registrationId,
      name: createdRegistration.name,
      email: createdRegistration.email,
      phone: createdRegistration.phone,
      status: createdRegistration.status,
      ticketCategory: {
        id: selectedTicket._id,
        name: selectedTicket.name,
      },
      answersSnapshot: createdRegistration.answersSnapshot,
      createdAt: createdRegistration.createdAt,
    },
  };

  setCachedIdempotentResult(scopedIdempotencyKey, result);
  return result;
}

export async function cancelRegistration({ eventId, regId }) {
  if (!mongoose.Types.ObjectId.isValid(regId)) {
    throw new ApiError(404, 'Registration not found');
  }

  const useTransaction = await supportsTransactions();
  let cancelledDoc;

  if (useTransaction) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        cancelledDoc = await Registration.findOneAndUpdate(
          { _id: regId, event: eventId, status: REGISTRATION_STATUSES.CONFIRMED },
          { $set: { status: REGISTRATION_STATUSES.CANCELLED } },
          { new: true, session }
        );

        if (!cancelledDoc) {
          const exists = await Registration.findOne({ _id: regId, event: eventId }).session(session);
          if (!exists) throw new ApiError(404, 'Registration not found');
          throw new ApiError(400, 'Registration is already cancelled');
        }

        await TicketCategory.updateOne(
          { _id: cancelledDoc.ticketCategory, registeredCount: { $gt: 0 } },
          { $inc: { registeredCount: -1 } },
          { session }
        );
        await Event.updateOne(
          { _id: eventId, registrationCount: { $gt: 0 } },
          { $inc: { registrationCount: -1 } },
          { session }
        );
      });
    } finally {
      await session.endSession();
    }
  } else {
    cancelledDoc = await Registration.findOneAndUpdate(
      { _id: regId, event: eventId, status: REGISTRATION_STATUSES.CONFIRMED },
      { $set: { status: REGISTRATION_STATUSES.CANCELLED } },
      { new: true }
    );

    if (!cancelledDoc) {
      const exists = await Registration.findOne({ _id: regId, event: eventId }).lean();
      if (!exists) throw new ApiError(404, 'Registration not found');
      throw new ApiError(400, 'Registration is already cancelled');
    }

    await Promise.all([
      TicketCategory.updateOne(
        { _id: cancelledDoc.ticketCategory, registeredCount: { $gt: 0 } },
        { $inc: { registeredCount: -1 } }
      ),
      Event.updateOne(
        { _id: eventId, registrationCount: { $gt: 0 } },
        { $inc: { registrationCount: -1 } }
      ),
    ]);
  }

  return cancelledDoc;
}
