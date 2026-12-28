
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../prisma/db.js';

const router = Router({
  mergeParams: true
});

const membershipSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER']).default('MEMBER')
});

router.post('/', async (req, res, next) => {
  try {
    const result = membershipSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid membership data',
        errors: result.error.issues
      });
      return;
    }

    const membership = await db.orm.public.Membership.create({
        organizationId: (req.params as { organizationId: string }).organizationId,
      userId: result.data.userId,
      role: result.data.role
    });

    res.status(201).json({
      success: true,
      data: membership
    });
  } catch (error) {
    next(error);
  }
});


router.get('/', async (req, res, next) => {
  try {
    const organizationId = (req.params as {
      organizationId: string;
    }).organizationId;

    const memberships = await db.orm.public.Membership
      .where({ organizationId })
      .all();

    res.status(200).json({
      success: true,
      results: memberships.length,
      data: memberships
    });
  } catch (error) {
    next(error);
  }
});


router.patch('/:userId', async (req, res, next) => {
  try {
    const roleSchema = z.object({
      role: z.enum(['OWNER', 'ADMIN', 'MEMBER'])
    });

    const result = roleSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid membership role',
        errors: result.error.issues
      });
      return;
    }

    const organizationId = (req.params as {
      organizationId: string;
      userId: string;
    }).organizationId;

    const userId = (req.params as {
      organizationId: string;
      userId: string;
    }).userId;

    const membership = await db.orm.public.Membership
      .where({ organizationId, userId })
      .updateFirst({
        role: result.data.role
      });

    if (!membership) {
      res.status(404).json({
        success: false,
        message: 'Membership not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: membership
    });
  } catch (error) {
    next(error);
  }
});


router.delete('/:userId', async (req, res, next) => {
  try {
    const params = req.params as {
      organizationId: string;
      userId: string;
    };

    const membership = await db.orm.public.Membership
      .where({
        organizationId: params.organizationId,
        userId: params.userId
      })
      .deleteFirst();

    if (!membership) {
      res.status(404).json({
        success: false,
        message: 'Membership not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Member removed from organization'
    });
  } catch (error) {
    next(error);
  }
});


export default router;
