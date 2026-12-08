import mongoose from 'mongoose';
import { z } from 'zod';
import { Event } from '../models/Event.js';
import { Organization } from '../models/Organization.js';
import { Registration } from '../models/Registration.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  EVENT_STATUSES,
  REGISTRATION_STATUSES,
  ROLES,
  sanitizePlainText,
  sendSuccess,
} from '../utils/constants.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const toggleOrgActiveSchema = z
  .object({
    isActive: z.boolean(),
    reason: z.string().trim().max(300).transform(sanitizePlainText).optional().default(''),
  })
  .strict();

export const takedownEventSchema = z
  .object({
    isTakenDown: z.boolean(),
    reason: z.string().trim().max(400).transform(sanitizePlainText).optional().default(''),
  })
  .strict();

export const getAdminStats = asyncHandler(async (_req, res) => {
  const [
    totalOrganizations,
    activeOrganizations,
    totalEvents,
    publishedEvents,
    takenDownEvents,
    totalRegistrations,
  ] = await Promise.all([
    Organization.countDocuments({ role: ROLES.ORG }),
    Organization.countDocuments({ role: ROLES.ORG, isActive: true }),
    Event.countDocuments({}),
    Event.countDocuments({ status: EVENT_STATUSES.PUBLISHED, isTakenDown: false }),
    Event.countDocuments({ isTakenDown: true }),
    Registration.countDocuments({ status: REGISTRATION_STATUSES.CONFIRMED }),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      totalOrganizations,
      activeOrganizations,
      totalEvents,
      publishedEvents,
      takenDownEvents,
      totalRegistrations,
    },
    message: 'Platform stats fetched',
  });
});

export const listAdminOrganizations = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const search = String(req.query.search || '').trim();

  const filter = { role: ROLES.ORG };
  if (req.query.isActive === 'true') filter.isActive = true;
  if (req.query.isActive === 'false') filter.isActive = false;
  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: safeRegex }, { email: safeRegex }];
  }

  const [organizations, total] = await Promise.all([
    Organization.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-passwordHash')
      .lean(),
    Organization.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      organizations,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
    message: 'Organizations fetched',
  });
});

export const setOrganizationActive = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(404, 'Organization not found');
  }
  if (id === req.user.id) {
    throw new ApiError(400, 'Administrators cannot deactivate their own account');
  }

  const org = await Organization.findByIdAndUpdate(
    id,
    { $set: { isActive: req.body.isActive } },
    { new: true }
  ).select('-passwordHash');

  if (!org) {
    throw new ApiError(404, 'Organization not found');
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: { organization: org },
    message: `Organization ${req.body.isActive ? 'activated' : 'deactivated'}`,
  });
});

export const listAdminEvents = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const search = String(req.query.search || '').trim();

  const filter = {};
  if (req.query.status && Object.values(EVENT_STATUSES).includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.isTakenDown === 'true') filter.isTakenDown = true;
  if (req.query.isTakenDown === 'false') filter.isTakenDown = false;
  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: safeRegex }, { slug: safeRegex }];
  }

  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('organization', 'name email isActive')
      .select('name slug status date mode registrationCount maxRegistrations isTakenDown takenDownReason organization createdAt')
      .lean(),
    Event.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      events,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
    message: 'Events fetched',
  });
});

export const setEventTakedown = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(404, 'Event not found');
  }

  const { isTakenDown, reason } = req.body;
  const event = await Event.findByIdAndUpdate(
    id,
    {
      $set: {
        isTakenDown,
        takenDownReason: isTakenDown ? reason || 'Policy violation' : '',
      },
    },
    { new: true }
  ).populate('organization', 'name email');

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: { event },
    message: isTakenDown ? 'Event taken down' : 'Event restored',
  });
});
