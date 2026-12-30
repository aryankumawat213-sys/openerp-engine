import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors/app-error.js';
import { parseOrThrow, uuidSchema } from '../../core/validation/parse.js';
import { db } from '../../prisma/db.js';

const router = Router();

const idParamSchema = z.object({
  id: uuidSchema,
});

const createUserSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  name: z.string().trim().min(2).max(100).optional(),
});

const updateUserSchema = createUserSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

router.post('/', async (req, res) => {
  const data = parseOrThrow(createUserSchema, req.body, 'Invalid user data');

  const user = await db.orm.public.User.create({
    email: data.email,
    name: data.name,
  });

  res.status(201).json({
    success: true,
    data: user,
  });
});

router.get('/', async (_req, res) => {
  const users = await db.orm.public.User.select('id', 'email', 'name', 'createdAt').all();

  res.status(200).json({
    success: true,
    results: users.length,
    data: users,
  });
});

router.get('/:id', async (req, res) => {
  const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid user ID');

  const user = await db.orm.public.User.whereUnique({ id }).first();

  if (!user) {
    throw AppError.notFound('User not found');
  }

  res.status(200).json({
    success: true,
    data: user,
  });
});

router.patch('/:id', async (req, res) => {
  const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid user ID');
  const data = parseOrThrow(updateUserSchema, req.body, 'Invalid user data');

  const user = await db.orm.public.User.where({ id }).updateFirst(data);

  if (!user) {
    throw AppError.notFound('User not found');
  }

  res.status(200).json({
    success: true,
    data: user,
  });
});

router.delete('/:id', async (req, res) => {
  const { id } = parseOrThrow(idParamSchema, req.params, 'Invalid user ID');

  const user = await db.orm.public.User.where({ id }).deleteFirst();

  if (!user) {
    throw AppError.notFound('User not found');
  }

  res.status(200).json({
    success: true,
    message: 'User deleted successfully',
  });
});

export default router;
