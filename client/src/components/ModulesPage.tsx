import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import type { MembershipRole, ModuleRecord, OrganizationModuleRecord } from '../types/api';

interface ModulesPageProps {
  organizationId: string;
  role: MembershipRole;
  orgModules: OrganizationModuleRecord[];
  onOrgModulesChanged: () => Promise<void>;
}

export function ModulesPage({
  organizationId,
  role,
  orgModules,
  onOrgModulesChanged,
}: ModulesPageProps) {
  const [catalog, setCatalog] = useState<ModuleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newKey, setNewKey] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const canManage = role === 'OWNER' || role === 'ADMIN';

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const modules = await api.listCatalogModules();
      setCatalog(modules);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load module catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  async function handleSyncEngineModules() {
    setError(null);
    setNotice(null);
    setBusyKey('__sync__');
    try {
      const result = await api.syncCatalog();
      setNotice(
        result.synced.length > 0
          ? `Synced engine modules to catalog: ${result.synced.join(', ')}`
          : 'No tenant-scoped engine modules to sync.'
      );
      await loadCatalog();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to sync catalog');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleEnable(moduleKey: string) {
    setError(null);
    setNotice(null);
    setBusyKey(moduleKey);
    try {
      await api.enableOrgModule(organizationId, moduleKey);
      await onOrgModulesChanged();
      setNotice(`Enabled module "${moduleKey}".`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to enable module');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggle(moduleKey: string, enabled: boolean) {
    setError(null);
    setNotice(null);
    setBusyKey(moduleKey);
    try {
      await api.toggleOrgModule(organizationId, moduleKey, enabled);
      await onOrgModulesChanged();
      setNotice(`${enabled ? 'Enabled' : 'Disabled'} module "${moduleKey}".`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update module status');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUninstall(moduleKey: string) {
    setError(null);
    setNotice(null);
    setBusyKey(moduleKey);
    try {
      await api.uninstallOrgModule(organizationId, moduleKey);
      await onOrgModulesChanged();
      setNotice(`Uninstalled module "${moduleKey}".`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to uninstall module');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateCatalogModule(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusyKey('__create__');
    try {
      await api.createCatalogModule({
        key: newKey,
        name: newName,
        description: newDesc.trim() || undefined,
      });
      setNewKey('');
      setNewName('');
      setNewDesc('');
      setNotice('Module registered in catalog.');
      await loadCatalog();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create module');
    } finally {
      setBusyKey(null);
    }
  }

  const assignedByKey = new Map(orgModules.map((m) => [m.module.key, m]));

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Module Registry</h2>
          <p className="page-subtitle">
            Enable or disable ERP modules independently for this organization.
          </p>
        </div>
        <button
          className="btn btn-primary"
          disabled={busyKey !== null}
          onClick={handleSyncEngineModules}
        >
          {busyKey === '__sync__' ? 'Syncing...' : 'Sync Engine Modules'}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="card">
        <h3 className="card-title">Available Modules</h3>
        {loading ? (
          <p className="muted">Loading catalog...</p>
        ) : catalog.length === 0 ? (
          <div className="empty-state">
            <p>No modules in the database catalog yet.</p>
            <button className="btn btn-primary btn-sm" onClick={handleSyncEngineModules}>
              Sync Built-in Engine Modules (Inventory)
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Key</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {catalog.map((mod) => {
                  const assignment = assignedByKey.get(mod.key);
                  const isBusy = busyKey === mod.key;

                  return (
                    <tr key={mod.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{mod.name}</div>
                        {mod.description && (
                          <div className="muted" style={{ fontSize: '0.8rem' }}>
                            {mod.description}
                          </div>
                        )}
                      </td>
                      <td className="mono">{mod.key}</td>
                      <td>
                        {!assignment ? (
                          <span className="badge">Not Installed</span>
                        ) : assignment.enabled ? (
                          <span className="badge badge-success">Enabled</span>
                        ) : (
                          <span className="badge badge-warning">Disabled</span>
                        )}
                      </td>
                      <td>
                        {!canManage ? (
                          <span className="muted">Read-only ({role})</span>
                        ) : (
                          <div className="btn-row">
                            {!assignment && (
                              <button
                                className="btn btn-primary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleEnable(mod.key)}
                              >
                                Enable
                              </button>
                            )}
                            {assignment && assignment.enabled && (
                              <button
                                className="btn btn-sm"
                                disabled={isBusy}
                                onClick={() => handleToggle(mod.key, false)}
                              >
                                Disable
                              </button>
                            )}
                            {assignment && !assignment.enabled && (
                              <button
                                className="btn btn-primary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleToggle(mod.key, true)}
                              >
                                Re-enable
                              </button>
                            )}
                            {assignment && (
                              <button
                                className="btn btn-danger btn-sm"
                                disabled={isBusy}
                                onClick={() => handleUninstall(mod.key)}
                              >
                                Uninstall
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="card-title">Register Custom Module in Catalog</h3>
        <form className="form-grid" onSubmit={handleCreateCatalogModule}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="mod-key">Module Key</label>
              <input
                id="mod-key"
                className="input"
                required
                placeholder="e.g. hr or finance"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="mod-name">Display Name</label>
              <input
                id="mod-name"
                className="input"
                required
                placeholder="e.g. HR Management"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="mod-desc">Description</label>
            <input
              id="mod-desc"
              className="input"
              placeholder="Optional description"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
          </div>
          <div>
            <button className="btn" type="submit" disabled={busyKey === '__create__'}>
              Register Module
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
