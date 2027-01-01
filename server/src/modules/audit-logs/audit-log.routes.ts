import { Router } from 'express';
import { requireAuth } from '../../core/middleware/require-auth.middleware.js';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  auditOrganizationParamSchema,
  listAuditLogsQuerySchema,
} from './audit-log.schemas.js';
import { auditLogService } from './audit-log.service.js';

const router = Router({
  mergeParams: true,
});

router.use(requireAuth);

router.get('/', requireOrgPermission('audit:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    auditOrganizationParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const query = parseOrThrow(
    listAuditLogsQuerySchema,
    req.query,
    'Invalid audit log query parameters'
  );

  const logs = await auditLogService.listByOrganization(organizationId, query);

  res.status(200).json({
    success: true,
    results: logs.length,
    pagination: {
      limit: query.limit,
      offset: query.offset,
    },
    data: logs,
  });
});

export default router;
