import { z } from 'zod';
import { sanitizePlainText } from '../utils/constants.js';

export const createTicketSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Ticket name must be at least 2 characters')
      .max(100, 'Ticket name must not exceed 100 characters')
      .transform(sanitizePlainText),
    description: z
      .string()
      .trim()
      .max(400, 'Description must not exceed 400 characters')
      .transform(sanitizePlainText)
      .optional()
      .default(''),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(1000000),
    isActive: z.boolean().optional().default(true),
    order: z.coerce.number().int().min(0).optional(),
  })
  .strict();

export const updateTicketSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Ticket name must be at least 2 characters')
      .max(100, 'Ticket name must not exceed 100 characters')
      .transform(sanitizePlainText)
      .optional(),
    description: z
      .string()
      .trim()
      .max(400, 'Description must not exceed 400 characters')
      .transform(sanitizePlainText)
      .optional(),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(1000000).optional(),
    isActive: z.boolean().optional(),
    order: z.coerce.number().int().min(0).optional(),
  })
  .strict();

export const reorderTicketsSchema = z
  .object({
    orderedIds: z.array(z.string().trim().min(1)).min(1).max(50),
  })
  .strict();
