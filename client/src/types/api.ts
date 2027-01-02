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
