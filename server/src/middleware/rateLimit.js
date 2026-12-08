import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        data: null,
        message,
        errors: [],
      });
    },
  });

export const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  message: 'Too many requests, please try again shortly.',
});

export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
});

export const publicRegistrationLimiter = createLimiter({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 15,
  message: 'Too many registration attempts from this IP. Please try again shortly.',
});
