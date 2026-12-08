import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import helmet from 'helmet';
import hpp from 'hpp';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { apiLimiter } from './middleware/rateLimit.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import { sendSuccess } from './utils/constants.js';

export function createApp() {
  const app = express();

  // Required for accurate client IP detection behind reverse proxies (Render/Railway/Nginx)
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Allow the frontend origin to render uploaded images served from /uploads
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());
  app.use(hpp());

  if (env.STORAGE_DRIVER === 'local') {
    const uploadRoot = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);
    app.use(
      '/uploads',
      express.static(uploadRoot, {
        fallthrough: false,
        setHeaders(res) {
          res.setHeader('X-Content-Type-Options', 'nosniff');
        },
      })
    );
  }

  app.get('/health', (_req, res) => {
    const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    return sendSuccess(res, {
      statusCode: 200,
      data: {
        status: 'ok',
        db: dbStates[mongoose.connection.readyState] || 'unknown',
        uptimeSeconds: Math.round(process.uptime()),
      },
      message: 'Service is healthy',
    });
  });

  app.use('/api/v1', apiLimiter);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/events', eventRoutes);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
