import type {
  EngineManifest,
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

export function OverviewPage({
  organization,
  role,
  orgModules,
  manifest,
  onNavigate,
}: OverviewPageProps) {
  const enabledModules = orgModules.filter((m) => m.enabled);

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
          {enabledModules.some((m) => m.module.key === 'inventory') && (
            <button className="btn" onClick={() => onNavigate('inventory')}>
              Open Inventory
            </button>
          )}
        </div>
      </div>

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
                  <span className="badge badge-success">Enabled</span>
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
