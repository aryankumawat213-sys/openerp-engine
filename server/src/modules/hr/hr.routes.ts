import { Router } from 'express';
import { requireOrgPermission } from '../../core/middleware/require-rbac.middleware.js';
import { parseOrThrow } from '../../core/validation/parse.js';
import {
  createDepartmentSchema,
  createEmployeeSchema,
  createLeaveRequestSchema,
  hrDepartmentParamSchema,
  hrEmployeeParamSchema,
  hrLeaveParamSchema,
  hrOrgParamSchema,
  listEmployeesQuerySchema,
  listLeavesQuerySchema,
  reviewLeaveRequestSchema,
  updateEmployeeSchema,
} from './hr.schemas.js';
import { hrService } from './hr.service.js';

const router = Router({
  mergeParams: true,
});

router.get('/summary', requireOrgPermission('hr:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(hrOrgParamSchema, req.params, 'Invalid organization ID');
  const summary = await hrService.getSummary(organizationId);
  res.status(200).json({ success: true, data: summary });
});

// Departments
router.get('/departments', requireOrgPermission('hr:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(hrOrgParamSchema, req.params, 'Invalid organization ID');
  const departments = await hrService.listDepartments(organizationId);
  res.status(200).json({ success: true, results: departments.length, data: departments });
});

router.post('/departments', requireOrgPermission('hr:write'), async (req, res) => {
  const { organizationId } = parseOrThrow(hrOrgParamSchema, req.params, 'Invalid organization ID');
  const data = parseOrThrow(createDepartmentSchema, req.body, 'Invalid department data');
  const department = await hrService.createDepartment(organizationId, req.auth!.userId, data);
  res.status(201).json({ success: true, data: department });
});

router.delete(
  '/departments/:departmentId',
  requireOrgPermission('hr:write'),
  async (req, res) => {
    const { organizationId, departmentId } = parseOrThrow(
      hrDepartmentParamSchema,
      req.params,
      'Invalid department parameters'
    );
    await hrService.deleteDepartment(organizationId, departmentId);
    res.status(200).json({ success: true, message: 'Department deleted successfully' });
  }
);

// Employees
router.get('/employees', requireOrgPermission('hr:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(hrOrgParamSchema, req.params, 'Invalid organization ID');
  const query = parseOrThrow(listEmployeesQuerySchema, req.query, 'Invalid employee filters');
  const employees = await hrService.listEmployees(organizationId, query);
  res.status(200).json({ success: true, results: employees.length, data: employees });
});

router.post('/employees', requireOrgPermission('hr:write'), async (req, res) => {
  const { organizationId } = parseOrThrow(hrOrgParamSchema, req.params, 'Invalid organization ID');
  const data = parseOrThrow(createEmployeeSchema, req.body, 'Invalid employee data');
  const employee = await hrService.createEmployee(organizationId, req.auth!.userId, data);
  res.status(201).json({ success: true, data: employee });
});

router.patch('/employees/:employeeId', requireOrgPermission('hr:write'), async (req, res) => {
  const { organizationId, employeeId } = parseOrThrow(
    hrEmployeeParamSchema,
    req.params,
    'Invalid employee parameters'
  );
  const data = parseOrThrow(updateEmployeeSchema, req.body, 'Invalid employee update');
  const employee = await hrService.updateEmployee(
    organizationId,
    req.auth!.userId,
    employeeId,
    data
  );
  res.status(200).json({ success: true, data: employee });
});

router.delete('/employees/:employeeId', requireOrgPermission('hr:write'), async (req, res) => {
  const { organizationId, employeeId } = parseOrThrow(
    hrEmployeeParamSchema,
    req.params,
    'Invalid employee parameters'
  );
  await hrService.deleteEmployee(organizationId, employeeId);
  res.status(200).json({ success: true, message: 'Employee deleted successfully' });
});

// Leave Requests
router.get('/leaves', requireOrgPermission('hr:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(hrOrgParamSchema, req.params, 'Invalid organization ID');
  const query = parseOrThrow(listLeavesQuerySchema, req.query, 'Invalid leave query');
  const leaves = await hrService.listLeaveRequests(organizationId, query);
  res.status(200).json({ success: true, results: leaves.length, data: leaves });
});

router.post('/leaves', requireOrgPermission('hr:read'), async (req, res) => {
  const { organizationId } = parseOrThrow(hrOrgParamSchema, req.params, 'Invalid organization ID');
  const data = parseOrThrow(createLeaveRequestSchema, req.body, 'Invalid leave request data');
  const leave = await hrService.createLeaveRequest(organizationId, req.auth!.userId, data);
  res.status(201).json({ success: true, data: leave });
});

router.post(
  '/leaves/:leaveId/review',
  requireOrgPermission('hr:approve_leave'),
  async (req, res) => {
    const { organizationId, leaveId } = parseOrThrow(
      hrLeaveParamSchema,
      req.params,
      'Invalid leave review parameters'
    );
    const data = parseOrThrow(reviewLeaveRequestSchema, req.body, 'Invalid leave review payload');
    const leave = await hrService.reviewLeaveRequest(
      organizationId,
      req.auth!.userId,
      leaveId,
      data
    );
    res.status(200).json({ success: true, data: leave });
  }
);

export default router;
