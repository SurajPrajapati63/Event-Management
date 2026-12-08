import { Router } from 'express';
import {
  getAdminStats,
  listAdminEvents,
  listAdminOrganizations,
  setEventTakedown,
  setOrganizationActive,
  takedownEventSchema,
  toggleOrgActiveSchema,
} from '../controllers/adminController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/stats', getAdminStats);
router.get('/organizations', listAdminOrganizations);
router.patch(
  '/organizations/:id/active',
  validate({ body: toggleOrgActiveSchema }),
  setOrganizationActive
);
router.get('/events', listAdminEvents);
router.patch('/events/:id/takedown', validate({ body: takedownEventSchema }), setEventTakedown);

export default router;
