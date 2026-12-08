import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { TicketCategory } from '../models/TicketCategory.js';
import { registerForEvent } from '../services/registrationService.js';
import { streamTicketPdf } from '../services/ticketPdfService.js';
import { deleteAsset, uploadImage } from '../services/uploadService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { EVENT_STATUSES, UPLOAD_LIMITS, sendSuccess } from '../utils/constants.js';
import { attachTicketRemaining, computeRegistrationState } from '../utils/eventState.js';

function formatPublicEvent(eventDoc) {
  return {
    id: eventDoc._id,
    name: eventDoc.name,
    slug: eventDoc.slug,
    description: eventDoc.description,
    category: eventDoc.category,
    date: eventDoc.date,
    startTime: eventDoc.startTime,
    endTime: eventDoc.endTime,
    mode: eventDoc.mode,
    venue: eventDoc.venue,
    onlineLink: eventDoc.onlineLink,
    organizer: eventDoc.organizer,
    contact: eventDoc.contact,
    bannerUrl: eventDoc.bannerUrl,
    logoUrl: eventDoc.logoUrl,
    images: (eventDoc.images || []).map((img) => ({ url: img.url })),
    videoUrl: eventDoc.videoUrl,
    status: eventDoc.status,
    registrationsClosed: eventDoc.registrationsClosed,
    registrationStart: eventDoc.registrationStart,
    registrationEnd: eventDoc.registrationEnd,
    maxRegistrations: eventDoc.maxRegistrations,
    registrationCount: eventDoc.registrationCount,
    landingPage: eventDoc.landingPage,
    formFields: (eventDoc.formFields || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
  };
}

export const getPublicEventBySlug = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase().trim();

  const event = await Event.findOne({
    slug,
    status: EVENT_STATUSES.PUBLISHED,
    isTakenDown: false,
  })
    .populate('organization', 'name logoUrl description isActive')
    .lean();

  if (!event || !event.organization?.isActive) {
    throw new ApiError(404, 'Event not found');
  }

  const allTickets = await TicketCategory.find({ event: event._id })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const activeTickets = allTickets.filter((t) => t.isActive);
  const ticketsWithRemaining = attachTicketRemaining(event, activeTickets);
  const registrationState = computeRegistrationState(event, allTickets);

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      event: formatPublicEvent(event),
      organization: {
        name: event.organization.name,
        logoUrl: event.organization.logoUrl,
        description: event.organization.description,
      },
      tickets: ticketsWithRemaining,
      registrationState,
    },
    message: 'Public event fetched successfully',
  });
});

export const registerPublicEvent = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase().trim();
  const idempotencyKey = req.get('Idempotency-Key') || '';

  let ticketCategoryId = req.body.ticketCategoryId;
  let answers = req.body.answers || {};
  const honeypot = req.body.website || req.body._hp || '';

  // Support multipart/form-data when dynamic form includes file-upload fields
  if (typeof answers === 'string') {
    try {
      answers = JSON.parse(answers);
    } catch {
      throw new ApiError(400, 'Invalid answers JSON payload');
    }
  }

  const uploadedAssets = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      if (file.fieldname.startsWith('file_')) {
        const fieldId = file.fieldname.slice('file_'.length);
        const uploaded = await uploadImage(file, {
          folder: 'form-files',
          maxBytes: UPLOAD_LIMITS.FORM_FILE_MAX_BYTES,
          fieldName: `answers.${fieldId}`,
        });
        uploadedAssets.push(uploaded.publicId);
        answers[fieldId] = uploaded.url;
      }
    }
  }

  try {
    const result = await registerForEvent({
      slug,
      ticketCategoryId,
      answers,
      honeypot,
      idempotencyKey,
    });

    return sendSuccess(res, {
      statusCode: 201,
      data: result,
      message: 'Registration confirmed',
    });
  } catch (err) {
    for (const publicId of uploadedAssets) {
      await deleteAsset(publicId);
    }
    throw err;
  }
});

export const getPublicRegistration = asyncHandler(async (req, res) => {
  const regCode = String(req.params.registrationId || '').toUpperCase().trim();

  const registration = await Registration.findOne({ registrationId: regCode })
    .populate(
      'event',
      'name slug date startTime endTime mode venue onlineLink organizer contact bannerUrl logoUrl isTakenDown'
    )
    .populate('ticketCategory', 'name description')
    .lean();

  if (!registration || !registration.event || registration.event.isTakenDown) {
    throw new ApiError(404, 'Registration not found');
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      registration: {
        registrationId: registration.registrationId,
        name: registration.name,
        email: registration.email,
        phone: registration.phone,
        status: registration.status,
        answersSnapshot: registration.answersSnapshot,
        createdAt: registration.createdAt,
        ticketCategory: registration.ticketCategory,
        event: {
          name: registration.event.name,
          slug: registration.event.slug,
          date: registration.event.date,
          startTime: registration.event.startTime,
          endTime: registration.event.endTime,
          mode: registration.event.mode,
          venue: registration.event.venue,
          onlineLink: registration.event.onlineLink,
          organizer: registration.event.organizer,
          contact: registration.event.contact,
          bannerUrl: registration.event.bannerUrl,
          logoUrl: registration.event.logoUrl,
        },
      },
    },
    message: 'Registration confirmation loaded',
  });
});

export const downloadPublicTicketPdf = asyncHandler(async (req, res) => {
  const regCode = String(req.params.registrationId || '').toUpperCase().trim();

  const registration = await Registration.findOne({ registrationId: regCode })
    .populate('event', 'name slug date startTime endTime mode venue onlineLink isTakenDown')
    .populate('ticketCategory', 'name')
    .lean();

  if (!registration || !registration.event || registration.event.isTakenDown) {
    throw new ApiError(404, 'Registration ticket not found');
  }

  await streamTicketPdf({ res, registration });
});
