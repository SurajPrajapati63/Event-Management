import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  previewEvent,
  removeEventMedia,
  updateEvent,
  updateEventStatus,
  updateFormFields,
  updateLandingPage,
  uploadEventMedia,
} from '../controllers/eventController.js';
import {
  createTicket,
  deleteTicket,
  listTickets,
  reorderTickets,
  updateTicket,
} from '../controllers/ticketController.js';
import { authenticate } from '../middleware/auth.js';
import { requireEventOwnership } from '../middleware/ownership.js';
import { uploadEventMediaMiddleware } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  createEventSchema,
  deleteEventSchema,
  statusActionSchema,
  updateEventSchema,
  updateLandingPageSchema,
} from '../validators/eventValidator.js';
import { updateFormSchema } from '../validators/formValidator.js';
import {
  createTicketSchema,
  reorderTicketsSchema,
  updateTicketSchema,
} from '../validators/ticketValidator.js';

const router = Router();

router.use(authenticate);

router.route('/').get(listEvents).post(validate({ body: createEventSchema }), createEvent);

router
  .route('/:id')
  .get(requireEventOwnership, getEvent)
  .patch(requireEventOwnership, validate({ body: updateEventSchema }), updateEvent)
  .delete(requireEventOwnership, validate({ body: deleteEventSchema }), deleteEvent);

router.get('/:id/preview', requireEventOwnership, previewEvent);
router.post('/:id/media', requireEventOwnership, uploadEventMediaMiddleware, uploadEventMedia);
router.delete('/:id/media', requireEventOwnership, removeEventMedia);
router.patch(
  '/:id/status',
  requireEventOwnership,
  validate({ body: statusActionSchema }),
  updateEventStatus
);
router.put(
  '/:id/landing-page',
  requireEventOwnership,
  validate({ body: updateLandingPageSchema }),
  updateLandingPage
);
router.put(
  '/:id/form',
  requireEventOwnership,
  validate({ body: updateFormSchema }),
  updateFormFields
);

// Ticket categories nested under an owned event
router.get('/:id/tickets', requireEventOwnership, listTickets);
router.post(
  '/:id/tickets',
  requireEventOwnership,
  validate({ body: createTicketSchema }),
  createTicket
);
router.patch(
  '/:id/tickets/reorder',
  requireEventOwnership,
  validate({ body: reorderTicketsSchema }),
  reorderTickets
);
router.patch(
  '/:id/tickets/:ticketId',
  requireEventOwnership,
  validate({ body: updateTicketSchema }),
  updateTicket
);
router.delete('/:id/tickets/:ticketId', requireEventOwnership, deleteTicket);

export default router;
