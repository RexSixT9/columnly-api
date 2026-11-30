import { Router } from 'express';
import { z } from 'zod';

import { register } from '@/controllers/v1/auth/register';
import { login } from '@/controllers/v1/auth/login';
import { loginSchema, registerSchema } from '@/validators/auth';
import refreshToken from '@/controllers/v1/auth/refresh_token';
import { logout } from '@/controllers/v1/auth/logout';
import { logoutAll } from '@/controllers/v1/auth/logout_all';
import { authenticate } from '@/middlewares/authenticate';
import { authLimiter, registerLimiter } from '@/lib/rate_limit';

import validationErrorHandler from '@/middlewares/validationErrorHandler';

const router = Router();

// Invite tokens are 32 random bytes encoded as hex. Validation lives here so
// malformed tokens are rejected before they ever reach the registration logic.
const registerWithInviteSchema = registerSchema.extend({
  inviteToken: z
    .string()
    .trim()
    .length(64, 'Invalid invite token')
    .regex(/^[a-f0-9]{64}$/i, 'Invalid invite token')
    .optional(),
});

// Auth responses contain tokens and account data; never cache them.
router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.post(
  '/register',
  registerLimiter,
  validationErrorHandler(registerWithInviteSchema),
  register,
);

router.post('/login', authLimiter, validationErrorHandler(loginSchema), login);

router.post('/refresh-token', authLimiter, refreshToken);

router.post('/logout', authLimiter, authenticate, logout);

router.post('/logout-all', authenticate, authLimiter, logoutAll);

export default router;
