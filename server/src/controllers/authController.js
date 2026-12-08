import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Organization } from '../models/Organization.js';
import { deleteAsset, uploadImage } from '../services/uploadService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  AUTH_COOKIE_NAME,
  ROLES,
  UPLOAD_LIMITS,
  getAuthCookieOptions,
  sendSuccess,
} from '../utils/constants.js';

const BCRYPT_COST = 12;
// Pre-computed dummy hash for constant-time failure when email does not exist
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO9aK2eG1s2S6H6qS6L4q9K0Q1N7M5G8u';

function signAccessToken(org) {
  return jwt.sign({ sub: org._id.toString(), role: org.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function formatOrganization(org) {
  return {
    id: org._id,
    name: org.name,
    email: org.email,
    phone: org.phone,
    logoUrl: org.logoUrl,
    description: org.description,
    role: org.role,
    isActive: org.isActive,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, description } = req.body;

  const existing = await Organization.findOne({ email }).lean();
  if (existing) {
    throw new ApiError(409, 'An organization with this email already exists', [
      { field: 'email', message: 'Email is already registered' },
    ]);
  }

  let uploadedLogo = null;
  if (req.file) {
    uploadedLogo = await uploadImage(req.file, {
      folder: 'logos',
      maxBytes: UPLOAD_LIMITS.LOGO_MAX_BYTES,
      fieldName: 'logo',
    });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  let organization;
  try {
    organization = await Organization.create({
      name,
      email,
      phone,
      passwordHash,
      description,
      logoUrl: uploadedLogo?.url || '',
      logoPublicId: uploadedLogo?.publicId || '',
      role: ROLES.ORG,
      isActive: true,
    });
  } catch (err) {
    // Roll back uploaded asset if DB write fails (e.g. concurrent duplicate-email race)
    if (uploadedLogo?.publicId) {
      await deleteAsset(uploadedLogo.publicId);
    }
    throw err;
  }

  const token = signAccessToken(organization);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

  return sendSuccess(res, {
    statusCode: 201,
    data: { organization: formatOrganization(organization) },
    message: 'Organization registered successfully',
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const organization = await Organization.findOne({ email }).select('+passwordHash');

  if (!organization) {
    // Perform dummy compare to avoid timing-based account enumeration
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new ApiError(401, 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(password, organization.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!organization.isActive) {
    throw new ApiError(403, 'Your organization account has been deactivated');
  }

  const token = signAccessToken(organization);
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

  return sendSuccess(res, {
    statusCode: 200,
    data: { organization: formatOrganization(organization) },
    message: 'Logged in successfully',
  });
});

export const logout = asyncHandler(async (_req, res) => {
  const clearOptions = { ...getAuthCookieOptions() };
  delete clearOptions.maxAge;
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    data: { organization: formatOrganization(req.user.organization) },
    message: 'Profile fetched successfully',
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const org = req.user.organization;
  const { name, phone, description, removeLogo } = req.body;

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (phone !== undefined) updates.phone = phone;
  if (description !== undefined) updates.description = description;

  let newLogo = null;
  const oldLogoPublicId = org.logoPublicId;

  if (req.file) {
    newLogo = await uploadImage(req.file, {
      folder: 'logos',
      maxBytes: UPLOAD_LIMITS.LOGO_MAX_BYTES,
      fieldName: 'logo',
    });
    updates.logoUrl = newLogo.url;
    updates.logoPublicId = newLogo.publicId;
  } else if (removeLogo) {
    updates.logoUrl = '';
    updates.logoPublicId = '';
  }

  let updatedOrg;
  try {
    updatedOrg = await Organization.findByIdAndUpdate(org._id, updates, {
      new: true,
      runValidators: true,
    });
  } catch (err) {
    if (newLogo?.publicId) {
      await deleteAsset(newLogo.publicId);
    }
    throw err;
  }

  // Delete old logo only after the database update succeeds
  if ((newLogo || removeLogo) && oldLogoPublicId) {
    await deleteAsset(oldLogoPublicId);
  }

  return sendSuccess(res, {
    statusCode: 200,
    data: { organization: formatOrganization(updatedOrg) },
    message: 'Profile updated successfully',
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const org = await Organization.findById(req.user.id).select('+passwordHash');

  const isCurrentValid = await bcrypt.compare(currentPassword, org.passwordHash);
  if (!isCurrentValid) {
    throw new ApiError(400, 'Current password is incorrect', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }

  org.passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
  await org.save();

  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: 'Password updated successfully',
  });
});
