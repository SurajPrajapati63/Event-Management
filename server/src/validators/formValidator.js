import crypto from 'node:crypto';
import { z } from 'zod';
import { FORM_FIELD_TYPES, sanitizePlainText } from '../utils/constants.js';

const fieldValidationSchema = z
  .object({
    minLength: z.coerce.number().int().min(0).max(5000).optional(),
    maxLength: z.coerce.number().int().min(1).max(5000).optional(),
    min: z.coerce.number().optional(),
    max: z.coerce.number().optional(),
    pattern: z
      .string()
      .trim()
      .max(120, 'Regex pattern is too long')
      .refine((pat) => {
        if (!pat) return true;
        try {
          new RegExp(pat);
          return true;
        } catch {
          return false;
        }
      }, 'Invalid regular expression pattern')
      .optional(),
  })
  .strict()
  .optional()
  .default({});

const formFieldItemSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .optional()
      .transform((val) => val || crypto.randomUUID()),
    key: z
      .string()
      .trim()
      .max(80)
      .optional()
      .default(''),
    label: z
      .string()
      .trim()
      .min(1, 'Field label is required')
      .max(120, 'Field label must not exceed 120 characters')
      .transform(sanitizePlainText),
    type: z.enum(FORM_FIELD_TYPES),
    required: z.boolean().default(false),
    placeholder: z
      .string()
      .trim()
      .max(200)
      .transform(sanitizePlainText)
      .optional()
      .default(''),
    helpText: z
      .string()
      .trim()
      .max(300)
      .transform(sanitizePlainText)
      .optional()
      .default(''),
    options: z
      .array(z.string().trim().min(1, 'Option cannot be empty').max(120).transform(sanitizePlainText))
      .max(50)
      .optional()
      .default([]),
    validation: fieldValidationSchema,
    order: z.coerce.number().int().min(0).max(100),
    isCore: z.boolean().optional().default(false),
  })
  .strict();

function makeFieldKey(label) {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'field'
  );
}

export const updateFormSchema = z
  .object({
    formFields: z
      .array(formFieldItemSchema)
      .min(2, 'Form must include at least core Name and Email fields')
      .max(30, 'Form cannot exceed 30 fields'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seenLabels = new Set();
    let hasCoreName = false;
    let hasCoreEmail = false;

    data.formFields.forEach((field, index) => {
      const normalizedLabel = field.label.toLowerCase();
      if (seenLabels.has(normalizedLabel)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['formFields', index, 'label'],
          message: `Duplicate field label: "${field.label}"`,
        });
      }
      seenLabels.add(normalizedLabel);

      if (!field.key) {
        field.key = makeFieldKey(field.label);
      }

      if (field.isCore && field.type === 'email') {
        hasCoreEmail = true;
        if (!field.required) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['formFields', index, 'required'],
            message: 'Core email field must remain required',
          });
        }
      }

      if (field.isCore && (field.key === 'full_name' || field.type === 'text')) {
        hasCoreName = true;
        if (!field.required) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['formFields', index, 'required'],
            message: 'Core name field must remain required',
          });
        }
      }

      if (['select', 'radio', 'checkbox'].includes(field.type)) {
        if (!field.options || field.options.length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['formFields', index, 'options'],
            message: `${field.type} fields require at least 2 options`,
          });
        } else {
          const optSet = new Set();
          for (const opt of field.options) {
            const lowerOpt = opt.toLowerCase();
            if (optSet.has(lowerOpt)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['formFields', index, 'options'],
                message: `Duplicate option "${opt}" in "${field.label}"`,
              });
              break;
            }
            optSet.add(lowerOpt);
          }
        }
      }

      if (
        field.validation?.minLength !== undefined &&
        field.validation?.maxLength !== undefined &&
        field.validation.minLength > field.validation.maxLength
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['formFields', index, 'validation', 'maxLength'],
          message: 'maxLength must be greater than or equal to minLength',
        });
      }

      if (
        field.validation?.min !== undefined &&
        field.validation?.max !== undefined &&
        field.validation.min > field.validation.max
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['formFields', index, 'validation', 'max'],
          message: 'max must be greater than or equal to min',
        });
      }
    });

    if (!hasCoreName || !hasCoreEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['formFields'],
        message: 'Core Name and Email fields cannot be removed',
      });
    }
  });
