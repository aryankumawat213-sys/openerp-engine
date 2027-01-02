import { Router } from 'express';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  createWorkflowDefinitionSchema,
  executeTransitionSchema,
  listInstancesQuerySchema,
  startWorkflowInstanceSchema,
  updateWorkflowDefinitionSchema,
  workflowDefinitionParamSchema,
  workflowInstanceParamSchema,
  workflowOrgParamSchema,
} from './workflow.schemas.js';
import { workflowService } from './workflow.service.js';

const router = Router({
  mergeParams: true,
});

// Workflow Definitions
router.get('/definitions', requireOrgPermission('workflows:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    workflowOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );

  const definitions = await workflowService.listDefinitions(organizationId);

  res.status(200).json({
    success: true,
    results: definitions.length,
    data: definitions,
  });
});

router.post('/definitions', requireOrgPermission('workflows:manage'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    workflowOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const data = parseOrThrow(
    createWorkflowDefinitionSchema,
    req.body,
    'Invalid workflow definition'
  );

  const definition = await workflowService.createDefinition(
    organizationId,
    req.auth!.userId,
    data
  );

  res.status(201).json({
    success: true,
    data: definition,
  });
});

router.patch(
  '/definitions/:definitionId',
  requireOrgPermission('workflows:manage'),
  async (req, res) => {
    const { organizationId, definitionId } = parseOrThrow(
      workflowDefinitionParamSchema,
      req.params,
      'Invalid workflow definition parameters'
    );
    const data = parseOrThrow(
      updateWorkflowDefinitionSchema,
      req.body,
      'Invalid workflow definition update'
    );

    const updated = await workflowService.updateDefinition(
      organizationId,
      definitionId,
      data
    );

    res.status(200).json({
      success: true,
      data: updated,
    });
  }
);

router.delete(
  '/definitions/:definitionId',
  requireOrgPermission('workflows:manage'),
  async (req, res) => {
    const { organizationId, definitionId } = parseOrThrow(
      workflowDefinitionParamSchema,
      req.params,
      'Invalid workflow definition parameters'
    );

    await workflowService.deleteDefinition(organizationId, definitionId);

    res.status(200).json({
      success: true,
      message: 'Workflow definition deleted successfully',
    });
  }
);

// Workflow Instances
router.get('/instances', requireOrgPermission('workflows:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    workflowOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const query = parseOrThrow(
    listInstancesQuerySchema,
    req.query,
    'Invalid workflow instances query'
  );

  const instances = await workflowService.listInstances(organizationId, query);

  res.status(200).json({
    success: true,
    results: instances.length,
    pagination: {
      limit: query.limit,
      offset: query.offset,
    },
    data: instances,
  });
});

router.get(
  '/instances/:instanceId',
  requireOrgPermission('workflows:read'),
  async (req, res) => {
    const { organizationId, instanceId } = parseOrThrow(
      workflowInstanceParamSchema,
      req.params,
      'Invalid workflow instance parameters'
    );

    const instance = await workflowService.getInstance(organizationId, instanceId);

    res.status(200).json({
      success: true,
      data: instance,
    });
  }
);

router.post('/instances', requireOrgPermission('workflows:act'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    workflowOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const data = parseOrThrow(
    startWorkflowInstanceSchema,
    req.body,
    'Invalid workflow instance payload'
  );

  const instance = await workflowService.startInstance(
    organizationId,
    req.auth!.userId,
    data
  );

  res.status(201).json({
    success: true,
    data: instance,
  });
});

router.post(
  '/instances/:instanceId/transitions',
  requireOrgPermission('workflows:act'),
  async (req, res) => {
    const { organizationId, instanceId } = parseOrThrow(
      workflowInstanceParamSchema,
      req.params,
      'Invalid workflow instance parameters'
    );
    const data = parseOrThrow(
      executeTransitionSchema,
      req.body,
      'Invalid workflow transition payload'
    );

    const result = await workflowService.executeTransition(
      organizationId,
      instanceId,
      req.auth!.userId,
      req.membership!.role,
      data
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);

export default router;
