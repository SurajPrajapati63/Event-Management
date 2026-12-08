import { z } from 'zod';

export const PHONE_REGEX = /^(\+?[1-9]\d{6,14}|[6-9]\d{9})$/;

export const ALLOWED_FONTS = [
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'DM Sans',
  'Playfair Display',
  'Space Grotesk',
];

export const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one number');

const phoneOptionalRule = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .refine((v) => v === '' || PHONE_REGEX.test(v), {
    message: 'Enter a valid phone number (e.g. +919876543210 or 9876543210)',
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: phoneOptionalRule.optional().default(''),
  password: passwordRule,
  description: z.string().trim().max(1000).optional().default(''),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(120),
  phone: phoneOptionalRule.optional().default(''),
  description: z.string().trim().max(1000).optional().default(''),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordRule,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export function isHttpUrl(val) {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const eventDetailsSchema = z
  .object({
    name: z.string().trim().min(3, 'Event name must be at least 3 characters').max(160),
    description: z.string().trim().max(5000).optional().default(''),
    category: z.string().trim().max(60).optional().default('General'),
    date: z.string().min(1, 'Event date is required'),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid start time'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid end time'),
    mode: z.enum(['online', 'offline', 'hybrid']),
    venue: z.object({
      name: z.string().trim().max(160).optional().default(''),
      address: z.string().trim().max(300).optional().default(''),
      mapLink: z
        .string()
        .trim()
        .refine(isHttpUrl, 'Must be an http:// or https:// link')
        .optional()
        .default(''),
    }),
    onlineLink: z
      .string()
      .trim()
      .refine(isHttpUrl, 'Must be an http:// or https:// link')
      .optional()
      .default(''),
    videoUrl: z
      .string()
      .trim()
      .refine(isHttpUrl, 'Must be an http:// or https:// link')
      .optional()
      .default(''),
    contact: z.object({
      email: z.union([z.literal(''), z.string().trim().email('Invalid email')]).optional().default(''),
      phone: phoneOptionalRule.optional().default(''),
    }),
    registrationStart: z.string().optional().default(''),
    registrationEnd: z.string().optional().default(''),
    maxRegistrations: z.coerce.number().int().min(1, 'Must be at least 1').max(1000000),
  })
  .superRefine((data, ctx) => {
    if (data.startTime && data.endTime && data.endTime <= data.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be after start time',
      });
    }
    if (data.registrationStart && data.registrationEnd) {
      const rs = new Date(data.registrationStart);
      const re = new Date(data.registrationEnd);
      if (rs >= re) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['registrationEnd'],
          message: 'Registration end must be after start',
        });
      }
    }
  });

export const ticketSchema = z.object({
  name: z.string().trim().min(2, 'Ticket name must be at least 2 characters').max(100),
  description: z.string().trim().max(400).optional().default(''),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(1000000),
  isActive: z.boolean().default(true),
});

/**
 * Mirrors server dynamicFormValidator.js so client validation matches server rules 1:1.
 */
export function buildClientDynamicAnswersSchema(formFields = []) {
  const shape = {};

  for (const field of formFields) {
    const label = field.label || 'Field';
    const rules = field.validation || {};

    switch (field.type) {
      case 'text':
      case 'textarea': {
        let s = z.string().trim();
        if (field.required) s = s.min(1, `${label} is required`);
        if (rules.minLength !== undefined && rules.minLength !== '') {
          const minL = Number(rules.minLength);
          s = s.refine(
            (v) => (!field.required && v === '') || v.length >= minL,
            `${label} must be at least ${minL} characters`
          );
        }
        if (rules.maxLength !== undefined && rules.maxLength !== '') {
          const maxL = Number(rules.maxLength);
          s = s.refine((v) => v.length <= maxL, `${label} must not exceed ${maxL} characters`);
        }
        if (rules.pattern) {
          try {
            const re = new RegExp(rules.pattern);
            s = s.refine(
              (v) => (!field.required && v === '') || re.test(v),
              `${label} format is invalid`
            );
          } catch {
            // Skip invalid regex safely on client
          }
        }
        shape[field.id] = field.required ? s : s.optional().default('');
        break;
      }
      case 'email': {
        const base = z.string().trim().toLowerCase();
        shape[field.id] = field.required
          ? base.email(`Enter a valid email for ${label}`)
          : base
              .refine((v) => v === '' || z.string().email().safeParse(v).success, {
                message: `Enter a valid email for ${label}`,
              })
              .optional()
              .default('');
        break;
      }
      case 'phone': {
        const base = z
          .string()
          .trim()
          .transform((v) => v.replace(/[\s-]/g, ''));
        shape[field.id] = field.required
          ? base.refine((v) => PHONE_REGEX.test(v), `Enter a valid phone number for ${label}`)
          : base
              .refine((v) => v === '' || PHONE_REGEX.test(v), `Enter a valid phone number for ${label}`)
              .optional()
              .default('');
        break;
      }
      case 'number': {
        let base = z.preprocess((raw) => {
          if (raw === '' || raw === null || raw === undefined) return undefined;
          const n = Number(raw);
          return Number.isNaN(n) ? raw : n;
        }, z.number({ invalid_type_error: `${label} must be a number`, required_error: `${label} is required` }).finite());
        if (rules.min !== undefined && rules.min !== '') {
          const minN = Number(rules.min);
          base = base.refine((v) => v >= minN, `${label} must be at least ${minN}`);
        }
        if (rules.max !== undefined && rules.max !== '') {
          const maxN = Number(rules.max);
          base = base.refine((v) => v <= maxN, `${label} must not exceed ${maxN}`);
        }
        shape[field.id] = field.required ? base : base.optional();
        break;
      }
      case 'date': {
        const base = z.string().trim();
        shape[field.id] = field.required
          ? base.refine((v) => v !== '' && !Number.isNaN(Date.parse(v)), `Enter a valid date for ${label}`)
          : base
              .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), `Enter a valid date for ${label}`)
              .optional()
              .default('');
        break;
      }
      case 'select':
      case 'radio': {
        const options = field.options || [];
        const base = z.string().trim();
        shape[field.id] = field.required
          ? base.refine((v) => options.includes(v), `Please select an option for ${label}`)
          : base
              .refine((v) => v === '' || options.includes(v), `Invalid selection for ${label}`)
              .optional()
              .default('');
        break;
      }
      case 'checkbox': {
        const options = field.options || [];
        shape[field.id] = z
          .array(z.string())
          .default([])
          .refine((arr) => arr.every((o) => options.includes(o)), `Invalid selection for ${label}`)
          .refine((arr) => !field.required || arr.length >= 1, `Select at least one option for ${label}`);
        break;
      }
      case 'file': {
        shape[field.id] = z.any().refine(
          (val) => !field.required || Boolean(val),
          `${label} file is required`
        );
        break;
      }
      default:
        shape[field.id] = z.any();
    }
  }

  return z.object(shape);
}
