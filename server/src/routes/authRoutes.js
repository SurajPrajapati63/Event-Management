import { Router } from 'express';
import {
  changePassword,
  getMe,
  login,
  logout,
  register,
  updateProfile,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { uploadLogoMiddleware } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/authValidator.js';

const router = Router();

router.post(
  '/register',
  authLimiter,
  uploadLogoMiddleware,
  validate({ body: registerSchema }),
  register
);

router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/logout', logout);

router.get('/me', authenticate, getMe);
router.patch(
  '/me',
  authenticate,
  uploadLogoMiddleware,
  validate({ body: updateProfileSchema }),
  updateProfile
);
router.patch(
  '/password',
  authenticate,
  validate({ body: changePasswordSchema }),
  changePassword
);

export default router;
