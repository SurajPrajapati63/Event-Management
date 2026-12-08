import { Router } from 'express';
import {
  downloadPublicTicketPdf,
  getPublicEventBySlug,
  getPublicRegistration,
  registerPublicEvent,
} from '../controllers/publicController.js';
import { publicRegistrationLimiter } from '../middleware/rateLimit.js';
import { uploadFormFilesMiddleware } from '../middleware/upload.js';

const router = Router();

router.get('/events/:slug', getPublicEventBySlug);
router.post(
  '/events/:slug/register',
  publicRegistrationLimiter,
  uploadFormFilesMiddleware,
  registerPublicEvent
);
router.get('/registrations/:registrationId', getPublicRegistration);
router.get('/registrations/:registrationId/ticket', downloadPublicTicketPdf);

export default router;
