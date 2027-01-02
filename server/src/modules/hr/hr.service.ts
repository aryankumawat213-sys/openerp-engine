import { eventBus } from '../../core/engine/event-bus.js';
import { AppError } from '../../core/errors/app-error.js';
import { db } from '../../prisma/db.js';
import type {
  CreateDepartmentInput,
  CreateEmployeeInput,
  CreateLeaveRequestInput,
  ListEmployeesQuery,
  ListLeavesQuery,
  ReviewLeaveRequestInput,
  UpdateEmployeeInput,
} from './hr.schemas.js';

export function computeInclusiveLeaveDays(startDate: Date, endDate: Date): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  const startUtc = Date.UTC(
    startDate.getUTCFullYear(),
    startDate.getUTCMonth(),
    startDate.getUTCDate()
  );
  const endUtc = Date.UTC(
    endDate.getUTCFullYear(),
    endDate.getUTCMonth(),
    endDate.getUTCDate()
  );
  const diff = Math.floor((endUtc - startUtc) / msPerDay) + 1;
  return Math.max(1, diff);
}

export const hrService = {
  // Departments
  async listDepartments(organizationId: string) {
    return db.orm.public.Department.where({ organizationId })
      .orderBy((d) => d.name.asc())
      .all();
  },

  async createDepartment(
    organizationId: string,
    actorId: string,
    input: CreateDepartmentInput
  ) {
    const department = await db.orm.public.Department.create({
      organizationId,
      code: input.code,
      name: input.name,
      description: input.description ?? null,
    });

    await eventBus.emit('hr.department_created', {
      organizationId,
      actorId,
      departmentId: department.id,
      code: department.code,
      name: department.name,
    });

    return department;
  },

  async deleteDepartment(organizationId: string, departmentId: string) {
    const deleted = await db.orm.public.Department.where({
      id: departmentId,
      organizationId,
    }).deleteFirst();

    if (!deleted) {
      throw AppError.notFound('Department not found');
    }

    return deleted;
  },

  // Employees
  async listEmployees(organizationId: string, query: ListEmployeesQuery) {
    const filter: {
      organizationId: string;
      status?: 'ACTIVE' | 'ON_LEAVE' | 'TERMINATED';
      departmentId?: string;
    } = { organizationId };

    if (query.status) filter.status = query.status;
    if (query.departmentId) filter.departmentId = query.departmentId;

    return db.orm.public.Employee.where(filter)
      .include('department')
      .orderBy((e) => e.createdAt.desc())
      .all();
  },

  async createEmployee(
    organizationId: string,
    actorId: string,
    input: CreateEmployeeInput
  ) {
    if (input.departmentId) {
      const dept = await db.orm.public.Department.where({
        id: input.departmentId,
        organizationId,
      })
        .select('id')
        .first();
      if (!dept) {
        throw AppError.notFound('Department not found in this organization');
      }
    }

    const employee = await db.orm.public.Employee.create({
      organizationId,
      departmentId: input.departmentId ?? null,
      userId: input.userId ?? null,
      employeeCode: input.employeeCode,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      title: input.title,
      status: input.status,
      salaryCents: input.salaryCents,
    });

    await eventBus.emit('hr.employee_created', {
      organizationId,
      actorId,
      employeeId: employee.id,
      employeeCode: employee.employeeCode,
      fullName: `${employee.firstName} ${employee.lastName}`,
      title: employee.title,
    });

    return employee;
  },

  async updateEmployee(
    organizationId: string,
    actorId: string,
    employeeId: string,
    input: UpdateEmployeeInput
  ) {
    if (input.departmentId) {
      const dept = await db.orm.public.Department.where({
        id: input.departmentId,
        organizationId,
      })
        .select('id')
        .first();
      if (!dept) {
        throw AppError.notFound('Department not found in this organization');
      }
    }

    const updated = await db.orm.public.Employee.where({
      id: employeeId,
      organizationId,
    }).updateFirst(input);

    if (!updated) {
      throw AppError.notFound('Employee not found');
    }

    await eventBus.emit('hr.employee_updated', {
      organizationId,
      actorId,
      employeeId: updated.id,
      employeeCode: updated.employeeCode,
      status: updated.status,
    });

    return updated;
  },

  async deleteEmployee(organizationId: string, employeeId: string) {
    const deleted = await db.orm.public.Employee.where({
      id: employeeId,
      organizationId,
    }).deleteFirst();

    if (!deleted) {
      throw AppError.notFound('Employee not found');
    }

    return deleted;
  },

  // Leave Requests
  async listLeaveRequests(organizationId: string, query: ListLeavesQuery) {
    const filter: {
      organizationId: string;
      status?: 'PENDING' | 'APPROVED' | 'REJECTED';
    } = { organizationId };

    if (query.status) filter.status = query.status;

    return db.orm.public.LeaveRequest.where(filter)
      .include('employee')
      .orderBy((l) => l.createdAt.desc())
      .all();
  },

  async createLeaveRequest(
    organizationId: string,
    actorId: string,
    input: CreateLeaveRequestInput
  ) {
    const employee = await db.orm.public.Employee.where({
      id: input.employeeId,
      organizationId,
    }).first();

    if (!employee) {
      throw AppError.notFound('Employee not found in this organization');
    }

    if (employee.status === 'TERMINATED') {
      throw AppError.conflict('Cannot create a leave request for a terminated employee');
    }

    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    const days = computeInclusiveLeaveDays(startDate, endDate);

    const leave = await db.orm.public.LeaveRequest.create({
      organizationId,
      employeeId: employee.id,
      type: input.type,
      status: 'PENDING',
      startDate,
      endDate,
      days,
      reason: input.reason ?? null,
    });

    await eventBus.emit('hr.leave_requested', {
      organizationId,
      actorId,
      leaveId: leave.id,
      employeeId: employee.id,
      employeeCode: employee.employeeCode,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      type: leave.type,
      days: leave.days,
    });

    return { ...leave, employee };
  },

  async reviewLeaveRequest(
    organizationId: string,
    actorId: string,
    leaveId: string,
    input: ReviewLeaveRequestInput
  ) {
    const existing = await db.orm.public.LeaveRequest.where({
      id: leaveId,
      organizationId,
    })
      .include('employee')
      .first();

    if (!existing) {
      throw AppError.notFound('Leave request not found');
    }

    if (existing.status !== 'PENDING') {
      throw AppError.conflict(`Leave request is already ${existing.status}`);
    }

    const updated = await db.orm.public.LeaveRequest.where({
      id: leaveId,
      organizationId,
    }).updateFirst({
      status: input.decision,
      reviewedById: actorId,
      reviewNote: input.reviewNote ?? null,
      reviewedAt: new Date(),
    });

    await eventBus.emit('hr.leave_reviewed', {
      organizationId,
      actorId,
      leaveId: updated!.id,
      employeeId: existing.employeeId,
      employeeName: `${existing.employee.firstName} ${existing.employee.lastName}`,
      decision: input.decision,
      days: existing.days,
    });

    return { ...updated!, employee: existing.employee };
  },

  async getSummary(organizationId: string) {
    const [departments, employees, leaves] = await Promise.all([
      db.orm.public.Department.where({ organizationId }).select('id').all(),
      db.orm.public.Employee.where({ organizationId })
        .select('id', 'status', 'salaryCents')
        .all(),
      db.orm.public.LeaveRequest.where({ organizationId }).select('id', 'status').all(),
    ]);

    let activeEmployees = 0;
    let onLeaveEmployees = 0;
    let totalPayrollCents = 0;

    for (const emp of employees) {
      if (emp.status === 'ACTIVE') {
        activeEmployees += 1;
        totalPayrollCents += emp.salaryCents;
      } else if (emp.status === 'ON_LEAVE') {
        onLeaveEmployees += 1;
        totalPayrollCents += emp.salaryCents;
      }
    }

    const pendingLeaves = leaves.filter((l) => l.status === 'PENDING').length;

    return {
      totalDepartments: departments.length,
      totalEmployees: employees.length,
      activeEmployees,
      onLeaveEmployees,
      pendingLeaves,
      totalPayrollCents,
    };
  },
};
