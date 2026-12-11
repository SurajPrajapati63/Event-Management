import sanitizeHtml from 'sanitize-html';
import { env } from '../config/env.js';

export const ROLES = Object.freeze({
  ORG: 'org',
  ADMIN: 'admin',
});

export const EVENT_STATUSES = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  UNPUBLISHED: 'unpublished',
  CANCELLED: 'cancelled',
});

export const EVENT_MODES = Object.freeze({
  ONLINE: 'online',
  OFFLINE: 'offline',
  HYBRID: 'hybrid',
});

export const REGISTRATION_STATUSES = Object.freeze({
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
});

export const FORM_FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'phone',
  'number',
  'select',
  'radio',
  'checkbox',
  'date',
  'file',
];

export const SECTION_TYPES = [
  'about',
  'schedule',
  'speakers',
  'sponsors',
  'venue',
  'faqs',
  'contact',
  'custom',
];

export const LANDING_TEMPLATES = ['modern-hero', 'minimal-classic', 'bold-gradient'];

export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'auth',
  'dashboard',
  'event',
  'events',
  'health',
  'login',
  'logout',
  'public',
  'register',
  'registration',
  'signup',
  'uploads',
  'verify',
]);

export const UPLOAD_LIMITS = Object.freeze({
  LOGO_MAX_BYTES: 2 * 1024 * 1024, // 2 MB
  BANNER_MAX_BYTES: 5 * 1024 * 1024, // 5 MB
  FORM_FILE_MAX_BYTES: 5 * 1024 * 1024, // 5 MB
  ALLOWED_IMAGE_MIMES: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
});

// E.164 international (+919876543210, 7-15 digits) or 10-digit Indian mobile (starts 6-9)
export const PHONE_REGEX = /^(\+?[1-9]\d{6,14}|[6-9]\d{9})$/;

export const AUTH_COOKIE_NAME = 'accessToken';

export function getAuthCookieOptions() {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  };
}

export function sendSuccess(res, { statusCode = 200, data = null, message = 'Success' } = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
    errors: [],
  });
}

/**
 * Strips all HTML tags from plain-text inputs so stored strings cannot carry XSS payloads.
 */
export function sanitizePlainText(value) {
  if (typeof value !== 'string') return value;
  return sanitizeHtml(value, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
}

/**
 * Allows only safe formatting tags for rich-text descriptions/sections.
 */
export function sanitizeRichText(value) {
  if (typeof value !== 'string') return value;
  return sanitizeHtml(value, {
    allowedTags: ['b', 'i', 'em', 'strong', 'p', 'br', 'ul', 'ol', 'li', 'a'],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
  }).trim();
}
