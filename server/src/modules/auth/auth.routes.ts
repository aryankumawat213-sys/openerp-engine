import { Router } from 'express';
import { requireAuth } from '../../core/middleware/require-auth.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import { authService } from './auth.service.js';

const router = Router();

router.post('/register', async (req, res) => {
  const data = parseOrThrow(registerSchema, req.body, 'Invalid registration data');
  const result = await authService.register(data);

  res.status(201).json({
    success: true,
    data: result,
  });
});

router.post('/login', async (req, res) => {
  const data = parseOrThrow(loginSchema, req.body, 'Invalid login credentials');
  const result = await authService.login(data);

  res.status(200).json({
    success: true,
    data: result,
  });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await authService.getCurrentUser(req.auth!.userId);

  res.status(200).json({
    success: true,
    data: user,
  });
});

export default router;
