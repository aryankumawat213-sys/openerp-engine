import { z } from 'zod';
import { uuidSchema } from '../../core/validation/parse.js';

export const EMPLOYMENT_STATUSES = ['ACTIVE', 'ON_LEAVE', 'TERMINATED'] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const LEAVE_TYPES = ['ANNUAL', 'SICK', 'UNPAID', 'OTHER'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Code is required')
  .max(40)
  .regex(/^[A-Z0-9][A-Z0-9._-]*$/, 'Code must start with a letter or number and contain no spaces');

const dateStringSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid date');

export const createDepartmentSchema = z.object({
  code: codeSchema,
  name: z.string().trim().min(1, 'Department name is required').max(120),
  description: z.string().trim().max(500).optional(),
});

export const createEmployeeSchema = z.object({
  employeeCode: codeSchema,
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  email: z.string().trim().email().toLowerCase(),
  title: z.string().trim().min(1, 'Job title is required').max(120),
  departmentId: uuidSchema.optional(),
  userId: uuidSchema.optional(),
  status: z.enum(EMPLOYMENT_STATUSES).default('ACTIVE'),
  salaryCents: z.number().int().min(0, 'Salary cannot be negative').default(0),
});

export const updateEmployeeSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    title: z.string().trim().min(1).max(120).optional(),
    departmentId: uuidSchema.nullable().optional(),
    status: z.enum(EMPLOYMENT_STATUSES).optional(),
    salaryCents: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const listEmployeesQuerySchema = z.object({
  status: z.enum(EMPLOYMENT_STATUSES).optional(),
  departmentId: uuidSchema.optional(),
});

export const createLeaveRequestSchema = z
  .object({
    employeeId: uuidSchema,
    type: z.enum(LEAVE_TYPES).default('ANNUAL'),
    startDate: dateStringSchema,
    endDate: dateStringSchema,
    reason: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (end.getTime() < start.getTime()) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'End date cannot be earlier than start date',
      });
    }
  });

export const reviewLeaveRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewNote: z.string().trim().max(500).optional(),
});

export const listLeavesQuerySchema = z.object({
  status: z.enum(LEAVE_STATUSES).optional(),
});

export const hrOrgParamSchema = z.object({
  organizationId: uuidSchema,
});

export const hrDepartmentParamSchema = z.object({
  organizationId: uuidSchema,
  departmentId: uuidSchema,
});

export const hrEmployeeParamSchema = z.object({
  organizationId: uuidSchema,
  employeeId: uuidSchema,
});

export const hrLeaveParamSchema = z.object({
  organizationId: uuidSchema,
  leaveId: uuidSchema,
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;
export type ReviewLeaveRequestInput = z.infer<typeof reviewLeaveRequestSchema>;
export type ListLeavesQuery = z.infer<typeof listLeavesQuerySchema>;
