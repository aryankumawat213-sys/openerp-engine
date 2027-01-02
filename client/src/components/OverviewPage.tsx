import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type {
  EngineManifest,
  FinanceSummary,
  HrSummary,
  InventorySummary,
  MembershipRole,
  Organization,
  OrganizationModuleRecord,
} from '../types/api';

interface OverviewPageProps {
  organization: Organization;
  role: MembershipRole;
  orgModules: OrganizationModuleRecord[];
  manifest: EngineManifest | null;
  onNavigate: (view: string) => void;
}

function formatMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function OverviewPage({
  organization,
  role,
  orgModules,
  manifest,
  onNavigate,
}: OverviewPageProps) {
  const enabledModules = orgModules.filter((m) => m.enabled);
  const enabledKeys = new Set(enabledModules.map((m) => m.module.key));
  const hasInventory = enabledKeys.has('inventory');
  const hasFinance = enabledKeys.has('finance');
  const hasHr = enabledKeys.has('hr');
  const hasWorkflows = enabledKeys.has('workflows');

  const [invSummary, setInvSummary] = useState<InventorySummary | null>(null);
  const [finSummary, setFinSummary] = useState<FinanceSummary | null>(null);
  const [hrSummary, setHrSummary] = useState<HrSummary | null>(null);
  const [openWorkflows, setOpenWorkflows] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLiveKpis() {
      const [inv, fin, hr, wf] = await Promise.all([
        hasInventory
          ? api.getInventorySummary(organization.id).catch(() => null)
          : Promise.resolve(null),
        hasFinance
          ? api.getFinanceSummary(organization.id).catch(() => null)
          : Promise.resolve(null),
        hasHr ? api.getHrSummary(organization.id).catch(() => null) : Promise.resolve(null),
        hasWorkflows
          ? api
              .listWorkflowInstances(organization.id, { status: 'OPEN' })
              .then((list) => list.length)
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      if (!active) return;
      setInvSummary(inv);
      setFinSummary(fin);
      setHrSummary(hr);
      setOpenWorkflows(wf);
    }

    void loadLiveKpis();
    return () => {
      active = false;
    };
  }, [organization.id, hasInventory, hasFinance, hasHr, hasWorkflows]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{organization.name}</h2>
          <p className="page-subtitle">
            Slug: <span className="mono">{organization.slug}</span> &middot; Your role:{' '}
            <span className="badge badge-accent">{role}</span>
          </p>
        </div>
        <div className="btn-row">
          <button className="btn btn-primary" onClick={() => onNavigate('modules')}>
            Manage Modules
          </button>
          <button className="btn" onClick={() => onNavigate('settings')}>
            Settings
          </button>
        </div>
      </div>

      {/* Live Cross-Module KPI Row */}
      {(invSummary || finSummary || hrSummary || openWorkflows !== null) && (
        <>
          <div className="section-label" style={{ padding: 0, marginBottom: 8 }}>
            Live Module Pulse
          </div>
          <div className="grid-4">
            {invSummary && (
              <button
                type="button"
                className="stat-card stat-card-clickable"
                onClick={() => onNavigate('inventory')}
              >
                <div className="stat-label">Inventory Value</div>
                <div className="stat-value">{formatMoney(invSummary.totalValueCents)}</div>
                <div className="stat-meta">
                  {invSummary.totalItems} SKUs &middot;{' '}
                  <span style={{ color: invSummary.lowStockCount > 0 ? 'var(--warning)' : undefined }}>
                    {invSummary.lowStockCount} low stock
                  </span>
                </div>
              </button>
            )}

            {finSummary && (
              <button
                type="button"
                className="stat-card stat-card-clickable"
                onClick={() => onNavigate('finance')}
              >
                <div className="stat-label">Collected Revenue</div>
                <div className="stat-value" style={{ color: 'var(--success)' }}>
                  {formatMoney(finSummary.totalCollectedCents)}
                </div>
                <div className="stat-meta">
                  Outstanding: {formatMoney(finSummary.outstandingCents)} ({finSummary.sentCount}{' '}
                  sent)
                </div>
              </button>
            )}

            {hrSummary && (
              <button
                type="button"
                className="stat-card stat-card-clickable"
                onClick={() => onNavigate('hr')}
              >
                <div className="stat-label">Active Headcount</div>
                <div className="stat-value">{hrSummary.activeEmployees}</div>
                <div className="stat-meta">
                  {hrSummary.totalDepartments} depts &middot;{' '}
                  <span style={{ color: hrSummary.pendingLeaves > 0 ? 'var(--warning)' : undefined }}>
                    {hrSummary.pendingLeaves} pending leaves
                  </span>
                </div>
              </button>
            )}

            {openWorkflows !== null && (
              <button
                type="button"
                className="stat-card stat-card-clickable"
                onClick={() => onNavigate('workflows')}
              >
                <div className="stat-label">Open Approvals</div>
                <div
                  className="stat-value"
                  style={{ color: openWorkflows > 0 ? 'var(--accent)' : undefined }}
                >
                  {openWorkflows}
                </div>
                <div className="stat-meta">Active workflow instances</div>
              </button>
            )}
          </div>
        </>
      )}

      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">Enabled Modules</div>
          <div className="stat-value">{enabledModules.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Installed Modules</div>
          <div className="stat-value">{orgModules.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Loaded Engine Plugins</div>
          <div className="stat-value">{manifest?.modulesCount ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Role</div>
          <div className="stat-value">{role}</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title">Enabled Modules for {organization.name}</h3>
          {enabledModules.length === 0 ? (
            <div className="empty-state">
              <p>No modules enabled yet.</p>
              <button className="btn btn-primary btn-sm" onClick={() => onNavigate('modules')}>
                Go to Modules Registry
              </button>
            </div>
          ) : (
            <div className="form-grid">
              {enabledModules.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{entry.module.name}</div>
                    <div className="muted mono">{entry.module.key}</div>
                  </div>
                  <div className="btn-row">
                    <span className="badge badge-success">Enabled</span>
                    {['inventory', 'finance', 'hr', 'workflows', 'rules'].includes(
                      entry.module.key
                    ) && (
                      <button
                        className="btn btn-sm"
                        onClick={() => onNavigate(entry.module.key)}
                      >
                        Open
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Engine Plugin Manifest</h3>
          {!manifest || manifest.modules.length === 0 ? (
            <p className="muted">No plugins reported by the engine.</p>
          ) : (
            <div className="form-grid">
              {manifest.modules.map((mod) => (
                <div
                  key={mod.key}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>
                      {mod.name} <span className="muted mono">v{mod.version}</span>
                    </strong>
                    <span className={`badge ${mod.tenantScoped ? 'badge-accent' : ''}`}>
                      {mod.tenantScoped ? 'Tenant Scoped' : 'Core'}
                    </span>
                  </div>
                  {mod.mountPath && (
                    <div className="muted mono" style={{ marginTop: 4 }}>
                      {mod.mountPath}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
