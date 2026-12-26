
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../../prisma/db.js';

const router = Router();

const organizationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
});

router.get('/', async (_req, res, next) => {
  try {
    const organizations = await db.orm.public.Organization
      .select('id', 'name', 'slug', 'createdAt')
      .all();

    res.status(200).json({
      success: true,
      results: organizations.length,
      data: organizations
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const organization = await db.orm.public.Organization
      .whereUnique({ id: req.params.id })
      .first();

    if (!organization) {
      res.status(404).json({
        success: false,
        message: 'Organization not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: organization
    });
  } catch (error) {
    next(error);
  }
});


router.patch('/:id', async (req, res, next) => {
  try {
    const updateSchema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional()
    }).refine(data => Object.keys(data).length > 0, {
      message: 'At least one field must be provided'
    });

    const result = updateSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid organization data',
        errors: result.error.issues
      });
      return;
    }

    const organization = await db.orm.public.Organization
      .where({ id: req.params.id })
      .updateFirst(result.data);

    if (!organization) {
      res.status(404).json({
        success: false,
        message: 'Organization not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: organization
    });
  } catch (error) {
    next(error);
  }
});


router.post('/', async (req, res, next) => {
  try {
    const result = organizationSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid organization data',
        errors: result.error.issues
      });
      return;
    }

    const organization = await db.orm.public.Organization.create({
      name: result.data.name,
      slug: result.data.slug
    });

    res.status(201).json({
      success: true,
      data: organization
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const organization = await db.orm.public.Organization
      .where({ id: req.params.id })
      .deleteFirst();

    if (!organization) {
      res.status(404).json({
        success: false,
        message: 'Organization not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Organization deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
