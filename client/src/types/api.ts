export type MembershipRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT';

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[] | Record<string, unknown>;
  };
}

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt?: string;
  role?: MembershipRole;
}

export interface UserMembership {
  id: string;
  role: MembershipRole;
  organizationId: string;
  userId: string;
  createdAt: string;
  organization: Organization;
}

export interface CurrentUser extends PublicUser {
  memberships: UserMembership[];
}

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

export interface MembershipRecord {
  id: string;
  role: MembershipRole;
  organizationId: string;
  userId: string;
  createdAt: string;
}

export interface ModuleRecord {
  id: string;
  key: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface OrganizationModuleRecord {
  id: string;
  organizationId: string;
  moduleId: string;
  enabled: boolean;
  enabledAt: string;
  module: ModuleRecord;
}

export interface EngineManifest {
  engine: string;
  modulesCount: number;
  modules: Array<{
    key: string;
    name: string;
    version: string;
    description?: string;
    tenantScoped: boolean;
    mountPath?: string;
    permissions: Array<{
      key: string;
      description: string;
      defaultRoles: MembershipRole[];
    }>;
  }>;
}

export interface AuditLogRecord {
  id: string;
  organizationId: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  organizationId: string;
  sku: string;
  name: string;
  description: string | null;
  unit: string;
  quantity: number;
  reorderLevel: number;
  unitPriceCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  organizationId: string;
  itemId: string;
  type: StockMovementType;
  quantityDelta: number;
  quantityAfter: number;
  reason: string | null;
  reference: string | null;
  actorId: string | null;
  createdAt: string;
}

export interface InventorySummary {
  totalItems: number;
  totalUnits: number;
  totalValueCents: number;
  lowStockCount: number;
  lowStockItems: Array<{
    id: string;
    sku: string;
    name: string;
    quantity: number;
    reorderLevel: number;
  }>;
}

export type WorkflowInstanceStatus = 'OPEN' | 'COMPLETED' | 'CANCELLED';

export interface WorkflowStateDef {
  key: string;
  label: string;
  isTerminal?: boolean;
}

export interface WorkflowTransitionDef {
  key: string;
  label: string;
  from: string;
  to: string;
  allowedRoles?: MembershipRole[];
}

export interface WorkflowDefinition {
  id: string;
  organizationId: string;
  key: string;
  name: string;
  description: string | null;
  entityType: string;
  initialState: string;
  states: WorkflowStateDef[];
  transitions: WorkflowTransitionDef[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowTransitionLog {
  id: string;
  organizationId: string;
  instanceId: string;
  transitionKey: string;
  fromState: string;
  toState: string;
  actorId: string | null;
  comment: string | null;
  createdAt: string;
}

export interface WorkflowInstance {
  id: string;
  organizationId: string;
  definitionId: string;
  entityType: string;
  entityId: string | null;
  title: string;
  currentState: string;
  status: WorkflowInstanceStatus;
  context: Record<string, unknown> | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  definition: WorkflowDefinition;
  history?: WorkflowTransitionLog[];
}

export type RuleOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'in';
export type BusinessRuleActionType = 'START_WORKFLOW' | 'AUDIT_ALERT';

export interface RuleCondition {
  field: string;
  operator: RuleOperator;
  value: string | number | boolean | null | Array<string | number | boolean>;
}

export interface BusinessRule {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  triggerEvent: string;
  conditions: RuleCondition[];
  actionType: BusinessRuleActionType;
  actionConfig: Record<string, unknown>;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RuleTestResult {
  ruleId: string;
  ruleName: string;
  triggerEvent: string;
  matched: boolean;
  preview: Record<string, unknown> | null;
}

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'VOID';
export type PaymentMethod = 'BANK_TRANSFER' | 'CARD' | 'CASH' | 'OTHER';

export interface InvoiceLineItem {
  id: string;
  organizationId: string;
  invoiceId: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  organizationId: string;
  invoiceId: string;
  amountCents: number;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  recordedById: string | null;
  paidAt: string;
}

export interface InvoiceRecord {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  customerName: string;
  customerEmail: string | null;
  currency: string;
  status: InvoiceStatus;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  dueDate: string | null;
  issuedAt: string | null;
  paidAt: string | null;
  notes: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  lineItems?: InvoiceLineItem[];
  payments?: PaymentRecord[];
}

export interface FinanceSummary {
  totalInvoices: number;
  draftCount: number;
  sentCount: number;
  paidCount: number;
  voidCount: number;
  totalBilledCents: number;
  totalCollectedCents: number;
  outstandingCents: number;
}

export type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'TERMINATED';
export type LeaveType = 'ANNUAL' | 'SICK' | 'UNPAID' | 'OTHER';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface DepartmentRecord {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeRecord {
  id: string;
  organizationId: string;
  departmentId: string | null;
  userId: string | null;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  title: string;
  status: EmploymentStatus;
  salaryCents: number;
  hiredAt: string;
  createdAt: string;
  updatedAt: string;
  department?: DepartmentRecord | null;
}

export interface LeaveRequestRecord {
  id: string;
  organizationId: string;
  employeeId: string;
  type: LeaveType;
  status: LeaveStatus;
  startDate: string;
  endDate: string;
  days: number;
  reason: string | null;
  reviewedById: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  employee?: EmployeeRecord;
}

export interface HrSummary {
  totalDepartments: number;
  totalEmployees: number;
  activeEmployees: number;
  onLeaveEmployees: number;
  pendingLeaves: number;
  totalPayrollCents: number;
}
