import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, ApiClientError, getStoredToken, setStoredToken } from './api/client';
import { AuditLogsPage } from './components/AuditLogsPage';
import { AuthScreen } from './components/AuthScreen';
import { CommandPalette, type CommandItem } from './components/CommandPalette';
import { FinancePage } from './components/FinancePage';
import { HrPage } from './components/HrPage';
import { InventoryPage } from './components/InventoryPage';
import { MembersPage } from './components/MembersPage';
import { ModulesPage } from './components/ModulesPage';
import { OverviewPage } from './components/OverviewPage';
import { RulesPage } from './components/RulesPage';
import { SettingsPage } from './components/SettingsPage';
import { WorkflowsPage } from './components/WorkflowsPage';
import { useTheme } from './hooks/useTheme';
import type {
  CurrentUser,
  EngineManifest,
  MembershipRole,
  OrganizationModuleRecord,
} from './types/api';

type NavView =
  | 'overview'
  | 'modules'
  | 'members'
  | 'audit-logs'
  | 'settings'
  | 'inventory'
  | 'finance'
  | 'hr'
  | 'workflows'
  | 'rules';

export function App() {
  const { theme, setTheme, toggleTheme } = useTheme();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [manifest, setManifest] = useState<EngineManifest | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [orgModules, setOrgModules] = useState<OrganizationModuleRecord[]>([]);
  const [view, setView] = useState<NavView>('overview');
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Create organization form
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgSlug, setNewOrgSlug] = useState('');
  const [orgError, setOrgError] = useState<string | null>(null);
  const [creatingOrg, setCreatingOrg] = useState(false);

  const loadSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setBootstrapping(false);
      return;
    }

    try {
      const [me, engineManifest] = await Promise.all([api.me(), api.getManifest()]);
      setUser(me);
      setManifest(engineManifest);
      setSelectedOrgId((prev) => {
        if (prev && me.memberships.some((m) => m.organizationId === prev)) {
          return prev;
        }
        return me.memberships[0]?.organizationId ?? null;
      });
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setBootstrapping(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadOrgModules = useCallback(async (orgId: string) => {
    try {
      const list = await api.listOrgModules(orgId);
      setOrgModules(list);
    } catch {
      setOrgModules([]);
    }
  }, []);

  useEffect(() => {
    if (selectedOrgId) {
      void loadOrgModules(selectedOrgId);
    } else {
      setOrgModules([]);
    }
  }, [selectedOrgId, loadOrgModules]);

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setSelectedOrgId(null);
    setOrgModules([]);
    setView('overview');
  }

  async function handleCreateOrg(e: FormEvent) {
    e.preventDefault();
    setOrgError(null);
    setCreatingOrg(true);
    try {
      const created = await api.createOrganization({ name: newOrgName, slug: newOrgSlug });
      setNewOrgName('');
      setNewOrgSlug('');
      setShowCreateOrg(false);
      await loadSession();
      setSelectedOrgId(created.id);
      setView('overview');
    } catch (err) {
      setOrgError(err instanceof ApiClientError ? err.message : 'Failed to create organization');
    } finally {
      setCreatingOrg(false);
    }
  }

  const activeMembership =
    user?.memberships.find((m) => m.organizationId === selectedOrgId) ?? null;
  const activeOrg = activeMembership?.organization ?? null;
  const activeRole: MembershipRole = activeMembership?.role ?? 'MEMBER';
  const enabledKeys = useMemo(
    () => new Set(orgModules.filter((m) => m.enabled).map((m) => m.module.key)),
    [orgModules]
  );
  const inventoryEnabled = enabledKeys.has('inventory');
  const financeEnabled = enabledKeys.has('finance');
  const hrEnabled = enabledKeys.has('hr');
  const workflowsEnabled = enabledKeys.has('workflows');
  const rulesEnabled = enabledKeys.has('rules');
  const hasAnyFeatureModule =
    inventoryEnabled || financeEnabled || hrEnabled || workflowsEnabled || rulesEnabled;
  const canViewAudit = activeRole === 'OWNER' || activeRole === 'ADMIN';

  const commandItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: 'theme-toggle',
        label: theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        category: 'Appearance',
        keywords: 'dark light mode theme appearance',
        action: toggleTheme,
      },
    ];

    if (activeOrg) {
      items.push(
        {
          id: 'nav-overview',
          label: 'Go to Overview',
          category: 'Platform',
          keywords: 'home dashboard pulse',
          action: () => setView('overview'),
        },
        {
          id: 'nav-modules',
          label: 'Go to Module Registry',
          category: 'Platform',
          keywords: 'plugins enable disable sync',
          action: () => setView('modules'),
        },
        {
          id: 'nav-members',
          label: 'Go to Members & Roles',
          category: 'Platform',
          keywords: 'team users rbac',
          action: () => setView('members'),
        },
        {
          id: 'nav-settings',
          label: 'Go to Settings & Appearance',
          category: 'Platform',
          keywords: 'profile org rename theme',
          action: () => setView('settings'),
        }
      );

      if (canViewAudit) {
        items.push({
          id: 'nav-audit',
          label: 'Go to Audit Logs',
          category: 'Platform',
          keywords: 'events history trail',
          action: () => setView('audit-logs'),
        });
      }

      if (inventoryEnabled) {
        items.push({
          id: 'nav-inventory',
          label: 'Open Inventory Management',
          category: 'Module',
          keywords: 'stock sku items warehouse',
          action: () => setView('inventory'),
        });
      }
      if (financeEnabled) {
        items.push({
          id: 'nav-finance',
          label: 'Open Finance Management',
          category: 'Module',
          keywords: 'invoices billing payments money',
          action: () => setView('finance'),
        });
      }
      if (hrEnabled) {
        items.push({
          id: 'nav-hr',
          label: 'Open HR Management',
          category: 'Module',
          keywords: 'employees departments payroll leave',
          action: () => setView('hr'),
        });
      }
      if (workflowsEnabled) {
        items.push({
          id: 'nav-workflows',
          label: 'Open Workflow Engine',
          category: 'Module',
          keywords: 'approvals state machine transitions',
          action: () => setView('workflows'),
        });
      }
      if (rulesEnabled) {
        items.push({
          id: 'nav-rules',
          label: 'Open Business Rules Engine',
          category: 'Module',
          keywords: 'automation triggers conditions',
          action: () => setView('rules'),
        });
      }
    }

    if (user && user.memberships.length > 1) {
      for (const m of user.memberships) {
        if (m.organizationId !== selectedOrgId) {
          items.push({
            id: `org-${m.organizationId}`,
            label: `Switch to ${m.organization.name} (${m.role})`,
            category: 'Organization',
            keywords: m.organization.slug,
            action: () => {
              setSelectedOrgId(m.organizationId);
              setView('overview');
            },
          });
        }
      }
    }

    return items;
  }, [
    theme,
    toggleTheme,
    activeOrg,
    canViewAudit,
    inventoryEnabled,
    financeEnabled,
    hrEnabled,
    workflowsEnabled,
    rulesEnabled,
    user,
    selectedOrgId,
  ]);

  if (bootstrapping) {
    return (
      <div className="auth-page">
        <div className="muted">Loading OpenERP Engine...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={loadSession}
      />
    );
  }

  const effectiveView: NavView =
    view === 'inventory' && !inventoryEnabled
      ? 'overview'
      : view === 'finance' && !financeEnabled
        ? 'overview'
        : view === 'hr' && !hrEnabled
          ? 'overview'
          : view === 'workflows' && !workflowsEnabled
            ? 'overview'
            : view === 'rules' && !rulesEnabled
              ? 'overview'
              : view === 'audit-logs' && !canViewAudit
                ? 'overview'
                : view;

  return (
    <div className="app-shell">
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        items={commandItems}
      />

      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="logo-dot" />
          <span>OpenERP Engine</span>
        </div>

        <div className="org-switcher">
          <div className="section-label">Organization</div>
          {user.memberships.length > 0 && (
            <select
              className="select"
              value={selectedOrgId ?? ''}
              onChange={(e) => {
                setSelectedOrgId(e.target.value);
                setView('overview');
              }}
            >
              {user.memberships.map((m) => (
                <option key={m.organizationId} value={m.organizationId}>
                  {m.organization.name} ({m.role})
                </option>
              ))}
            </select>
          )}
          <button
            className="btn btn-sm"
            onClick={() => {
              setShowCreateOrg((prev) => !prev);
              setOrgError(null);
            }}
          >
            {showCreateOrg ? 'Cancel' : '+ New Organization'}
          </button>

          {showCreateOrg && (
            <form className="form-grid" onSubmit={handleCreateOrg} style={{ marginTop: 6 }}>
              {orgError && <div className="alert alert-error">{orgError}</div>}
              <input
                className="input"
                required
                placeholder="Organization Name"
                value={newOrgName}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewOrgName(val);
                  if (!newOrgSlug) {
                    setNewOrgSlug(
                      val
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                    );
                  }
                }}
              />
              <input
                className="input mono"
                required
                placeholder="acme-corp"
                value={newOrgSlug}
                onChange={(e) => setNewOrgSlug(e.target.value)}
              />
              <button className="btn btn-primary btn-sm" type="submit" disabled={creatingOrg}>
                {creatingOrg ? 'Creating...' : 'Create Org'}
              </button>
            </form>
          )}
        </div>

        {activeOrg && (
          <>
            <div>
              <div className="section-label">Platform</div>
              <div className="nav-list">
                <button
                  className={`nav-btn ${effectiveView === 'overview' ? 'active' : ''}`}
                  onClick={() => setView('overview')}
                >
                  <span>Overview</span>
                </button>
                <button
                  className={`nav-btn ${effectiveView === 'modules' ? 'active' : ''}`}
                  onClick={() => setView('modules')}
                >
                  <span>Modules</span>
                  <span className="badge">{enabledKeys.size}</span>
                </button>
                <button
                  className={`nav-btn ${effectiveView === 'members' ? 'active' : ''}`}
                  onClick={() => setView('members')}
                >
                  <span>Members</span>
                </button>
                {canViewAudit && (
                  <button
                    className={`nav-btn ${effectiveView === 'audit-logs' ? 'active' : ''}`}
                    onClick={() => setView('audit-logs')}
                  >
                    <span>Audit Logs</span>
                  </button>
                )}
                <button
                  className={`nav-btn ${effectiveView === 'settings' ? 'active' : ''}`}
                  onClick={() => setView('settings')}
                >
                  <span>Settings</span>
                </button>
              </div>
            </div>

            <div>
              <div className="section-label">Enabled Modules</div>
              <div className="nav-list">
                {inventoryEnabled && (
                  <button
                    className={`nav-btn ${effectiveView === 'inventory' ? 'active' : ''}`}
                    onClick={() => setView('inventory')}
                  >
                    <span>Inventory</span>
                    <span className="badge badge-success">On</span>
                  </button>
                )}
                {financeEnabled && (
                  <button
                    className={`nav-btn ${effectiveView === 'finance' ? 'active' : ''}`}
                    onClick={() => setView('finance')}
                  >
                    <span>Finance</span>
                    <span className="badge badge-success">On</span>
                  </button>
                )}
                {hrEnabled && (
                  <button
                    className={`nav-btn ${effectiveView === 'hr' ? 'active' : ''}`}
                    onClick={() => setView('hr')}
                  >
                    <span>HR</span>
                    <span className="badge badge-success">On</span>
                  </button>
                )}
                {workflowsEnabled && (
                  <button
                    className={`nav-btn ${effectiveView === 'workflows' ? 'active' : ''}`}
                    onClick={() => setView('workflows')}
                  >
                    <span>Workflows</span>
                    <span className="badge badge-success">On</span>
                  </button>
                )}
                {rulesEnabled && (
                  <button
                    className={`nav-btn ${effectiveView === 'rules' ? 'active' : ''}`}
                    onClick={() => setView('rules')}
                  >
                    <span>Business Rules</span>
                    <span className="badge badge-success">On</span>
                  </button>
                )}
                {!hasAnyFeatureModule && (
                  <div className="muted" style={{ fontSize: '0.8rem', padding: '4px 10px' }}>
                    Enable modules from the Registry to unlock them here.
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <div className="sidebar-footer">
          <div>
            <div style={{ fontWeight: 600 }}>{user.name ?? user.email}</div>
            {user.name && <div className="muted">{user.email}</div>}
          </div>
          <button className="btn btn-sm" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            {activeOrg ? (
              <div className="btn-row">
                <strong>{activeOrg.name}</strong>
                <span className="badge badge-accent">{activeRole}</span>
              </div>
            ) : (
              <strong>Welcome to OpenERP Engine</strong>
            )}
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="cmd-trigger"
              onClick={() => setPaletteOpen(true)}
            >
              <span>Quick Jump...</span>
              <span className="kbd">Ctrl+K</span>
            </button>
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              title="Toggle Light / Dark theme"
            >
              {theme === 'dark' ? '☀ Light' : '☾ Dark'}
            </button>
          </div>
        </header>

        <main className="content">
          {!activeOrg ? (
            <div className="card" style={{ maxWidth: 480 }}>
              <h2 className="card-title">Create your first Organization</h2>
              <p className="muted">
                Every tenant in OpenERP Engine has isolated members, modules, inventory, and audit
                trails.
              </p>
              {orgError && <div className="alert alert-error">{orgError}</div>}
              <form className="form-grid" onSubmit={handleCreateOrg}>
                <div className="field">
                  <label htmlFor="first-org-name">Organization Name</label>
                  <input
                    id="first-org-name"
                    className="input"
                    required
                    placeholder="Acme Industries"
                    value={newOrgName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewOrgName(val);
                      setNewOrgSlug(
                        val
                          .toLowerCase()
                          .trim()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-|-$/g, '')
                      );
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="first-org-slug">Slug</label>
                  <input
                    id="first-org-slug"
                    className="input mono"
                    required
                    placeholder="acme-industries"
                    value={newOrgSlug}
                    onChange={(e) => setNewOrgSlug(e.target.value)}
                  />
                </div>
                <div>
                  <button className="btn btn-primary" type="submit" disabled={creatingOrg}>
                    {creatingOrg ? 'Creating...' : 'Create Organization'}
                  </button>
                </div>
              </form>
            </div>
          ) : effectiveView === 'overview' ? (
            <OverviewPage
              organization={activeOrg}
              role={activeRole}
              orgModules={orgModules}
              manifest={manifest}
              onNavigate={(target) => setView(target as NavView)}
            />
          ) : effectiveView === 'modules' ? (
            <ModulesPage
              organizationId={activeOrg.id}
              role={activeRole}
              orgModules={orgModules}
              onOrgModulesChanged={() => loadOrgModules(activeOrg.id)}
            />
          ) : effectiveView === 'members' ? (
            <MembersPage organizationId={activeOrg.id} currentRole={activeRole} />
          ) : effectiveView === 'audit-logs' ? (
            <AuditLogsPage organizationId={activeOrg.id} />
          ) : effectiveView === 'settings' ? (
            <SettingsPage
              user={user}
              organization={activeOrg}
              role={activeRole}
              theme={theme}
              onSelectTheme={setTheme}
              onSessionRefresh={loadSession}
            />
          ) : effectiveView === 'workflows' ? (
            <WorkflowsPage organizationId={activeOrg.id} role={activeRole} />
          ) : effectiveView === 'rules' ? (
            <RulesPage organizationId={activeOrg.id} role={activeRole} />
          ) : effectiveView === 'finance' ? (
            <FinancePage organizationId={activeOrg.id} role={activeRole} />
          ) : effectiveView === 'hr' ? (
            <HrPage organizationId={activeOrg.id} role={activeRole} />
          ) : (
            <InventoryPage organizationId={activeOrg.id} role={activeRole} />
          )}
        </main>
      </div>
    </div>
  );
}
export default App;
