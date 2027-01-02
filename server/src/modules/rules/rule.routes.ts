import { Router } from 'express';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  createBusinessRuleSchema,
  ruleOrgParamSchema,
  ruleParamSchema,
  testBusinessRuleSchema,
  updateBusinessRuleSchema,
} from './rule.schemas.js';
import { ruleService } from './rule.service.js';

const router = Router({
  mergeParams: true,
});

router.get('/', requireOrgPermission('rules:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    ruleOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );

  const rules = await ruleService.listRules(organizationId);

  res.status(200).json({
    success: true,
    results: rules.length,
    data: rules,
  });
});

router.post('/', requireOrgPermission('rules:manage'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    ruleOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const data = parseOrThrow(createBusinessRuleSchema, req.body, 'Invalid business rule');

  const rule = await ruleService.createRule(organizationId, req.auth!.userId, data);

  res.status(201).json({
    success: true,
    data: rule,
  });
});

router.patch('/:ruleId', requireOrgPermission('rules:manage'), async (req, res) => {
  const { organizationId, ruleId } = parseOrThrow(
    ruleParamSchema,
    req.params,
    'Invalid business rule parameters'
  );
  const data = parseOrThrow(updateBusinessRuleSchema, req.body, 'Invalid business rule update');

  const updated = await ruleService.updateRule(organizationId, ruleId, data);

  res.status(200).json({
    success: true,
    data: updated,
  });
});

router.delete('/:ruleId', requireOrgPermission('rules:manage'), async (req, res) => {
  const { organizationId, ruleId } = parseOrThrow(
    ruleParamSchema,
    req.params,
    'Invalid business rule parameters'
  );

  await ruleService.deleteRule(organizationId, ruleId);

  res.status(200).json({
    success: true,
    message: 'Business rule deleted successfully',
  });
});

router.post('/:ruleId/test', requireOrgPermission('rules:manage'), async (req, res) => {
  const { organizationId, ruleId } = parseOrThrow(
    ruleParamSchema,
    req.params,
    'Invalid business rule parameters'
  );
  const { payload } = parseOrThrow(
    testBusinessRuleSchema,
    req.body,
    'Invalid rule test payload'
  );

  const result = await ruleService.testRule(organizationId, ruleId, payload);

  res.status(200).json({
    success: true,
    data: result,
  });
});

export default router;
