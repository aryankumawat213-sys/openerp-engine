import { useCallback, useEffect, useState } from 'react';
import { api, ApiClientError } from '../api/client';
import { downloadCsv } from '../utils/csv';
import type { AuditLogRecord } from '../types/api';

interface AuditLogsPageProps {
  organizationId: string;
}

export function AuditLogsPage({ organizationId }: AuditLogsPageProps) {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listAuditLogs(organizationId, {
        entityType: entityType || undefined,
        action: action.trim() || undefined,
        limit: 50,
      });
      setLogs(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [organizationId, entityType, action]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Audit Logs</h2>
          <p className="page-subtitle">
            Domain events automatically captured by the OpenERP Engine event bus.
          </p>
        </div>
        <div className="btn-row">
          <button
            className="btn"
            disabled={logs.length === 0}
            onClick={() =>
              downloadCsv(
                'audit-logs.csv',
                ['Time', 'Action', 'Entity Type', 'Entity ID', 'Actor ID', 'Metadata'],
                logs.map((l) => [
                  l.createdAt,
                  l.action,
                  l.entityType,
                  l.entityId ?? '',
                  l.actorId ?? '',
                  l.metadata ? JSON.stringify(l.metadata) : '',
                ])
              )
            }
          >
            Export CSV
          </button>
          <button className="btn" onClick={() => void loadLogs()}>
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="form-row" style={{ marginBottom: 14 }}>
          <div className="field">
            <label htmlFor="audit-entity">Entity Type</label>
            <select
              id="audit-entity"
              className="select"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
            >
              <option value="">All entities</option>
              <option value="organization">organization</option>
              <option value="membership">membership</option>
              <option value="organization_module">organization_module</option>
              <option value="inventory_item">inventory_item</option>
              <option value="invoice">invoice</option>
              <option value="department">department</option>
              <option value="employee">employee</option>
              <option value="leave_request">leave_request</option>
              <option value="workflow_definition">workflow_definition</option>
              <option value="workflow_instance">workflow_instance</option>
              <option value="business_rule">business_rule</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="audit-action">Action Filter</label>
            <input
              id="audit-action"
              className="input"
              placeholder="e.g. inventory.stock_adjusted"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading audit logs...</p>
        ) : logs.length === 0 ? (
          <div className="empty-state">No audit logs found matching these filters.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Metadata</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="muted">{new Date(entry.createdAt).toLocaleString()}</td>
                    <td>
                      <span className="badge badge-accent mono">{entry.action}</span>
                    </td>
                    <td className="mono">
                      {entry.entityType}
                      {entry.entityId ? `:${entry.entityId.slice(0, 8)}` : ''}
                    </td>
                    <td className="mono muted">
                      {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
