import { Router } from 'express';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  createInvoiceSchema,
  financeInvoiceParamSchema,
  financeOrgParamSchema,
  listInvoicesQuerySchema,
  recordPaymentSchema,
} from './finance.schemas.js';
import { financeService } from './finance.service.js';

const router = Router({
  mergeParams: true,
});

router.get('/summary', requireOrgPermission('finance:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    financeOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );

  const summary = await financeService.getSummary(organizationId);

  res.status(200).json({
    success: true,
    data: summary,
  });
});

router.get('/invoices', requireOrgPermission('finance:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    financeOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const query = parseOrThrow(
    listInvoicesQuerySchema,
    req.query,
    'Invalid invoice query parameters'
  );

  const invoices = await financeService.listInvoices(organizationId, query);

  res.status(200).json({
    success: true,
    results: invoices.length,
    pagination: {
      limit: query.limit,
      offset: query.offset,
    },
    data: invoices,
  });
});

router.get('/invoices/:invoiceId', requireOrgPermission('finance:read'), async (req, res) => {
  const { organizationId, invoiceId } = parseOrThrow(
    financeInvoiceParamSchema,
    req.params,
    'Invalid invoice parameters'
  );

  const invoice = await financeService.getInvoice(organizationId, invoiceId);

  res.status(200).json({
    success: true,
    data: invoice,
  });
});

router.post('/invoices', requireOrgPermission('finance:write'), async (req, res) => {
  const { organizationId } = parseOrThrow(
    financeOrgParamSchema,
    req.params,
    'Invalid organization ID'
  );
  const data = parseOrThrow(createInvoiceSchema, req.body, 'Invalid invoice data');

  const invoice = await financeService.createInvoice(organizationId, req.auth!.userId, data);

  res.status(201).json({
    success: true,
    data: invoice,
  });
});

router.post('/invoices/:invoiceId/send', requireOrgPermission('finance:write'), async (req, res) => {
  const { organizationId, invoiceId } = parseOrThrow(
    financeInvoiceParamSchema,
    req.params,
    'Invalid invoice parameters'
  );

  const invoice = await financeService.sendInvoice(organizationId, req.auth!.userId, invoiceId);

  res.status(200).json({
    success: true,
    data: invoice,
  });
});

router.post('/invoices/:invoiceId/void', requireOrgPermission('finance:write'), async (req, res) => {
  const { organizationId, invoiceId } = parseOrThrow(
    financeInvoiceParamSchema,
    req.params,
    'Invalid invoice parameters'
  );

  const invoice = await financeService.voidInvoice(organizationId, req.auth!.userId, invoiceId);

  res.status(200).json({
    success: true,
    data: invoice,
  });
});

router.post(
  '/invoices/:invoiceId/payments',
  requireOrgPermission('finance:pay'),
  async (req, res) => {
    const { organizationId, invoiceId } = parseOrThrow(
      financeInvoiceParamSchema,
      req.params,
      'Invalid invoice parameters'
    );
    const data = parseOrThrow(recordPaymentSchema, req.body, 'Invalid payment data');

    const result = await financeService.recordPayment(
      organizationId,
      req.auth!.userId,
      invoiceId,
      data
    );

    res.status(201).json({
      success: true,
      data: result,
    });
  }
);

export default router;
