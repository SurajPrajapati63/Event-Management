import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { supportsTransactions } from '../config/db.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { TicketCategory } from '../models/TicketCategory.js';
import { generateUniqueSlug } from '../services/slugService.js';
import { deleteAsset, uploadImage } from '../services/uploadService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { EVENT_STATUSES, UPLOAD_LIMITS, sendSuccess } from '../utils/constants.js';
import {
  attachTicketRemaining,
  combineDateAndTime,
  computeRegistrationState,
  getPublishReadinessChecklist,
} from '../utils/eventState.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildDefaultFormFields() {
  return [
    {
      id: crypto.randomUUID(),
      key: 'full_name',
      label: 'Full Name',
      type: 'text',
      required: true,
      placeholder: 'Enter your full name',
      helpText: '',
      options: [],
      validation: { minLength: 2, maxLength: 100 },
      order: 0,
      isCore: true,
    },
    {
      id: crypto.randomUUID(),
      key: 'email',
      label: 'Email Address',
      type: 'email',
      required: true,
      placeholder: 'you@example.com',
      helpText: 'Your ticket confirmation will be sent here',
      options: [],
      validation: {},
      order: 1,
      isCore: true,
    },
    {
      id: crypto.randomUUID(),
      key: 'phone',
      label: 'Phone Number',
      type: 'phone',
      required: false,
      placeholder: '+91 9876543210',
      helpText: '',
      options: [],
      validation: {},
      order: 2,
      isCore: true,
    },
  ];
}

function buildDefaultLandingPage(eventData, org) {
  return {
    template: 'modern-hero',
    theme: {
      primaryColor: '#4F46E5',
      secondaryColor: '#7C3AED',
      fontFamily: 'Inter',
      backgroundColor: '#F8FAFC',
      buttonStyle: 'rounded',
    },
    hero: {
      heading: eventData.name,
      subheading: eventData.description ? eventData.description.slice(0, 160) : 'Join us for this upcoming event.',
      ctaText: 'Register Now',
    },
    highlights: [],
    sections: [
      {
        id: crypto.randomUUID(),
        type: 'about',
        title: 'About the Event',
        enabled: true,
        order: 0,
        content: {
          body: eventData.description || '',
        },
      },
      {
        id: crypto.randomUUID(),
        type: 'venue',
        title: 'Location & Access',
        enabled: true,
        order: 1,
        content: {
          showMap: true,
          instructions: '',
        },
      },
      {
        id: crypto.randomUUID(),
        type: 'contact',
        title: 'Questions & Support',
        enabled: true,
        order: 2,
        content: {
          note: '',
          email: eventData.contact?.email || org?.email || '',
          phone: eventData.contact?.phone || org?.phone || '',
        },
      },
    ],
  };
}

export const createEvent = asyncHandler(async (req, res) => {
  const payload = req.body;
  const org = req.user.organization;

  const defaultFormFields = buildDefaultFormFields();
  const defaultLandingPage = buildDefaultLandingPage(payload, org);

  let event = null;
  let attempts = 0;

  while (!event && attempts < 3) {
    attempts += 1;
    const slug = await generateUniqueSlug(payload.name);
    try {
      event = await Event.create({
        ...payload,
        organization: req.user.id,
        slug,
        status: EVENT_STATUSES.DRAFT,
        registrationCount: 0,
        registrationsClosed: false,
        isTakenDown: false,
        organizer: payload.organizer || {
          name: org.name,
          email: org.email,
          phone: org.phone || '',
        },
        contact: payload.contact || {
          email: org.email,
          phone: org.phone || '',
        },
        formFields: defaultFormFields,
        landingPage: defaultLandingPage,
      });
    } catch (err) {
      // Retry if a concurrent request claimed the generated slug
      if (err.code === 11000 && err.keyPattern?.slug && attempts < 3) {
        continue;
      }
      throw err;
    }
  }

  return sendSuccess(res, {
    statusCode: 201,
    data: { event },
    message: 'Event created as draft',
  });
});

export const listEvents = asyncHandler(async (req, res) => {
  const { status, search = '', page = 1, limit = 12 } = req.query;
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 12));

  const filter = { organization: req.user.id };
  if (status && Object.values(EVENT_STATUSES).includes(status)) {
    filter.status = status;
  }

  const trimmedSearch = String(search).trim();
  if (trimmedSearch) {
    const safeRegex = new RegExp(escapeRegex(trimmedSearch), 'i');
    filter.$or = [{ name: safeRegex }, { slug: safeRegex }, { category: safeRegex }];
  }

  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Event.countDocuments(filter),
  ]);

  const eventIds = events.map((e) => e._id);
  const tickets = await TicketCategory.find({ event: { $in: eventIds } }).lean();
  const ticketsByEvent = new Map();
  for (const t of tickets) {
    const key = t.event.toString();
    if (!ticketsByEvent.has(key)) ticketsByEvent.set(key, []);
    ticketsByEvent.get(key).push(t);
  }

  const enriched = events.map((ev) => {
    const evTickets = ticketsByEvent.get(ev._id.toString()) || [];
    return {
      ...ev,
      registrationState: computeRegistrationState(ev, evTickets),
      ticketCategoryCount: evTickets.length,
    };
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      events: enriched,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    },
    message: 'Events fetched successfully',
  });
});

export const getEvent = asyncHandler(async (req, res) => {
  const tickets = await TicketCategory.find({ event: req.event._id })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const ticketsWithRemaining = attachTicketRemaining(req.event, tickets);
  const registrationState = computeRegistrationState(req.event, tickets);
  const publishChecklist = getPublishReadinessChecklist(req.event, tickets);

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      event: req.event,
      tickets: ticketsWithRemaining,
      registrationState,
      publishChecklist,
    },
    message: 'Event fetched successfully',
  });
});

export const previewEvent = asyncHandler(async (req, res) => {
  const tickets = await TicketCategory.find({ event: req.event._id, isActive: true })
    .sort({ order: 1, createdAt: 1 })
    .lean();

  const ticketsWithRemaining = attachTicketRemaining(req.event, tickets);
  const registrationState = computeRegistrationState(req.event, tickets);

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      event: req.event,
      organization: {
        name: req.user.organization.name,
        logoUrl: req.user.organization.logoUrl,
        description: req.user.organization.description,
      },
      tickets: ticketsWithRemaining,
      registrationState,
      isPreview: true,
    },
    message: 'Event preview loaded',
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = req.event;
  const updates = { ...req.body };

  if (
    updates.maxRegistrations !== undefined &&
    updates.maxRegistrations < event.registrationCount
  ) {
    throw new ApiError(
      400,
      `Cannot reduce maxRegistrations (${updates.maxRegistrations}) below current registered count (${event.registrationCount})`,
      [
        {
          field: 'maxRegistrations',
          message: `Must be at least ${event.registrationCount} (current registrations)`,
        },
      ]
    );
  }

  const effectiveDate = updates.date !== undefined ? updates.date : event.date;
  const effectiveStart = updates.startTime !== undefined ? updates.startTime : event.startTime;
  const effectiveEnd = updates.endTime !== undefined ? updates.endTime : event.endTime;
  const effectiveRegStart =
    updates.registrationStart !== undefined ? updates.registrationStart : event.registrationStart;
  const effectiveRegEnd =
    updates.registrationEnd !== undefined ? updates.registrationEnd : event.registrationEnd;

  const dateErrors = [];
  if (effectiveStart && effectiveEnd && effectiveEnd <= effectiveStart) {
    dateErrors.push({ field: 'endTime', message: 'End time must be after start time' });
  }
  if (effectiveRegStart && effectiveRegEnd && new Date(effectiveRegStart) >= new Date(effectiveRegEnd)) {
    dateErrors.push({
      field: 'registrationEnd',
      message: 'Registration end must be after registration start',
    });
  }
  if (effectiveRegEnd && effectiveDate) {
    const eventEnd = combineDateAndTime(effectiveDate, effectiveEnd || '23:59');
    if (eventEnd && new Date(effectiveRegEnd) > eventEnd) {
      dateErrors.push({
        field: 'registrationEnd',
        message: 'Registration end must be on or before the event end date/time',
      });
    }
  }
  if (dateErrors.length > 0) {
    throw new ApiError(400, 'Invalid event date or registration window', dateErrors);
  }

  if (updates.slug && updates.slug !== event.slug) {
    const existingSlug = await Event.exists({ slug: updates.slug, _id: { $ne: event._id } });
    if (existingSlug) {
      throw new ApiError(409, 'This event slug is already in use', [
        { field: 'slug', message: 'Slug is already taken' },
      ]);
    }
  }

  Object.assign(event, updates);
  await event.save();

  return sendSuccess(res, {
    statusCode: 200,
    data: { event },
    message: 'Event updated successfully',
  });
});

export const uploadEventMedia = asyncHandler(async (req, res) => {
  const event = req.event;
  const files = req.files || {};

  const bannerFile = files.banner?.[0];
  const logoFile = files.logo?.[0];
  const galleryFile = files.gallery?.[0];
  const sectionImageFile = files.sectionImage?.[0];

  if (!bannerFile && !logoFile && !galleryFile && !sectionImageFile) {
    throw new ApiError(400, 'Please upload a banner, logo, gallery, or sectionImage file');
  }

  if (sectionImageFile) {
    const uploaded = await uploadImage(sectionImageFile, {
      folder: 'events',
      maxBytes: UPLOAD_LIMITS.BANNER_MAX_BYTES,
      fieldName: 'sectionImage',
    });
    return sendSuccess(res, {
      statusCode: 200,
      data: { asset: uploaded },
      message: 'Section image uploaded',
    });
  }

  const assetsToDelete = [];

  if (bannerFile) {
    const uploaded = await uploadImage(bannerFile, {
      folder: 'banners',
      maxBytes: UPLOAD_LIMITS.BANNER_MAX_BYTES,
      fieldName: 'banner',
    });
    if (event.bannerPublicId) assetsToDelete.push(event.bannerPublicId);
    event.bannerUrl = uploaded.url;
    event.bannerPublicId = uploaded.publicId;
  }

  if (logoFile) {
    const uploaded = await uploadImage(logoFile, {
      folder: 'logos',
      maxBytes: UPLOAD_LIMITS.LOGO_MAX_BYTES,
      fieldName: 'logo',
    });
    if (event.logoPublicId) assetsToDelete.push(event.logoPublicId);
    event.logoUrl = uploaded.url;
    event.logoPublicId = uploaded.publicId;
  }

  if (galleryFile) {
    if (event.images.length >= 8) {
      throw new ApiError(400, 'Maximum of 8 gallery images allowed per event');
    }
    const uploaded = await uploadImage(galleryFile, {
      folder: 'events',
      maxBytes: UPLOAD_LIMITS.BANNER_MAX_BYTES,
      fieldName: 'gallery',
    });
    event.images.push(uploaded);
  }

  await event.save();

  for (const oldId of assetsToDelete) {
    await deleteAsset(oldId);
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: { event },
    message: 'Event media updated successfully',
  });
});

export const removeEventMedia = asyncHandler(async (req, res) => {
  const event = req.event;
  const { type, publicId } = req.body || {};

  if (type === 'banner') {
    const oldId = event.bannerPublicId;
    event.bannerUrl = '';
    event.bannerPublicId = '';
    await event.save();
    if (oldId) await deleteAsset(oldId);
  } else if (type === 'logo') {
    const oldId = event.logoPublicId;
    event.logoUrl = '';
    event.logoPublicId = '';
    await event.save();
    if (oldId) await deleteAsset(oldId);
  } else if (type === 'gallery' && publicId) {
    const idx = event.images.findIndex((img) => img.publicId === publicId);
    if (idx === -1) {
      throw new ApiError(404, 'Gallery image not found');
    }
    event.images.splice(idx, 1);
    await event.save();
    await deleteAsset(publicId);
  } else {
    throw new ApiError(400, 'Specify media type (banner, logo, or gallery with publicId)');
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: { event },
    message: 'Media removed successfully',
  });
});

export const updateEventStatus = asyncHandler(async (req, res) => {
  const event = req.event;
  const { action } = req.body;

  if (action === 'publish') {
    if (event.isTakenDown) {
      throw new ApiError(
        403,
        'This event was taken down by platform administration and cannot be published'
      );
    }

    const tickets = await TicketCategory.find({ event: event._id }).lean();
    const missing = getPublishReadinessChecklist(event, tickets);
    if (missing.length > 0) {
      throw new ApiError(400, 'Event cannot be published until all required items are complete', missing);
    }

    event.status = EVENT_STATUSES.PUBLISHED;
    event.registrationsClosed = false;
  } else if (action === 'unpublish') {
    if (event.status === EVENT_STATUSES.CANCELLED) {
      throw new ApiError(400, 'Cancelled events cannot be unpublished');
    }
    event.status = EVENT_STATUSES.UNPUBLISHED;
  } else if (action === 'close') {
    event.registrationsClosed = true;
  } else if (action === 'reopen') {
    if (event.status === EVENT_STATUSES.CANCELLED) {
      throw new ApiError(400, 'Cancelled events cannot be reopened');
    }
    event.registrationsClosed = false;
  } else if (action === 'cancel') {
    event.status = EVENT_STATUSES.CANCELLED;
    event.registrationsClosed = true;
  }

  await event.save();

  return sendSuccess(res, {
    statusCode: 200,
    data: { event },
    message: `Event ${action} completed successfully`,
  });
});

export const updateLandingPage = asyncHandler(async (req, res) => {
  const event = req.event;
  event.landingPage = req.body;
  await event.save();

  return sendSuccess(res, {
    statusCode: 200,
    data: { landingPage: event.landingPage },
    message: 'Landing page saved successfully',
  });
});

export const updateFormFields = asyncHandler(async (req, res) => {
  const event = req.event;
  const incomingFields = req.body.formFields;

  const hasRegistrations =
    event.registrationCount > 0 || Boolean(await Registration.exists({ event: event._id }));

  if (hasRegistrations) {
    const existingById = new Map((event.formFields || []).map((f) => [f.id, f]));
    for (const nextField of incomingFields) {
      const prevField = existingById.get(nextField.id);
      if (prevField && prevField.type !== nextField.type) {
        throw new ApiError(
          400,
          `Cannot change field type for "${prevField.label}" after registrations exist. Add a new field instead.`,
          [
            {
              field: 'formFields',
              message: `Type change blocked on "${prevField.label}" (${prevField.type} -> ${nextField.type})`,
            },
          ]
        );
      }
    }
  }

  event.formFields = incomingFields.map((field, index) => ({
    ...field,
    order: index,
  }));
  await event.save();

  return sendSuccess(res, {
    statusCode: 200,
    data: { formFields: event.formFields },
    message: 'Registration form saved successfully',
  });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const event = req.event;
  const confirmName = req.body?.confirmName || req.query?.confirmName || '';

  const hasRegistrations =
    event.registrationCount > 0 || Boolean(await Registration.exists({ event: event._id }));

  if (hasRegistrations && confirmName !== event.name) {
    throw new ApiError(
      409,
      'This event has existing registrations. Confirm deletion by entering the exact event name, or cancel the event instead.',
      [{ field: 'confirmName', message: `Type "${event.name}" to confirm deletion` }]
    );
  }

  const publicIds = [
    event.bannerPublicId,
    event.logoPublicId,
    ...(event.images || []).map((img) => img.publicId),
  ].filter(Boolean);

  const useTransaction = await supportsTransactions();

  if (useTransaction) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await Registration.deleteMany({ event: event._id }, { session });
        await TicketCategory.deleteMany({ event: event._id }, { session });
        await Event.deleteOne({ _id: event._id }, { session });
      });
    } finally {
      await session.endSession();
    }
  } else {
    // Ordered cleanup when running on standalone MongoDB without replica set
    await Registration.deleteMany({ event: event._id });
    await TicketCategory.deleteMany({ event: event._id });
    await Event.deleteOne({ _id: event._id });
  }

  for (const id of publicIds) {
    await deleteAsset(id);
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: 'Event deleted successfully',
  });
});
