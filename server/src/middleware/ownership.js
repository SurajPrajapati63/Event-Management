import mongoose from 'mongoose';
import { Event } from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Loads the event by :id and ensures it belongs to the authenticated organization.
 * Responds with 404 (never 403) when unowned so existence is not leaked across tenants.
 */
export const requireEventOwnership = asyncHandler(async (req, _res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(404, 'Event not found');
  }

  const event = await Event.findById(id);
  if (!event || event.organization.toString() !== req.user.id) {
    throw new ApiError(404, 'Event not found');
  }

  req.event = event;
  next();
});
