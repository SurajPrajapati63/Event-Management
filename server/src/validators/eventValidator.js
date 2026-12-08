import { z } from 'zod';
import { SLUG_REGEX } from '../services/slugService.js';
import {
  EVENT_MODES,
  LANDING_TEMPLATES,
  PHONE_REGEX,
  RESERVED_SLUGS,
  SECTION_TYPES,
  sanitizePlainText,
  sanitizeRichText,
} from '../utils/constants.js';
import { combineDateAndTime } from '../utils/eventState.js';

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const ALLOWED_FONTS = [
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'DM Sans',
  'Playfair Display',
  'Space Grotesk',
];

export function isHttpUrl(val) {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(isHttpUrl, { message: 'URL must start with http:// or https://' })
  .optional()
  .default('');

const optionalPhone = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s-]/g, ''))
  .refine((val) => val === '' || PHONE_REGEX.test(val), {
    message: 'Enter a valid phone number',
  })
  .optional()
  .default('');

const optionalEmail = z
  .union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email address')])
  .optional()
  .default('');

const venueSchema = z
  .object({
    name: z.string().trim().max(160).transform(sanitizePlainText).optional().default(''),
    address: z.string().trim().max(300).transform(sanitizePlainText).optional().default(''),
    mapLink: optionalHttpUrl,
  })
  .strict();

const personContactSchema = z
  .object({
    name: z.string().trim().max(120).transform(sanitizePlainText).optional().default(''),
    email: optionalEmail,
    phone: optionalPhone,
  })
  .strict();

const contactSchema = z
  .object({
    email: optionalEmail,
    phone: optionalPhone,
  })
  .strict();

const baseEventFields = {
  name: z
    .string()
    .trim()
    .min(3, 'Event name must be at least 3 characters')
    .max(160, 'Event name must not exceed 160 characters')
    .transform(sanitizePlainText),
  description: z
    .string()
    .trim()
    .max(5000, 'Description must not exceed 5000 characters')
    .transform(sanitizeRichText)
    .optional()
    .default(''),
  category: z
    .string()
    .trim()
    .max(60)
    .transform(sanitizePlainText)
    .optional()
    .default('General'),
  date: z.coerce.date({ invalid_type_error: 'Valid event date is required' }),
  startTime: z.string().regex(TIME_REGEX, 'Start time must be in HH:mm format').default('09:00'),
  endTime: z.string().regex(TIME_REGEX, 'End time must be in HH:mm format').default('17:00'),
  mode: z.enum(Object.values(EVENT_MODES)).default(EVENT_MODES.OFFLINE),
  venue: venueSchema.optional(),
  onlineLink: optionalHttpUrl,
  organizer: personContactSchema.optional(),
  contact: contactSchema.optional(),
  videoUrl: optionalHttpUrl,
  registrationStart: z.coerce.date().nullable().optional(),
  registrationEnd: z.coerce.date().nullable().optional(),
  maxRegistrations: z.coerce.number().int().min(1).max(1000000).default(100),
};

function validateEventDatesAndLinks(data, ctx, { requireFutureDate = false } = {}) {
  if (data.startTime && data.endTime && data.endTime <= data.startTime) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['endTime'],
      message: 'End time must be after start time',
    });
  }

  if (requireFutureDate && data.date) {
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    if (data.date < todayUtc) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['date'],
        message: 'Event date cannot be in the past',
      });
    }
  }

  if (data.registrationStart && data.registrationEnd) {
    if (data.registrationStart >= data.registrationEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationEnd'],
        message: 'Registration end must be after registration start',
      });
    }
  }

  if (data.registrationEnd && data.date) {
    const eventEnd = combineDateAndTime(data.date, data.endTime || '23:59');
    if (eventEnd && data.registrationEnd > eventEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registrationEnd'],
        message: 'Registration end must be on or before the event end date/time',
      });
    }
  }
}

export const createEventSchema = z
  .object(baseEventFields)
  .strict()
  .superRefine((data, ctx) => validateEventDatesAndLinks(data, ctx, { requireFutureDate: true }));

export const updateEventSchema = z
  .object({
    name: baseEventFields.name.optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Slug must be at least 3 characters')
      .max(60, 'Slug must not exceed 60 characters')
      .regex(SLUG_REGEX, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .refine((val) => !RESERVED_SLUGS.has(val), { message: 'This slug is reserved' })
      .optional(),
    description: baseEventFields.description.optional(),
    category: baseEventFields.category.optional(),
    date: baseEventFields.date.optional(),
    startTime: baseEventFields.startTime.optional(),
    endTime: baseEventFields.endTime.optional(),
    mode: baseEventFields.mode.optional(),
    venue: venueSchema.optional(),
    onlineLink: optionalHttpUrl.optional(),
    organizer: personContactSchema.optional(),
    contact: contactSchema.optional(),
    videoUrl: optionalHttpUrl.optional(),
    registrationStart: z.coerce.date().nullable().optional(),
    registrationEnd: z.coerce.date().nullable().optional(),
    maxRegistrations: z.coerce.number().int().min(1).max(1000000).optional(),
  })
  .strict();

export const statusActionSchema = z
  .object({
    action: z.enum(['publish', 'unpublish', 'close', 'reopen', 'cancel']),
  })
  .strict();

export const deleteEventSchema = z
  .object({
    confirmName: z.string().trim().optional(),
  })
  .strict();

// Landing page builder validation with per-section shape and payload limits
const aboutContentSchema = z
  .object({
    body: z.string().max(5000).transform(sanitizeRichText).optional().default(''),
  })
  .strict();

const scheduleContentSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            time: z.string().trim().max(50).transform(sanitizePlainText),
            title: z.string().trim().max(150).transform(sanitizePlainText),
            description: z.string().trim().max(500).transform(sanitizePlainText).optional().default(''),
            speaker: z.string().trim().max(120).transform(sanitizePlainText).optional().default(''),
          })
          .strict()
      )
      .max(40)
      .default([]),
  })
  .strict();

const speakersContentSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            name: z.string().trim().max(120).transform(sanitizePlainText),
            role: z.string().trim().max(120).transform(sanitizePlainText).optional().default(''),
            photo: z.string().trim().max(500).optional().default(''),
            bio: z.string().trim().max(600).transform(sanitizePlainText).optional().default(''),
          })
          .strict()
      )
      .max(30)
      .default([]),
  })
  .strict();

const sponsorsContentSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            name: z.string().trim().max(120).transform(sanitizePlainText),
            logo: z.string().trim().max(500).optional().default(''),
            link: optionalHttpUrl,
            tier: z.string().trim().max(60).transform(sanitizePlainText).optional().default('Partner'),
          })
          .strict()
      )
      .max(30)
      .default([]),
  })
  .strict();

const venueContentSchema = z
  .object({
    showMap: z.boolean().optional().default(true),
    instructions: z.string().trim().max(600).transform(sanitizePlainText).optional().default(''),
  })
  .strict();

const faqsContentSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            question: z.string().trim().max(240).transform(sanitizePlainText),
            answer: z.string().trim().max(1500).transform(sanitizePlainText),
          })
          .strict()
      )
      .max(30)
      .default([]),
  })
  .strict();

const contactContentSchema = z
  .object({
    note: z.string().trim().max(500).transform(sanitizePlainText).optional().default(''),
    email: optionalEmail,
    phone: optionalPhone,
  })
  .strict();

const customContentSchema = z
  .object({
    body: z.string().max(5000).transform(sanitizeRichText).optional().default(''),
    ctaLabel: z.string().trim().max(60).transform(sanitizePlainText).optional().default(''),
    ctaUrl: optionalHttpUrl,
  })
  .strict();

const SECTION_CONTENT_SCHEMAS = {
  about: aboutContentSchema,
  schedule: scheduleContentSchema,
  speakers: speakersContentSchema,
  sponsors: sponsorsContentSchema,
  venue: venueContentSchema,
  faqs: faqsContentSchema,
  contact: contactContentSchema,
  custom: customContentSchema,
};

const landingSectionSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    type: z.enum(SECTION_TYPES),
    title: z.string().trim().max(120).transform(sanitizePlainText).optional().default(''),
    enabled: z.boolean().default(true),
    order: z.number().int().min(0).max(50),
    content: z.record(z.any()).default({}),
  })
  .strict()
  .superRefine((section, ctx) => {
    const schema = SECTION_CONTENT_SCHEMAS[section.type];
    if (!schema) return;
    const parsed = schema.safeParse(section.content || {});
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['content', ...issue.path],
          message: issue.message,
        });
      }
    } else {
      section.content = parsed.data;
    }
  });

export const updateLandingPageSchema = z
  .object({
    template: z.enum(LANDING_TEMPLATES).default('modern-hero'),
    theme: z
      .object({
        primaryColor: z.string().regex(HEX_COLOR_REGEX, 'Primary color must be a hex color'),
        secondaryColor: z.string().regex(HEX_COLOR_REGEX, 'Secondary color must be a hex color'),
        fontFamily: z.enum(ALLOWED_FONTS).default('Inter'),
        backgroundColor: z.string().regex(HEX_COLOR_REGEX, 'Background color must be a hex color'),
        buttonStyle: z.enum(['rounded', 'pill', 'square']).default('rounded'),
      })
      .strict(),
    hero: z
      .object({
        heading: z.string().trim().max(180).transform(sanitizePlainText).optional().default(''),
        subheading: z.string().trim().max(350).transform(sanitizePlainText).optional().default(''),
        ctaText: z
          .string()
          .trim()
          .min(1)
          .max(40)
          .transform(sanitizePlainText)
          .default('Register Now'),
      })
      .strict(),
    highlights: z
      .array(z.string().trim().min(1).max(160).transform(sanitizePlainText))
      .max(10)
      .default([]),
    sections: z.array(landingSectionSchema).max(15).default([]),
  })
  .strict();

export { validateEventDatesAndLinks };
