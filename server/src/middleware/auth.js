import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Organization } from '../models/Organization.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AUTH_COOKIE_NAME, ROLES } from '../utils/constants.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    throw new ApiError(401, 'Authentication required');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new ApiError(401, 'Session expired or invalid. Please log in again.');
  }

  const org = await Organization.findById(decoded.sub).select('-passwordHash');
  if (!org) {
    throw new ApiError(401, 'Account no longer exists');
  }

  // Reject existing sessions immediately if an admin deactivates the organization
  if (!org.isActive) {
    throw new ApiError(403, 'Your organization account has been deactivated');
  }

  req.user = {
    id: org._id.toString(),
    role: org.role,
    organization: org,
  };

  next();
});

export function requireAdmin(req, _res, next) {
  if (!req.user || req.user.role !== ROLES.ADMIN) {
    return next(new ApiError(403, 'Admin access required'));
  }
  return next();
}
