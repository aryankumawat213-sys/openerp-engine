import type {
  ApiErrorResponse,
  AuditLogRecord,
  AuthResponse,
  BusinessRule,
  BusinessRuleActionType,
  CurrentUser,
  DepartmentRecord,
  EmployeeRecord,
  EmploymentStatus,
  EngineManifest,
  FinanceSummary,
  HrSummary,
  InventoryItem,
  InventorySummary,
  InvoiceRecord,
  InvoiceStatus,
  LeaveRequestRecord,
  LeaveStatus,
  LeaveType,
  MembershipRecord,
  MembershipRole,
  ModuleRecord,
  Organization,
  OrganizationModuleRecord,
  PaymentMethod,
  PaymentRecord,
  PublicUser,
  RuleCondition,
  RuleTestResult,
  StockMovement,
  StockMovementType,
  WorkflowDefinition,
  WorkflowInstance,
  WorkflowInstanceStatus,
  WorkflowStateDef,
  WorkflowTransitionDef,
  WorkflowTransitionLog,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';
const TOKEN_STORAGE_KEY = 'openerp_access_token';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);

  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const errPayload = payload as ApiErrorResponse | null;
    const baseMessage = errPayload?.error?.message ?? `Request failed (${response.status})`;
    const details = errPayload?.error?.details;
    const detailText = Array.isArray(details)
      ? details
          .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
          .join(' | ')
      : '';
    const message = detailText ? `${baseMessage} (${detailText})` : baseMessage;
    const code = errPayload?.error?.code ?? 'HTTP_ERROR';
    throw new ApiClientError(response.status, code, message, details);
  }

  return payload as T;
}

export const api = {
  // Auth
  async register(body: { email: string; password: string; name?: string }): Promise<AuthResponse> {
    const res = await request<{ success: true; data: AuthResponse }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  async login(body: { email: string; password: string }): Promise<AuthResponse> {
    const res = await request<{ success: true; data: AuthResponse }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  async me(): Promise<CurrentUser> {
    const res = await request<{ success: true; data: CurrentUser }>('/auth/me');
    return res.data;
  },

  // Engine
  async getManifest(): Promise<EngineManifest> {
    const res = await request<{ success: true; data: EngineManifest }>('/engine/manifest');
    return res.data;
  },

  async syncCatalog(): Promise<{ synced: string[] }> {
    const res = await request<{ success: true; data: { synced: string[] } }>(
      '/engine/sync-catalog',
      { method: 'POST' }
    );
    return res.data;
  },

  // Organizations
  async listOrganizations(): Promise<Organization[]> {
    const res = await request<{ success: true; data: Organization[] }>('/organizations');
    return res.data;
  },

  async createOrganization(body: { name: string; slug: string }): Promise<Organization> {
    const res = await request<{ success: true; data: Organization }>('/organizations', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  async updateOrganization(
    organizationId: string,
    body: { name?: string; slug?: string }
  ): Promise<Organization> {
    const res = await request<{ success: true; data: Organization }>(
      `/organizations/${organizationId}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
    return res.data;
  },

  // Users
  async listUsers(): Promise<PublicUser[]> {
    const res = await request<{ success: true; data: PublicUser[] }>('/users');
    return res.data;
  },

  async updateUser(
    userId: string,
    body: { name?: string; email?: string }
  ): Promise<PublicUser> {
    const res = await request<{ success: true; data: PublicUser }>(`/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  // Memberships
  async listMembers(organizationId: string): Promise<MembershipRecord[]> {
    const res = await request<{ success: true; data: MembershipRecord[] }>(
      `/organizations/${organizationId}/members`
    );
    return res.data;
  },

  async addMember(
    organizationId: string,
    body: { userId: string; role: MembershipRole }
  ): Promise<MembershipRecord> {
    const res = await request<{ success: true; data: MembershipRecord }>(
      `/organizations/${organizationId}/members`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async updateMemberRole(
    organizationId: string,
    userId: string,
    role: MembershipRole
  ): Promise<MembershipRecord> {
    const res = await request<{ success: true; data: MembershipRecord }>(
      `/organizations/${organizationId}/members/${userId}`,
      { method: 'PATCH', body: JSON.stringify({ role }) }
    );
    return res.data;
  },

  async removeMember(organizationId: string, userId: string): Promise<void> {
    await request(`/organizations/${organizationId}/members/${userId}`, {
      method: 'DELETE',
    });
  },

  // Module Registry
  async listCatalogModules(): Promise<ModuleRecord[]> {
    const res = await request<{ success: true; data: ModuleRecord[] }>('/modules');
    return res.data;
  },

  async createCatalogModule(body: {
    key: string;
    name: string;
    description?: string;
  }): Promise<ModuleRecord> {
    const res = await request<{ success: true; data: ModuleRecord }>('/modules', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  async listOrgModules(organizationId: string): Promise<OrganizationModuleRecord[]> {
    const res = await request<{ success: true; data: OrganizationModuleRecord[] }>(
      `/organizations/${organizationId}/modules`
    );
    return res.data;
  },

  async enableOrgModule(
    organizationId: string,
    moduleKey: string
  ): Promise<OrganizationModuleRecord> {
    const res = await request<{ success: true; data: OrganizationModuleRecord }>(
      `/organizations/${organizationId}/modules`,
      { method: 'POST', body: JSON.stringify({ moduleKey }) }
    );
    return res.data;
  },

  async toggleOrgModule(
    organizationId: string,
    moduleKey: string,
    enabled: boolean
  ): Promise<OrganizationModuleRecord> {
    const res = await request<{ success: true; data: OrganizationModuleRecord }>(
      `/organizations/${organizationId}/modules/${moduleKey}`,
      { method: 'PATCH', body: JSON.stringify({ enabled }) }
    );
    return res.data;
  },

  async uninstallOrgModule(organizationId: string, moduleKey: string): Promise<void> {
    await request(`/organizations/${organizationId}/modules/${moduleKey}`, {
      method: 'DELETE',
    });
  },

  // Audit Logs
  async listAuditLogs(
    organizationId: string,
    params: { action?: string; entityType?: string; limit?: number } = {}
  ): Promise<AuditLogRecord[]> {
    const search = new URLSearchParams();
    if (params.action) search.set('action', params.action);
    if (params.entityType) search.set('entityType', params.entityType);
    if (params.limit) search.set('limit', String(params.limit));
    const qs = search.toString();
    const res = await request<{ success: true; data: AuditLogRecord[] }>(
      `/organizations/${organizationId}/audit-logs${qs ? `?${qs}` : ''}`
    );
    return res.data;
  },

  // Inventory
  async getInventorySummary(organizationId: string): Promise<InventorySummary> {
    const res = await request<{ success: true; data: InventorySummary }>(
      `/organizations/${organizationId}/inventory/summary`
    );
    return res.data;
  },

  async listInventoryItems(
    organizationId: string,
    params: { lowStock?: boolean } = {}
  ): Promise<InventoryItem[]> {
    const qs = params.lowStock ? '?lowStock=true' : '';
    const res = await request<{ success: true; data: InventoryItem[] }>(
      `/organizations/${organizationId}/inventory/items${qs}`
    );
    return res.data;
  },

  async createInventoryItem(
    organizationId: string,
    body: {
      sku: string;
      name: string;
      description?: string;
      unit?: string;
      quantity?: number;
      reorderLevel?: number;
      unitPriceCents?: number;
    }
  ): Promise<InventoryItem> {
    const res = await request<{ success: true; data: InventoryItem }>(
      `/organizations/${organizationId}/inventory/items`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async deleteInventoryItem(organizationId: string, itemId: string): Promise<void> {
    await request(`/organizations/${organizationId}/inventory/items/${itemId}`, {
      method: 'DELETE',
    });
  },

  async listStockMovements(organizationId: string, itemId: string): Promise<StockMovement[]> {
    const res = await request<{ success: true; data: StockMovement[] }>(
      `/organizations/${organizationId}/inventory/items/${itemId}/movements`
    );
    return res.data;
  },

  async recordStockMovement(
    organizationId: string,
    itemId: string,
    body: {
      type: StockMovementType;
      quantity: number;
      reason?: string;
      reference?: string;
    }
  ): Promise<{ item: InventoryItem; movement: StockMovement }> {
    const res = await request<{
      success: true;
      data: { item: InventoryItem; movement: StockMovement };
    }>(`/organizations/${organizationId}/inventory/items/${itemId}/movements`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  // Workflows
  async listWorkflowDefinitions(organizationId: string): Promise<WorkflowDefinition[]> {
    const res = await request<{ success: true; data: WorkflowDefinition[] }>(
      `/organizations/${organizationId}/workflows/definitions`
    );
    return res.data;
  },

  async createWorkflowDefinition(
    organizationId: string,
    body: {
      key: string;
      name: string;
      description?: string;
      entityType: string;
      initialState: string;
      states: WorkflowStateDef[];
      transitions: WorkflowTransitionDef[];
      active?: boolean;
    }
  ): Promise<WorkflowDefinition> {
    const res = await request<{ success: true; data: WorkflowDefinition }>(
      `/organizations/${organizationId}/workflows/definitions`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async updateWorkflowDefinition(
    organizationId: string,
    definitionId: string,
    body: { active?: boolean; name?: string }
  ): Promise<WorkflowDefinition> {
    const res = await request<{ success: true; data: WorkflowDefinition }>(
      `/organizations/${organizationId}/workflows/definitions/${definitionId}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async deleteWorkflowDefinition(organizationId: string, definitionId: string): Promise<void> {
    await request(`/organizations/${organizationId}/workflows/definitions/${definitionId}`, {
      method: 'DELETE',
    });
  },

  async listWorkflowInstances(
    organizationId: string,
    params: { status?: WorkflowInstanceStatus } = {}
  ): Promise<WorkflowInstance[]> {
    const qs = params.status ? `?status=${params.status}` : '';
    const res = await request<{ success: true; data: WorkflowInstance[] }>(
      `/organizations/${organizationId}/workflows/instances${qs}`
    );
    return res.data;
  },

  async getWorkflowInstance(
    organizationId: string,
    instanceId: string
  ): Promise<WorkflowInstance> {
    const res = await request<{ success: true; data: WorkflowInstance }>(
      `/organizations/${organizationId}/workflows/instances/${instanceId}`
    );
    return res.data;
  },

  async startWorkflowInstance(
    organizationId: string,
    body: { workflowKey: string; title: string; entityId?: string }
  ): Promise<WorkflowInstance> {
    const res = await request<{ success: true; data: WorkflowInstance }>(
      `/organizations/${organizationId}/workflows/instances`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async executeWorkflowTransition(
    organizationId: string,
    instanceId: string,
    body: { transitionKey: string; comment?: string }
  ): Promise<{ instance: WorkflowInstance; log: WorkflowTransitionLog }> {
    const res = await request<{
      success: true;
      data: { instance: WorkflowInstance; log: WorkflowTransitionLog };
    }>(`/organizations/${organizationId}/workflows/instances/${instanceId}/transitions`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  // Business Rules
  async listBusinessRules(organizationId: string): Promise<BusinessRule[]> {
    const res = await request<{ success: true; data: BusinessRule[] }>(
      `/organizations/${organizationId}/rules`
    );
    return res.data;
  },

  async createBusinessRule(
    organizationId: string,
    body: {
      name: string;
      description?: string;
      triggerEvent: string;
      conditions: RuleCondition[];
      actionType: BusinessRuleActionType;
      actionConfig: Record<string, unknown>;
      enabled?: boolean;
    }
  ): Promise<BusinessRule> {
    const res = await request<{ success: true; data: BusinessRule }>(
      `/organizations/${organizationId}/rules`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async toggleBusinessRule(
    organizationId: string,
    ruleId: string,
    enabled: boolean
  ): Promise<BusinessRule> {
    const res = await request<{ success: true; data: BusinessRule }>(
      `/organizations/${organizationId}/rules/${ruleId}`,
      { method: 'PATCH', body: JSON.stringify({ enabled }) }
    );
    return res.data;
  },

  async deleteBusinessRule(organizationId: string, ruleId: string): Promise<void> {
    await request(`/organizations/${organizationId}/rules/${ruleId}`, {
      method: 'DELETE',
    });
  },

  async testBusinessRule(
    organizationId: string,
    ruleId: string,
    payload: Record<string, unknown>
  ): Promise<RuleTestResult> {
    const res = await request<{ success: true; data: RuleTestResult }>(
      `/organizations/${organizationId}/rules/${ruleId}/test`,
      { method: 'POST', body: JSON.stringify({ payload }) }
    );
    return res.data;
  },

  // Finance
  async getFinanceSummary(organizationId: string): Promise<FinanceSummary> {
    const res = await request<{ success: true; data: FinanceSummary }>(
      `/organizations/${organizationId}/finance/summary`
    );
    return res.data;
  },

  async listInvoices(
    organizationId: string,
    params: { status?: InvoiceStatus } = {}
  ): Promise<InvoiceRecord[]> {
    const qs = params.status ? `?status=${params.status}` : '';
    const res = await request<{ success: true; data: InvoiceRecord[] }>(
      `/organizations/${organizationId}/finance/invoices${qs}`
    );
    return res.data;
  },

  async getInvoice(organizationId: string, invoiceId: string): Promise<InvoiceRecord> {
    const res = await request<{ success: true; data: InvoiceRecord }>(
      `/organizations/${organizationId}/finance/invoices/${invoiceId}`
    );
    return res.data;
  },

  async createInvoice(
    organizationId: string,
    body: {
      invoiceNumber: string;
      customerName: string;
      customerEmail?: string;
      currency?: string;
      taxCents?: number;
      dueDate?: string;
      notes?: string;
      lineItems: Array<{ description: string; quantity: number; unitPriceCents: number }>;
    }
  ): Promise<InvoiceRecord> {
    const res = await request<{ success: true; data: InvoiceRecord }>(
      `/organizations/${organizationId}/finance/invoices`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async sendInvoice(organizationId: string, invoiceId: string): Promise<InvoiceRecord> {
    const res = await request<{ success: true; data: InvoiceRecord }>(
      `/organizations/${organizationId}/finance/invoices/${invoiceId}/send`,
      { method: 'POST' }
    );
    return res.data;
  },

  async voidInvoice(organizationId: string, invoiceId: string): Promise<InvoiceRecord> {
    const res = await request<{ success: true; data: InvoiceRecord }>(
      `/organizations/${organizationId}/finance/invoices/${invoiceId}/void`,
      { method: 'POST' }
    );
    return res.data;
  },

  async recordPayment(
    organizationId: string,
    invoiceId: string,
    body: {
      amountCents: number;
      method: PaymentMethod;
      reference?: string;
      notes?: string;
    }
  ): Promise<{ invoice: InvoiceRecord; payment: PaymentRecord }> {
    const res = await request<{
      success: true;
      data: { invoice: InvoiceRecord; payment: PaymentRecord };
    }>(`/organizations/${organizationId}/finance/invoices/${invoiceId}/payments`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    return res.data;
  },

  // HR
  async getHrSummary(organizationId: string): Promise<HrSummary> {
    const res = await request<{ success: true; data: HrSummary }>(
      `/organizations/${organizationId}/hr/summary`
    );
    return res.data;
  },

  async listDepartments(organizationId: string): Promise<DepartmentRecord[]> {
    const res = await request<{ success: true; data: DepartmentRecord[] }>(
      `/organizations/${organizationId}/hr/departments`
    );
    return res.data;
  },

  async createDepartment(
    organizationId: string,
    body: { code: string; name: string; description?: string }
  ): Promise<DepartmentRecord> {
    const res = await request<{ success: true; data: DepartmentRecord }>(
      `/organizations/${organizationId}/hr/departments`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async deleteDepartment(organizationId: string, departmentId: string): Promise<void> {
    await request(`/organizations/${organizationId}/hr/departments/${departmentId}`, {
      method: 'DELETE',
    });
  },

  async listEmployees(organizationId: string): Promise<EmployeeRecord[]> {
    const res = await request<{ success: true; data: EmployeeRecord[] }>(
      `/organizations/${organizationId}/hr/employees`
    );
    return res.data;
  },

  async createEmployee(
    organizationId: string,
    body: {
      employeeCode: string;
      firstName: string;
      lastName: string;
      email: string;
      title: string;
      departmentId?: string;
      salaryCents?: number;
    }
  ): Promise<EmployeeRecord> {
    const res = await request<{ success: true; data: EmployeeRecord }>(
      `/organizations/${organizationId}/hr/employees`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async updateEmployeeStatus(
    organizationId: string,
    employeeId: string,
    status: EmploymentStatus
  ): Promise<EmployeeRecord> {
    const res = await request<{ success: true; data: EmployeeRecord }>(
      `/organizations/${organizationId}/hr/employees/${employeeId}`,
      { method: 'PATCH', body: JSON.stringify({ status }) }
    );
    return res.data;
  },

  async deleteEmployee(organizationId: string, employeeId: string): Promise<void> {
    await request(`/organizations/${organizationId}/hr/employees/${employeeId}`, {
      method: 'DELETE',
    });
  },

  async listLeaveRequests(
    organizationId: string,
    params: { status?: LeaveStatus } = {}
  ): Promise<LeaveRequestRecord[]> {
    const qs = params.status ? `?status=${params.status}` : '';
    const res = await request<{ success: true; data: LeaveRequestRecord[] }>(
      `/organizations/${organizationId}/hr/leaves${qs}`
    );
    return res.data;
  },

  async createLeaveRequest(
    organizationId: string,
    body: {
      employeeId: string;
      type: LeaveType;
      startDate: string;
      endDate: string;
      reason?: string;
    }
  ): Promise<LeaveRequestRecord> {
    const res = await request<{ success: true; data: LeaveRequestRecord }>(
      `/organizations/${organizationId}/hr/leaves`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },

  async reviewLeaveRequest(
    organizationId: string,
    leaveId: string,
    body: { decision: 'APPROVED' | 'REJECTED'; reviewNote?: string }
  ): Promise<LeaveRequestRecord> {
    const res = await request<{ success: true; data: LeaveRequestRecord }>(
      `/organizations/${organizationId}/hr/leaves/${leaveId}/review`,
      { method: 'POST', body: JSON.stringify(body) }
    );
    return res.data;
  },
};
