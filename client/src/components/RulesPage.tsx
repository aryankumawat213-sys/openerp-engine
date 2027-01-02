import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client';
import type {
  BusinessRule,
  BusinessRuleActionType,
  MembershipRole,
  RuleOperator,
  RuleTestResult,
} from '../types/api';

interface RulesPageProps {
  organizationId: string;
  role: MembershipRole;
}

export function RulesPage({ organizationId, role }: RulesPageProps) {
  const [rules, setRules] = useState<BusinessRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<RuleTestResult | null>(null);

  // Create rule form
  const [name, setName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('inventory.stock_low');
  const [condField, setCondField] = useState('quantity');
  const [condOp, setCondOp] = useState<RuleOperator>('lte');
  const [condValue, setCondValue] = useState('5');
  const [actionType, setActionType] = useState<BusinessRuleActionType>('START_WORKFLOW');
  const [workflowKey, setWorkflowKey] = useState('restock-approval');
  const [template, setTemplate] = useState('Restock {{sku}} (qty: {{quantity}})');

  const canManage = role === 'OWNER' || role === 'ADMIN';

  const loadRules = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listBusinessRules(organizationId);
      setRules(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load business rules');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  async function handleCreatePresetRule() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await api.createBusinessRule(organizationId, {
        name: 'Auto-Start Restock Approval on Low Stock',
        description:
          'When inventory.stock_low fires with quantity <= 5, open a restock-approval workflow',
        triggerEvent: 'inventory.stock_low',
        conditions: [{ field: 'quantity', operator: 'lte', value: 5 }],
        actionType: 'START_WORKFLOW',
        actionConfig: {
          workflowKey: 'restock-approval',
          titleTemplate: 'Restock {{sku}} — {{name}} (qty: {{quantity}} / reorder: {{reorderLevel}})',
        },
      });
      setNotice('Created "Auto-Start Restock Approval on Low Stock" rule.');
      await loadRules();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create preset rule');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateRule(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const parsedVal =
        condValue.trim() !== '' && !Number.isNaN(Number(condValue))
          ? Number(condValue)
          : condValue;

      const conditions = condField.trim()
        ? [{ field: condField.trim(), operator: condOp, value: parsedVal }]
        : [];

      const actionConfig =
        actionType === 'START_WORKFLOW'
          ? { workflowKey, titleTemplate: template }
          : { severity: 'WARNING', messageTemplate: template };

      await api.createBusinessRule(organizationId, {
        name,
        triggerEvent,
        conditions,
        actionType,
        actionConfig,
      });

      setName('');
      setNotice('Business rule created.');
      await loadRules();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create rule');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(rule: BusinessRule) {
    setError(null);
    try {
      await api.toggleBusinessRule(organizationId, rule.id, !rule.enabled);
      await loadRules();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update rule');
    }
  }

  async function handleDelete(ruleId: string) {
    setError(null);
    try {
      await api.deleteBusinessRule(organizationId, ruleId);
      setNotice('Rule deleted.');
      await loadRules();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to delete rule');
    }
  }

  async function handleDryRunTest(rule: BusinessRule) {
    setError(null);
    setTestResult(null);
    try {
      const result = await api.testBusinessRule(organizationId, rule.id, {
        sku: 'WIDGET-01',
        name: 'Precision Widget',
        quantity: 2,
        reorderLevel: 5,
      });
      setTestResult(result);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to test rule');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Business Rules Engine</h2>
          <p className="page-subtitle">
            Declarative WHEN &lt;event&gt; IF &lt;conditions&gt; THEN &lt;action&gt; automations.
          </p>
        </div>
        {canManage && (
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void handleCreatePresetRule()}
          >
            + Add Low-Stock Auto-Restock Rule
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {testResult && (
        <div className={`alert ${testResult.matched ? 'alert-success' : 'alert-error'}`}>
          <strong>Dry-Run Test ({testResult.ruleName}):</strong>{' '}
          {testResult.matched ? 'MATCHED' : 'DID NOT MATCH'} sample payload{' '}
          <span className="mono">{`{ sku: "WIDGET-01", quantity: 2, reorderLevel: 5 }`}</span>
          {testResult.preview && (
            <div className="mono" style={{ marginTop: 6 }}>
              Action preview: {JSON.stringify(testResult.preview)}
            </div>
          )}
        </div>
      )}

      {canManage && (
        <div className="card">
          <h3 className="card-title">Create Business Rule</h3>
          <form className="form-grid" onSubmit={handleCreateRule}>
            <div className="form-row">
              <div className="field">
                <label htmlFor="rule-name">Rule Name</label>
                <input
                  id="rule-name"
                  className="input"
                  required
                  placeholder="Alert on critical stock"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="rule-event">Trigger Event</label>
                <select
                  id="rule-event"
                  className="select"
                  value={triggerEvent}
                  onChange={(e) => setTriggerEvent(e.target.value)}
                >
                  <option value="inventory.stock_low">inventory.stock_low</option>
                  <option value="inventory.stock_adjusted">inventory.stock_adjusted</option>
                  <option value="inventory.item_created">inventory.item_created</option>
                  <option value="finance.invoice_created">finance.invoice_created</option>
                  <option value="finance.invoice_sent">finance.invoice_sent</option>
                  <option value="finance.invoice_paid">finance.invoice_paid</option>
                  <option value="hr.employee_created">hr.employee_created</option>
                  <option value="hr.leave_requested">hr.leave_requested</option>
                  <option value="member.added">member.added</option>
                  <option value="module.enabled">module.enabled</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="cond-field">Condition Field (optional)</label>
                <input
                  id="cond-field"
                  className="input mono"
                  value={condField}
                  onChange={(e) => setCondField(e.target.value)}
                  placeholder="quantity"
                />
              </div>
              <div className="field">
                <label htmlFor="cond-op">Operator</label>
                <select
                  id="cond-op"
                  className="select"
                  value={condOp}
                  onChange={(e) => setCondOp(e.target.value as RuleOperator)}
                >
                  <option value="lte">&lt;= (lte)</option>
                  <option value="lt">&lt; (lt)</option>
                  <option value="gte">&gt;= (gte)</option>
                  <option value="gt">&gt; (gt)</option>
                  <option value="eq">== (eq)</option>
                  <option value="neq">!= (neq)</option>
                  <option value="contains">contains</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="cond-val">Value</label>
                <input
                  id="cond-val"
                  className="input mono"
                  value={condValue}
                  onChange={(e) => setCondValue(e.target.value)}
                  placeholder="5"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="act-type">Action Type</label>
                <select
                  id="act-type"
                  className="select"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as BusinessRuleActionType)}
                >
                  <option value="START_WORKFLOW">START_WORKFLOW</option>
                  <option value="AUDIT_ALERT">AUDIT_ALERT</option>
                </select>
              </div>
              {actionType === 'START_WORKFLOW' && (
                <div className="field">
                  <label htmlFor="act-wf">Target Workflow Key</label>
                  <input
                    id="act-wf"
                    className="input mono"
                    required
                    value={workflowKey}
                    onChange={(e) => setWorkflowKey(e.target.value)}
                  />
                </div>
              )}
              <div className="field">
                <label htmlFor="act-tpl">
                  {actionType === 'START_WORKFLOW' ? 'Title Template' : 'Alert Message Template'}
                </label>
                <input
                  id="act-tpl"
                  className="input"
                  required
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                Create Rule
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h3 className="card-title">Configured Rules ({rules.length})</h3>
        {loading ? (
          <p className="muted">Loading rules...</p>
        ) : rules.length === 0 ? (
          <div className="empty-state">
            No business rules yet. Click <strong>+ Add Low-Stock Auto-Restock Rule</strong> above to
            connect Inventory to Workflows!
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>When / If</th>
                  <th>Then</th>
                  <th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{rule.name}</div>
                      {rule.description && (
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {rule.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="badge badge-accent mono">{rule.triggerEvent}</div>
                      <div className="muted mono" style={{ marginTop: 4 }}>
                        {rule.conditions.length === 0
                          ? 'always'
                          : rule.conditions
                              .map((c) => `${c.field} ${c.operator} ${JSON.stringify(c.value)}`)
                              .join(' AND ')}
                      </div>
                    </td>
                    <td>
                      <div className="mono">{rule.actionType}</div>
                      <div className="muted mono" style={{ fontSize: '0.78rem' }}>
                        {JSON.stringify(rule.actionConfig)}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${rule.enabled ? 'badge-success' : 'badge-warning'}`}>
                        {rule.enabled ? 'Enabled' : 'Paused'}
                      </span>
                    </td>
                    {canManage && (
                      <td>
                        <div className="btn-row">
                          <button
                            className="btn btn-sm"
                            onClick={() => void handleDryRunTest(rule)}
                          >
                            Test
                          </button>
                          <button className="btn btn-sm" onClick={() => void handleToggle(rule)}>
                            {rule.enabled ? 'Pause' : 'Enable'}
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => void handleDelete(rule.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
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
