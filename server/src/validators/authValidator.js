import { z } from 'zod';
import { PHONE_REGEX, sanitizePlainText } from '../utils/constants.js';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

const phoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s-]/g, ''))
  .refine((val) => val === '' || PHONE_REGEX.test(val), {
    message: 'Enter a valid phone number (e.g. +919876543210 or 9876543210)',
  });

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name must not exceed 120 characters')
      .transform(sanitizePlainText),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    phone: phoneSchema.optional().default(''),
    password: passwordSchema,
    description: z
      .string()
      .trim()
      .max(1000, 'Description must not exceed 1000 characters')
      .transform(sanitizePlainText)
      .optional()
      .default(''),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name must not exceed 120 characters')
      .transform(sanitizePlainText)
      .optional(),
    phone: phoneSchema.optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Description must not exceed 1000 characters')
      .transform(sanitizePlainText)
      .optional(),
    removeLogo: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((val) => val === true || val === 'true')
      .optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
  })
  .strict();
