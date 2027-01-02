import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import type {
  MembershipRole,
  WorkflowDefinition,
  WorkflowInstance,
  WorkflowInstanceStatus,
} from '../types/api';

interface WorkflowsPageProps {
  organizationId: string;
  role: MembershipRole;
}

export function WorkflowsPage({ organizationId, role }: WorkflowsPageProps) {
  const [definitions, setDefinitions] = useState<WorkflowDefinition[]>([]);
  const [instances, setInstances] = useState<WorkflowInstance[]>([]);
  const [statusFilter, setStatusFilter] = useState<WorkflowInstanceStatus | ''>('');
  const [selectedInstance, setSelectedInstance] = useState<WorkflowInstance | null>(null);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Manual start form
  const [startKey, setStartKey] = useState('');
  const [startTitle, setStartTitle] = useState('');

  const canManage = role === 'OWNER' || role === 'ADMIN';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [defs, insts] = await Promise.all([
        api.listWorkflowDefinitions(organizationId),
        api.listWorkflowInstances(organizationId, {
          status: statusFilter || undefined,
        }),
      ]);
      setDefinitions(defs);
      setInstances(insts);
      if (defs.length > 0 && !startKey) {
        setStartKey(defs[0].key);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load workflows');
    } finally {
      setLoading(false);
    }
  }, [organizationId, statusFilter, startKey]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateRestockTemplate() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.createWorkflowDefinition(organizationId, {
        key: 'restock-approval',
        name: 'Restock Approval',
        description: 'Approve or reject automated inventory restock requests',
        entityType: 'inventory_item',
        initialState: 'PENDING_APPROVAL',
        states: [
          { key: 'PENDING_APPROVAL', label: 'Pending Approval', isTerminal: false },
          { key: 'APPROVED', label: 'Approved', isTerminal: true },
          { key: 'REJECTED', label: 'Rejected', isTerminal: true },
        ],
        transitions: [
          {
            key: 'approve',
            label: 'Approve Restock',
            from: 'PENDING_APPROVAL',
            to: 'APPROVED',
            allowedRoles: ['OWNER', 'ADMIN'],
          },
          {
            key: 'reject',
            label: 'Reject',
            from: 'PENDING_APPROVAL',
            to: 'REJECTED',
            allowedRoles: ['OWNER', 'ADMIN'],
          },
        ],
      });
      setNotice('Created "Restock Approval" (restock-approval) workflow template.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create template');
    } finally {
      setBusy(false);
    }
  }

  async function handleStartInstance(e: FormEvent) {
    e.preventDefault();
    if (!startKey) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.startWorkflowInstance(organizationId, {
        workflowKey: startKey,
        title: startTitle,
      });
      setStartTitle('');
      setNotice('Workflow instance started.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to start workflow');
    } finally {
      setBusy(false);
    }
  }

  async function handleInspect(instanceId: string) {
    setError(null);
    try {
      const full = await api.getWorkflowInstance(organizationId, instanceId);
      setSelectedInstance(full);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load instance history');
    }
  }

  async function handleTransition(instanceId: string, transitionKey: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.executeWorkflowTransition(organizationId, instanceId, {
        transitionKey,
        comment: comment.trim() || undefined,
      });
      setComment('');
      setNotice(
        `Transitioned "${res.instance.title}" from ${res.log.fromState} to ${res.log.toState}.`
      );
      await loadData();
      if (selectedInstance?.id === instanceId) {
        await handleInspect(instanceId);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to execute transition');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDefinition(def: WorkflowDefinition) {
    setError(null);
    try {
      await api.updateWorkflowDefinition(organizationId, def.id, { active: !def.active });
      await loadData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update definition');
    }
  }

  const hasRestock = definitions.some((d) => d.key === 'restock-approval');

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Workflow Engine</h2>
          <p className="page-subtitle">
            Configurable state machines, multi-role approvals, and immutable transition logs.
          </p>
        </div>
        {canManage && !hasRestock && (
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void handleCreateRestockTemplate()}
          >
            + Create Restock Approval Template
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title">Workflow Definitions ({definitions.length})</h3>
          {loading ? (
            <p className="muted">Loading definitions...</p>
          ) : definitions.length === 0 ? (
            <div className="empty-state">
              <p>No workflows defined yet.</p>
              {canManage && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => void handleCreateRestockTemplate()}
                >
                  Create Restock Approval Template
                </button>
              )}
            </div>
          ) : (
            <div className="form-grid">
              {definitions.map((def) => (
                <div
                  key={def.id}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <strong>{def.name}</strong>{' '}
                      <span className="muted mono">({def.key})</span>
                    </div>
                    <span className={`badge ${def.active ? 'badge-success' : 'badge-warning'}`}>
                      {def.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                    Entity: <span className="mono">{def.entityType}</span> &middot; Start:{' '}
                    <span className="mono">{def.initialState}</span> &middot;{' '}
                    {def.transitions.length} transitions
                  </div>
                  {canManage && (
                    <div className="btn-row" style={{ marginTop: 8 }}>
                      <button
                        className="btn btn-sm"
                        onClick={() => void handleToggleDefinition(def)}
                      >
                        {def.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Start Workflow Manually</h3>
          {definitions.length === 0 ? (
            <p className="muted">Create a workflow definition first.</p>
          ) : (
            <form className="form-grid" onSubmit={handleStartInstance}>
              <div className="field">
                <label htmlFor="wf-key">Workflow</label>
                <select
                  id="wf-key"
                  className="select"
                  value={startKey}
                  onChange={(e) => setStartKey(e.target.value)}
                >
                  {definitions
                    .filter((d) => d.active)
                    .map((d) => (
                      <option key={d.id} value={d.key}>
                        {d.name} ({d.key})
                      </option>
                    ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="wf-title">Title</label>
                <input
                  id="wf-title"
                  className="input"
                  required
                  placeholder="Restock WIDGET-01 (50 pcs)"
                  value={startTitle}
                  onChange={(e) => setStartTitle(e.target.value)}
                />
              </div>
              <div>
                <button className="btn btn-primary" type="submit" disabled={busy}>
                  Start Instance
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            Workflow Instances ({instances.length})
          </h3>
          <div className="btn-row">
            <select
              className="select"
              style={{ width: 'auto', padding: '5px 10px' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as WorkflowInstanceStatus | '')}
            >
              <option value="">All Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
            <button className="btn btn-sm" onClick={() => void loadData()}>
              Refresh
            </button>
          </div>
        </div>

        <div className="field" style={{ marginBottom: 12, maxWidth: 420 }}>
          <label htmlFor="wf-comment">Optional Comment for Next Action</label>
          <input
            id="wf-comment"
            className="input"
            placeholder="e.g. Approved for PO #204"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>

        {instances.length === 0 ? (
          <div className="empty-state">
            No workflow instances yet. Start one manually or trigger one via Business Rules!
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Workflow</th>
                  <th>State</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {instances.map((inst) => {
                  const allowedTransitions =
                    inst.status === 'OPEN'
                      ? (inst.definition?.transitions ?? []).filter(
                          (tr) =>
                            tr.from === inst.currentState &&
                            (!tr.allowedRoles || tr.allowedRoles.includes(role))
                        )
                      : [];

                  return (
                    <tr key={inst.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{inst.title}</div>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {new Date(inst.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="mono">{inst.definition?.key}</td>
                      <td>
                        <span className="badge badge-accent mono">{inst.currentState}</span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            inst.status === 'COMPLETED'
                              ? 'badge-success'
                              : inst.status === 'OPEN'
                                ? 'badge-warning'
                                : 'badge-danger'
                          }`}
                        >
                          {inst.status}
                        </span>
                      </td>
                      <td>
                        <div className="btn-row">
                          {allowedTransitions.map((tr) => (
                            <button
                              key={tr.key}
                              className={`btn btn-sm ${
                                tr.key === 'approve'
                                  ? 'btn-primary'
                                  : tr.key === 'reject'
                                    ? 'btn-danger'
                                    : ''
                              }`}
                              disabled={busy}
                              onClick={() => void handleTransition(inst.id, tr.key)}
                            >
                              {tr.label}
                            </button>
                          ))}
                          <button
                            className="btn btn-sm"
                            onClick={() => void handleInspect(inst.id)}
                          >
                            History
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedInstance && (
        <div className="card">
          <div className="page-header" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="card-title" style={{ marginBottom: 2 }}>
                History: {selectedInstance.title}
              </h3>
              <div className="muted mono" style={{ fontSize: '0.8rem' }}>
                State: {selectedInstance.currentState} ({selectedInstance.status})
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => setSelectedInstance(null)}>
              Close
            </button>
          </div>

          {selectedInstance.context && (
            <div style={{ marginBottom: 12 }}>
              <div className="section-label" style={{ padding: 0 }}>
                Context
              </div>
              <pre
                className="mono"
                style={{
                  background: 'var(--bg)',
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  overflowX: 'auto',
                  margin: 0,
                }}
              >
                {JSON.stringify(selectedInstance.context, null, 2)}
              </pre>
            </div>
          )}

          {!selectedInstance.history || selectedInstance.history.length === 0 ? (
            <p className="muted">No transitions executed yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Transition</th>
                    <th>From &rarr; To</th>
                    <th>Comment</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInstance.history.map((log) => (
                    <tr key={log.id}>
                      <td className="muted">{new Date(log.createdAt).toLocaleString()}</td>
                      <td className="mono">{log.transitionKey}</td>
                      <td className="mono">
                        {log.fromState} &rarr; {log.toState}
                      </td>
                      <td>{log.comment ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
