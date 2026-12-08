import { z } from 'zod';
import { PHONE_REGEX, sanitizePlainText } from '../utils/constants.js';

function buildFieldSchema(field) {
  const label = field.label || 'Field';
  const rules = field.validation || {};

  switch (field.type) {
    case 'text':
    case 'textarea': {
      let schema = z
        .string({ invalid_type_error: `${label} must be text` })
        .transform(sanitizePlainText);
      if (field.required) {
        schema = schema.refine((val) => val.length > 0, `${label} is required`);
      }
      if (rules.minLength !== undefined) {
        schema = schema.refine(
          (val) => (!field.required && val === '') || val.length >= rules.minLength,
          `${label} must be at least ${rules.minLength} characters`
        );
      }
      if (rules.maxLength !== undefined) {
        schema = schema.refine(
          (val) => val.length <= rules.maxLength,
          `${label} must not exceed ${rules.maxLength} characters`
        );
      }
      if (rules.pattern) {
        const regex = new RegExp(rules.pattern);
        schema = schema.refine(
          (val) => (!field.required && val === '') || regex.test(val),
          `${label} format is invalid`
        );
      }
      return field.required ? schema : schema.optional().default('');
    }

    case 'email': {
      const base = z
        .string({ invalid_type_error: `${label} must be an email` })
        .trim()
        .toLowerCase();
      if (field.required) {
        return base.email(`Enter a valid email for ${label}`);
      }
      return base
        .refine((val) => val === '' || z.string().email().safeParse(val).success, {
          message: `Enter a valid email for ${label}`,
        })
        .optional()
        .default('');
    }

    case 'phone': {
      const base = z
        .string({ invalid_type_error: `${label} must be a phone number` })
        .trim()
        .transform((val) => val.replace(/[\s-]/g, ''));

      if (field.required) {
        return base.refine((val) => PHONE_REGEX.test(val), `Enter a valid phone number for ${label}`);
      }
      return base
        .refine((val) => val === '' || PHONE_REGEX.test(val), `Enter a valid phone number for ${label}`)
        .optional()
        .default('');
    }

    case 'number': {
      const base = z.preprocess((raw) => {
        if (raw === '' || raw === null || raw === undefined) return undefined;
        const num = Number(raw);
        return Number.isNaN(num) ? raw : num;
      }, z.number({ invalid_type_error: `${label} must be a valid number`, required_error: `${label} is required` }).finite());

      let constrained = base;
      if (rules.min !== undefined) {
        constrained = constrained.refine(
          (val) => val >= rules.min,
          `${label} must be at least ${rules.min}`
        );
      }
      if (rules.max !== undefined) {
        constrained = constrained.refine(
          (val) => val <= rules.max,
          `${label} must not exceed ${rules.max}`
        );
      }
      return field.required ? constrained : constrained.optional();
    }

    case 'date': {
      const base = z.string({ invalid_type_error: `${label} must be a date` }).trim();
      const validateDate = (val) => (!field.required && val === '') || !Number.isNaN(Date.parse(val));
      const schema = base.refine(validateDate, `Enter a valid date for ${label}`);
      return field.required ? schema : schema.optional().default('');
    }

    case 'select':
    case 'radio': {
      const options = field.options || [];
      const base = z.string({ invalid_type_error: `Select an option for ${label}` }).trim();
      const schema = base.refine(
        (val) => (!field.required && val === '') || options.includes(val),
        `Invalid selection for ${label}`
      );
      return field.required ? schema : schema.optional().default('');
    }

    case 'checkbox': {
      const options = field.options || [];
      const schema = z.preprocess(
        (raw) => {
          if (raw === undefined || raw === null || raw === '') return [];
          if (Array.isArray(raw)) return raw.map(String);
          return [String(raw)];
        },
        z
          .array(z.string())
          .refine(
            (arr) => arr.every((item) => options.includes(item)),
            `One or more selected options for ${label} are invalid`
          )
          .refine(
            (arr) => !field.required || arr.length >= 1,
            `Select at least one option for ${label}`
          )
      );
      return schema;
    }

    case 'file': {
      const schema = z.string().trim().max(500);
      if (field.required) {
        return schema.min(1, `${label} file is required`);
      }
      return schema.optional().default('');
    }

    default:
      return z.any();
  }
}

/**
 * Dynamically builds a strict Zod object schema from an event's formFields at request time.
 * Unknown field IDs are rejected to prevent arbitrary payload injection.
 */
export function buildDynamicAnswersSchema(formFields = []) {
  const shape = {};
  for (const field of formFields) {
    shape[field.id] = buildFieldSchema(field);
  }
  return z.object(shape).strict();
}
