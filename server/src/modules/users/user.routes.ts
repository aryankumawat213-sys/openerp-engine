
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../prisma/db.js';

const router = Router();

const userSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  name: z.string().trim().min(2).max(100).optional()
});

router.post('/', async (req, res, next) => {
  try {
    const result = userSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid user data',
        errors: result.error.issues
      });
      return;
    }

    const user = await db.orm.public.User.create({
      email: result.data.email,
      name: result.data.name
    });

    res.status(201).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (_req, res, next) => {
  try {
    const users = await db.orm.public.User
      .select('id', 'email', 'name', 'createdAt')
      .all();

    res.status(200).json({
      success: true,
      results: users.length,
      data: users
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const user = await db.orm.public.User
      .whereUnique({ id: req.params.id })
      .first();

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'User not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const updateSchema = z.object({
      email: z.string().trim().email().toLowerCase().optional(),
      name: z.string().trim().min(2).max(100).optional()
    }).refine(data => Object.keys(data).length > 0, {
      message: 'At least one field must be provided'
    });

    const result = updateSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid user data',
        errors: result.error.issues
      });
      return;
    }

    const user = await db.orm.public.User
      .where({ id: req.params.id })
      .updateFirst(result.data);

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'User not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const user = await db.orm.public.User
      .where({ id: req.params.id })
      .deleteFirst();

    if (!user) {
      res.status(404).json({
        success: false,
        message: 'User not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
